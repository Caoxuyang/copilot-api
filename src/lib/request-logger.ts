import consola from "consola"
import fs from "node:fs/promises"
import path from "node:path"

import { PATHS } from "./paths"

export interface LogEntry {
  id: string
  timestamp: string
  endpoint: string
  method: string
  request: {
    headers: Record<string, string>
    body: unknown
  }
  response?: {
    status: number
    headers: Record<string, string>
    body: unknown
  }
  duration?: number
  error?: string
}

export interface SessionInfo {
  sessionId: string
  startedAt: string
  lastActivity: string
  requestCount: number
}

// Session management
let currentSessionId: string | null = null
let _currentSessionStartedAt: string | null = null
let lastActivityTime: number = 0
const SESSION_TIMEOUT_MS = 5 * 60 * 1000 // 5 minutes of inactivity starts new session

/**
 * Get or create a session ID
 */
function getOrCreateSessionId(): string {
  const now = Date.now()

  // Start new session if:
  // 1. No current session exists
  // 2. More than SESSION_TIMEOUT_MS has passed since last activity
  if (!currentSessionId || now - lastActivityTime > SESSION_TIMEOUT_MS) {
    currentSessionId = crypto.randomUUID()
    _currentSessionStartedAt = new Date().toISOString()
    consola.info(`New request logging session started: ${currentSessionId}`)
  }

  lastActivityTime = now
  return currentSessionId
}

/**
 * Get log file path for a session
 */
function getLogFilePath(sessionId: string): string {
  return path.join(PATHS.SESSIONS_DIR, `requests-${sessionId}.jsonl`)
}

/**
 * Initialize logging directory
 */
export async function initializeLogger(): Promise<void> {
  await fs.mkdir(PATHS.SESSIONS_DIR, { recursive: true })
}

/**
 * Generate a unique ID for log entries
 */
function generateId(): string {
  return crypto.randomUUID()
}

/**
 * Log a request/response pair
 */
export async function logRequest(
  entry: Omit<LogEntry, "id" | "timestamp">,
): Promise<void> {
  try {
    const sessionId = getOrCreateSessionId()
    const logFile = getLogFilePath(sessionId)

    const logEntry: LogEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      ...entry,
    }

    await fs.appendFile(logFile, JSON.stringify(logEntry) + "\n")
    consola.debug(`Logged request: ${logEntry.id} to session ${sessionId}`)
  } catch (error) {
    consola.warn("Failed to log request:", error)
  }
}

/**
 * Get all log entries for current or specific session
 */
export async function getLogEntries(
  limit = 100,
  sessionId?: string,
): Promise<Array<LogEntry>> {
  try {
    const targetSessionId = sessionId || currentSessionId
    if (!targetSessionId) {
      return []
    }

    const logFile = getLogFilePath(targetSessionId)
    const content = await fs.readFile(logFile, "utf8")
    const lines = content.trim().split("\n").filter(Boolean)

    // Get the last N entries
    const entries = lines
      .slice(-limit)
      .map((line) => JSON.parse(line) as LogEntry)
      .reverse() // Most recent first

    return entries
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return []
    }
    consola.error("Failed to read log entries:", error)
    return []
  }
}

/**
 * Get a single log entry by ID
 */
export async function getLogEntry(
  id: string,
  sessionId?: string,
): Promise<LogEntry | null> {
  try {
    const sessions =
      sessionId ?
        [sessionId]
      : await listRequestSessions().then((s) => s.map((x) => x.sessionId))

    for (const sid of sessions) {
      const logFile = getLogFilePath(sid)
      const entry = await findEntryInFile(logFile, id)
      if (entry) return entry
    }

    return null
  } catch (error) {
    consola.error("Failed to get log entry:", error)
    return null
  }
}

/**
 * Helper function to find entry in a log file
 */
async function findEntryInFile(
  logFile: string,
  id: string,
): Promise<LogEntry | null> {
  try {
    const content = await fs.readFile(logFile, "utf8")
    const lines = content.trim().split("\n").filter(Boolean)

    for (const line of lines) {
      const entry = JSON.parse(line) as LogEntry
      if (entry.id === id) return entry
    }

    return null
  } catch {
    return null
  }
}

/**
 * Clear logs for current or specific session
 */
export async function clearLogs(sessionId?: string): Promise<void> {
  try {
    const targetSessionId = sessionId || currentSessionId
    if (!targetSessionId) {
      consola.warn("No active session to clear logs for")
      return
    }

    const logFile = getLogFilePath(targetSessionId)
    await fs.writeFile(logFile, "")
    consola.info(`Cleared logs for session: ${targetSessionId}`)
  } catch (error) {
    consola.error("Failed to clear logs:", error)
  }
}

/**
 * List all request logging sessions
 */
export async function listRequestSessions(): Promise<Array<SessionInfo>> {
  try {
    await fs.mkdir(PATHS.SESSIONS_DIR, { recursive: true })
    const files = await fs.readdir(PATHS.SESSIONS_DIR)
    const sessions: Array<SessionInfo> = []

    for (const file of files) {
      // Only process request log files (not session-*.jsonl files)
      if (!file.startsWith("requests-") || !file.endsWith(".jsonl")) {
        continue
      }

      const sessionId = file.replace("requests-", "").replace(".jsonl", "")
      const filePath = path.join(PATHS.SESSIONS_DIR, file)

      try {
        const content = await fs.readFile(filePath, "utf8")
        const lines = content.trim().split("\n").filter(Boolean)

        if (lines.length === 0) continue

        const firstEntry = JSON.parse(lines[0]) as LogEntry
        const lastEntry = JSON.parse(lines.at(-1)) as LogEntry

        sessions.push({
          sessionId,
          startedAt: firstEntry.timestamp,
          lastActivity: lastEntry.timestamp,
          requestCount: lines.length,
        })
      } catch {
        continue
      }
    }

    // Sort by most recent activity first
    return sessions.sort(
      (a, b) =>
        new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime(),
    )
  } catch (error) {
    consola.error("Failed to list request sessions:", error)
    return []
  }
}

/**
 * Get current session ID
 */
export function getCurrentSessionId(): string | null {
  return currentSessionId
}

/**
 * Delete a specific request session
 */
export async function deleteRequestSession(
  sessionId: string,
): Promise<boolean> {
  try {
    const logFile = getLogFilePath(sessionId)
    await fs.unlink(logFile)
    consola.info(`Deleted session: ${sessionId}`)

    // If we deleted the current session, reset it
    if (currentSessionId === sessionId) {
      currentSessionId = null
      currentSessionStartedAt = null
      lastActivityTime = 0
    }

    return true
  } catch (error) {
    consola.error(`Failed to delete session ${sessionId}:`, error)
    return false
  }
}
