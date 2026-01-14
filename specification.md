# Session Logging Specification for Copilot API Proxy

## Overview

Add a session logging system that captures all API request prompts in a structured, replayable format. This enables users to review prompts, markdown files used as context, and recreate sessions for teaching purposes.

---

## Goals

1. **Capture session context** - Log all prompts, system messages, markdown/specification content passed as context
2. **Replayable sessions** - Store logs in a format that can be exported and replayed/shared
3. **Minimal performance impact** - Async logging that doesn't block API responses
4. **Easy discovery** - Extract and highlight markdown file references from messages

---

## Design Decisions

1. **Session grouping**: Single log file per CLI instance. Session ends when CLI exits.
2. **What to log**: Only request prompts (not responses or streaming chunks).
3. **Sensitive data**: No redaction needed since only prompts are logged.
4. **Cleanup**: No automatic cleanup - users manage their own log files.
5. **Where to log**: `~/.copilot-api/sessions/session-{sessionId}-{date}.jsonl` (flat file approach).
6. **Session logging default**: Opt-in (disabled by default, enabled with `--session-log` flag).
7. **Embeddings**: Skip logging embeddings endpoint (only log chat/completions and messages).

---

## Proposed Architecture

### New Files to Create

| File | Purpose |
|------|---------|
| `src/lib/session-logger.ts` | Core logging service with session management |
| `src/lib/session-types.ts` | TypeScript interfaces for session data |
| `src/routes/sessions/route.ts` | REST API endpoints to view/export sessions |

### Files to Modify

| File | Changes |
|------|---------|
| `src/lib/state.ts` | Add `sessionLogging: boolean`, `sessionLogPath: string` |
| `src/lib/paths.ts` | Add session log directory path |
| `src/start.ts` | Add `--session-log` CLI flag and initialization |
| `src/server.ts` | Register `/sessions` route |
| `src/routes/chat-completions/handler.ts` | Hook logging before `createChatCompletions` |
| `src/routes/messages/handler.ts` | Hook logging before Anthropic message handling |

---

## Data Model

### Session Log Structure (JSON-Lines format, single file per CLI instance)

```typescript
interface SessionLog {
  sessionId: string           // UUID, generated once per CLI instance start
  startedAt: string           // ISO timestamp
  entries: SessionEntry[]
}

interface SessionEntry {
  id: string                  // Entry UUID
  timestamp: string           // ISO timestamp
  endpoint: "chat/completions" | "messages" | "embeddings"
  apiType: "openai" | "anthropic"
  
  request: {
    model: string
    messages: Message[]       // Full message array
    systemPrompt?: string     // Extracted system message
    markdownContext: MarkdownReference[]  // Detected .md file references
    tools?: Tool[]
    rawPayload: object        // Original payload for replay
  }
}

interface MarkdownReference {
  filename: string            // Detected filename (e.g., "AGENTS.md", "spec.md")
  excerpt: string             // First 200 chars of content if embedded
}
```

---

## Implementation Steps

### Step 1: Create Type Definitions
- Create `src/lib/session-types.ts` with all interfaces above

### Step 2: Create Session Logger Service
- Create `src/lib/session-logger.ts`:
  - `startSession()` - Initialize new session with UUID
  - `logEntry()` - Async append entry to session file
  - `extractMarkdownReferences()` - Parse messages for `.md` file content/references
  - `getSession()` / `listSessions()` - Read session logs
  - `exportSession()` - Export session as shareable JSON

### Step 3: Add CLI Configuration
- Modify `src/lib/state.ts`: Add session logging fields
- Modify `src/start.ts`: Add `--session-log [path]` flag (default: `~/.copilot-api/sessions/`)

### Step 4: Hook into Request Handlers
- Modify `src/routes/chat-completions/handler.ts`:
  - Log request payload before calling `createChatCompletions`
- Modify `src/routes/messages/handler.ts`:
  - Log request payload before calling Anthropic message handling
- Note: Skip embeddings endpoint (no prompt logging needed)

### Step 5: Add Session Viewing Endpoints
- Create `src/routes/sessions/route.ts`:
  - `GET /sessions` - List all sessions
  - `GET /sessions/:id` - Get specific session
  - `GET /sessions/:id/export` - Download session as JSON file
  - `DELETE /sessions/:id` - Delete a session

### Step 6: Register Routes
- Modify `src/server.ts`: Add `/sessions` route

---

## Markdown Detection Heuristics

The logger will detect markdown context by:
1. Scanning message content for patterns like `# AGENTS.md`, `<!-- filename.md -->`
2. Looking for code blocks with `.md` file headers
3. Detecting markdown structure (headers, lists) with filename comments
4. Extracting content that looks like specification/documentation

---

## Storage Format

- **Location**: `~/.copilot-api/sessions/` (configurable)
- **File naming**: `session-{sessionId}-{date}.jsonl` (single file per CLI instance)
- **Format**: JSON Lines (one entry per line for streaming writes)
- **Lifecycle**: New session file created on each CLI start, ends when CLI exits

---

## CLI Usage

```bash
# Enable session logging (default path)
npx copilot-api@latest start --session-log

# Enable with custom path
npx copilot-api@latest start --session-log ./my-sessions

# Disable (default behavior)
npx copilot-api@latest start
```

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /sessions` | GET | List all sessions with metadata |
| `GET /sessions/:id` | GET | Get full session with all entries |
| `GET /sessions/:id/export` | GET | Download session as single JSON file |
| `DELETE /sessions/:id` | DELETE | Delete a session log |

---

## Example Exported Session

```json
{
  "sessionId": "abc-123",
  "startedAt": "2026-01-09T07:00:00Z",
  "entries": [
    {
      "id": "entry-1",
      "timestamp": "2026-01-09T07:01:00Z",
      "endpoint": "messages",
      "apiType": "anthropic",
      "request": {
        "model": "gpt-4.1",
        "systemPrompt": "You are the GitHub Copilot CLI...",
        "markdownContext": [
          { "filename": "AGENTS.md", "excerpt": "## Build, Lint, and Test Commands..." }
        ],
        "messages": [...]
      }
    }
  ]
}
```


