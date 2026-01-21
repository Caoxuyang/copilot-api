import { Hono } from "hono"

import {
  getLogEntries,
  getLogEntry,
  clearLogs,
  listRequestSessions,
  getCurrentSessionId,
  deleteRequestSession,
} from "~/lib/request-logger"

export const logViewerRoutes = new Hono()

// List all request sessions
logViewerRoutes.get("/sessions", async (c) => {
  const sessions = await listRequestSessions()
  return c.json(sessions)
})

// Get current session ID
logViewerRoutes.get("/current-session", (c) => {
  const sessionId = getCurrentSessionId()
  return c.json({ sessionId })
})

// Get all log entries for a specific session
logViewerRoutes.get("/", async (c) => {
  const limit = Number(c.req.query("limit")) || 100
  const sessionId = c.req.query("sessionId")
  const entries = await getLogEntries(limit, sessionId || undefined)
  return c.json(entries)
})

// Get a specific log entry by ID
logViewerRoutes.get("/:id", async (c) => {
  const id = c.req.param("id")
  const sessionId = c.req.query("sessionId")
  const entry = await getLogEntry(id, sessionId || undefined)

  if (!entry) {
    return c.json({ error: "Log entry not found" }, 404)
  }

  return c.json(entry)
})

// Clear logs for a specific session
logViewerRoutes.delete("/", async (c) => {
  const sessionId = c.req.query("sessionId")
  await clearLogs(sessionId || undefined)
  return c.json({ message: "Logs cleared successfully" })
})

// Delete a specific session
logViewerRoutes.delete("/sessions/:sessionId", async (c) => {
  const sessionId = c.req.param("sessionId")
  const deleted = await deleteRequestSession(sessionId)

  if (!deleted) {
    return c.json({ error: "Failed to delete session" }, 500)
  }

  return c.json({ message: "Session deleted successfully" })
})
