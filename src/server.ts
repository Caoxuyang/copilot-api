import { Hono } from "hono"
import { cors } from "hono/cors"
import { logger } from "hono/logger"
import path from "node:path"

import { requestLoggerMiddleware } from "./lib/request-logger-middleware"
import { completionRoutes } from "./routes/chat-completions/route"
import { embeddingRoutes } from "./routes/embeddings/route"
import { logViewerRoutes } from "./routes/logs/route"
import { messageRoutes } from "./routes/messages/route"
import { modelRoutes } from "./routes/models/route"
import { sessionRoutes } from "./routes/sessions/route"
import { tokenRoute } from "./routes/token/route"
import { usageRoute } from "./routes/usage/route"

export const server = new Hono()

server.use(logger())
server.use(cors())

// Request logging middleware (only for API endpoints, not for log viewer)
server.use("*", async (c, next) => {
  // Skip logging for log viewer endpoints to avoid recursion
  if (c.req.path.startsWith("/logs") || c.req.path.startsWith("/viewer")) {
    return next()
  }
  return requestLoggerMiddleware(c, next)
})

server.get("/", (c) => c.text("Server running"))

// Log viewer UI
server.get("/viewer", async (c) => {
  const htmlPath = path.join(import.meta.dir, "public", "log-viewer.html")
  const html = await Bun.file(htmlPath).text()
  return c.html(html)
})

// Log viewer API
server.route("/logs", logViewerRoutes)

server.route("/chat/completions", completionRoutes)
server.route("/models", modelRoutes)
server.route("/embeddings", embeddingRoutes)
server.route("/usage", usageRoute)
server.route("/token", tokenRoute)
server.route("/sessions", sessionRoutes)

// Compatibility with tools that expect v1/ prefix
server.route("/v1/chat/completions", completionRoutes)
server.route("/v1/models", modelRoutes)
server.route("/v1/embeddings", embeddingRoutes)

// Anthropic compatible endpoints
server.route("/v1/messages", messageRoutes)
