import consola from "consola"
import fs from "node:fs/promises"
import path from "node:path"

import type {
  SessionApiType,
  SessionEndpoint,
  SessionEntry,
  SessionLog,
  SessionMetadata,
  UserPromptEntry,
} from "./session-types"

import { PATHS } from "./paths"

// Current session state
let currentSessionId: string | null = null
let currentSessionStartedAt: string | null = null
let sessionLogPath: string | null = null

/**
 * Generate a UUID for session/entry IDs
 */
function generateId(): string {
  return crypto.randomUUID()
}

/**
 * Get the session log file path for a given session ID and date
 */
function getSessionFilePath(sessionId: string, date: Date): string {
  const dateStr = date.toISOString().split("T")[0] // YYYY-MM-DD
  return path.join(PATHS.SESSIONS_DIR, `session-${sessionId}-${dateStr}.jsonl`)
}

/**
 * Start a new session. Called once when CLI starts with --session-log
 */
export async function startSession(): Promise<string> {
  await fs.mkdir(PATHS.SESSIONS_DIR, { recursive: true })

  currentSessionId = generateId()
  currentSessionStartedAt = new Date().toISOString()
  sessionLogPath = getSessionFilePath(currentSessionId, new Date())

  // Write session header as first line
  const header = {
    type: "session_start",
    sessionId: currentSessionId,
    startedAt: currentSessionStartedAt,
  }
  await fs.appendFile(sessionLogPath, JSON.stringify(header) + "\n")

  consola.info(`Session logging started: ${sessionLogPath}`)
  return currentSessionId
}

/**
 * Extract text content from a message (handles OpenAI and Anthropic formats)
 */
function extractMessageContent(msg: unknown): string | null {
  if (!msg || typeof msg !== "object") return null

  const message = msg as Record<string, unknown>

  // String content
  if (typeof message.content === "string") {
    return message.content
  }

  // Array content (OpenAI/Anthropic multipart)
  if (Array.isArray(message.content)) {
    const parts: Array<string> = []
    for (const part of message.content) {
      if (typeof part === "string") {
        parts.push(part)
      } else if (part && typeof part === "object") {
        const p = part as Record<string, unknown>
        if (typeof p.text === "string") {
          parts.push(p.text)
        }
      }
    }
    return parts.join("\n")
  }

  return null
}

/**
 * Check if content has ephemeral cache_control (indicates system-generated)
 */
function hasEphemeralCacheControl(content: unknown): boolean {
  if (Array.isArray(content)) {
    return content.some((block) => {
      if (block && typeof block === "object") {
        const b = block as Record<string, unknown>
        const cacheControl = b.cache_control as
          | Record<string, unknown>
          | undefined
        return cacheControl?.type === "ephemeral"
      }
      return false
    })
  }
  return false
}

/**
 * Check if content has tool_result blocks (not user input)
 */
function hasToolResultContent(content: unknown): boolean {
  if (Array.isArray(content)) {
    return content.some((block) => {
      if (block && typeof block === "object") {
        const b = block as Record<string, unknown>
        return b.type === "tool_result"
      }
      return false
    })
  }
  return false
}

/**
 * Check if text matches warmup patterns
 */
function isWarmupPattern(text: string): boolean {
  const trimmed = text.trim()
  return trimmed === "Warmup" || trimmed.length < 3
}

/**
 * Check if system prompt indicates a subagent request
 */
function isSubagentSystemPrompt(text: string): boolean {
  const patterns = [
    "READ-ONLY",
    "file search specialist",
    "software architect agent",
    "write a 5-10 word title",
    "Summarize this coding conversation",
  ]
  return patterns.some((p) => text.includes(p))
}

/**
 * Check if this is a subagent request (based on system prompt)
 */
function isSubagentRequest(p: Record<string, unknown>): boolean {
  // Check Anthropic system field
  const system = p.system
  if (typeof system === "string") {
    return isSubagentSystemPrompt(system)
  }
  if (Array.isArray(system)) {
    return system.some((block) => {
      if (block && typeof block === "object") {
        const b = block as Record<string, unknown>
        const text = b.text
        return typeof text === "string" && isSubagentSystemPrompt(text)
      }
      return false
    })
  }

  // Check OpenAI system message
  const messages = Array.isArray(p.messages) ? p.messages : []
  for (const msg of messages) {
    if (msg && typeof msg === "object") {
      const m = msg as Record<string, unknown>
      if (
        m.role === "system"
        && typeof m.content === "string"
        && isSubagentSystemPrompt(m.content)
      )
        return true
    }
  }
  return false
}

/**
 * Check if a message is a genuine user prompt
 */
function isGenuineUserPrompt(msg: unknown): boolean {
  if (!msg || typeof msg !== "object") return false
  const m = msg as Record<string, unknown>

  // Must be user role
  if (m.role !== "user") return false

  // Check for cache_control (indicates system-generated)
  if (hasEphemeralCacheControl(m.content)) return false

  // Check for tool_result content (not user input)
  if (hasToolResultContent(m.content)) return false

  // Check for warmup patterns
  const text = extractMessageContent(m)
  if (text && isWarmupPattern(text)) return false

  return true
}

/**
 * Log a request entry to the session file (only genuine user prompts)
 */
export async function logEntry(
  endpoint: SessionEndpoint,
  apiType: SessionApiType,
  payload: unknown,
): Promise<void> {
  if (!currentSessionId || !sessionLogPath) {
    return // Session logging not enabled
  }

  try {
    const p = payload as Record<string, unknown>

    // Skip subagent requests entirely
    if (isSubagentRequest(p)) {
      consola.debug("Skipping subagent request")
      return
    }

    const rawMessages = p.messages
    const messages = Array.isArray(rawMessages) ? rawMessages : []
    const model = (p.model as string) || "unknown"

    // Filter to genuine user prompts only
    const userPrompts: Array<UserPromptEntry> = messages
      .filter((msg) => isGenuineUserPrompt(msg))
      .map((msg) => ({
        role: "user" as const,
        content: extractMessageContent(msg) || "",
        model,
      }))
      .filter((prompt) => prompt.content.length > 0)

    // Skip if no user prompts found
    if (userPrompts.length === 0) {
      consola.debug("No genuine user prompts found, skipping log entry")
      return
    }

    const entry: SessionEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      endpoint,
      apiType,
      request: {
        model,
        userPrompts,
      },
    }

    await fs.appendFile(sessionLogPath, JSON.stringify(entry) + "\n")
    consola.debug(`Logged session entry: ${entry.id}`)
  } catch (error) {
    consola.warn("Failed to log session entry:", error)
  }
}

/**
 * List all session files
 */
export async function listSessions(): Promise<Array<SessionMetadata>> {
  try {
    await fs.mkdir(PATHS.SESSIONS_DIR, { recursive: true })
    const files = await fs.readdir(PATHS.SESSIONS_DIR)
    const sessions: Array<SessionMetadata> = []

    for (const file of files) {
      if (!file.endsWith(".jsonl")) continue

      const filePath = path.join(PATHS.SESSIONS_DIR, file)
      const content = await fs.readFile(filePath, "utf8")
      const lines = content.trim().split("\n").filter(Boolean)

      if (lines.length === 0) continue

      // First line is session header
      const header = JSON.parse(lines[0]) as {
        sessionId?: string
        startedAt?: string
      }

      if (header.sessionId) {
        sessions.push({
          sessionId: header.sessionId,
          startedAt: header.startedAt || "",
          filename: file,
          entryCount: lines.length - 1, // Exclude header
        })
      }
    }

    return sessions.sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    )
  } catch {
    return []
  }
}

/**
 * Get a specific session by ID
 */
export async function getSession(
  sessionId: string,
): Promise<SessionLog | null> {
  const sessions = await listSessions()
  const meta = sessions.find((s) => s.sessionId === sessionId)

  if (!meta) return null

  const filePath = path.join(PATHS.SESSIONS_DIR, meta.filename)
  const content = await fs.readFile(filePath, "utf8")
  const lines = content.trim().split("\n").filter(Boolean)

  if (lines.length === 0) return null

  const header = JSON.parse(lines[0]) as {
    sessionId: string
    startedAt: string
  }

  const entries: Array<SessionEntry> = []
  for (let i = 1; i < lines.length; i++) {
    entries.push(JSON.parse(lines[i]) as SessionEntry)
  }

  return {
    sessionId: header.sessionId,
    startedAt: header.startedAt,
    entries,
  }
}

/**
 * Delete a session by ID
 */
export async function deleteSession(sessionId: string): Promise<boolean> {
  const sessions = await listSessions()
  const meta = sessions.find((s) => s.sessionId === sessionId)

  if (!meta) return false

  const filePath = path.join(PATHS.SESSIONS_DIR, meta.filename)
  await fs.unlink(filePath)
  return true
}

/**
 * Check if session logging is currently active
 */
export function isSessionLoggingActive(): boolean {
  return currentSessionId !== null
}
