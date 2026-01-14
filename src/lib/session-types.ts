// Session logging types

export type SessionEndpoint = "chat/completions" | "messages"
export type SessionApiType = "openai" | "anthropic"

export interface UserPromptEntry {
  role: "user"
  content: string
  model: string
}

export interface SessionEntryRequest {
  model: string
  userPrompts: Array<UserPromptEntry> // Filtered user prompts only
}

export interface SessionEntry {
  id: string // Entry UUID
  timestamp: string // ISO timestamp
  endpoint: SessionEndpoint
  apiType: SessionApiType
  request: SessionEntryRequest
}

export interface SessionMetadata {
  sessionId: string
  startedAt: string
  filename: string
  entryCount: number
}

export interface SessionLog {
  sessionId: string // UUID, generated once per CLI instance start
  startedAt: string // ISO timestamp
  entries: Array<SessionEntry>
}
