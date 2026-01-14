import { Hono } from "hono"

import { deleteSession, getSession, listSessions } from "~/lib/session-logger"

export const sessionRoutes = new Hono()

// List all sessions
sessionRoutes.get("/", async (c) => {
  const sessions = await listSessions()
  return c.json({ sessions })
})

// Get specific session by ID
sessionRoutes.get("/:id", async (c) => {
  const sessionId = c.req.param("id")
  const session = await getSession(sessionId)

  if (!session) {
    return c.json({ error: "Session not found" }, 404)
  }

  return c.json(session)
})

// Export session as downloadable JSON file
sessionRoutes.get("/:id/export", async (c) => {
  const sessionId = c.req.param("id")
  const session = await getSession(sessionId)

  if (!session) {
    return c.json({ error: "Session not found" }, 404)
  }

  const filename = `session-${sessionId}.json`
  c.header("Content-Type", "application/json")
  c.header("Content-Disposition", `attachment; filename="${filename}"`)

  return c.json(session)
})

// Delete a session
sessionRoutes.delete("/:id", async (c) => {
  const sessionId = c.req.param("id")
  const deleted = await deleteSession(sessionId)

  if (!deleted) {
    return c.json({ error: "Session not found" }, 404)
  }

  return c.json({ success: true })
})
