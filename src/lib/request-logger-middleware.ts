import type { Context, Next } from "hono"

import { logRequest } from "./request-logger"

/**
 * Middleware to log all requests and responses
 */
export async function requestLoggerMiddleware(c: Context, next: Next) {
  const startTime = Date.now()
  const method = c.req.method
  const endpoint = c.req.path

  // Capture request details
  const requestHeaders: Record<string, string> = {}
  const headers = c.req.header()
  for (const [key, value] of Object.entries(headers)) {
    if (value) requestHeaders[key] = value
  }

  let requestBody: unknown
  try {
    // Clone the request to read body without consuming it
    if (method === "POST" || method === "PUT" || method === "PATCH") {
      const clonedReq = c.req.raw.clone()
      const text = await clonedReq.text()
      if (text) {
        try {
          requestBody = JSON.parse(text)
        } catch {
          requestBody = text
        }
      }
    }
  } catch {
    requestBody = "[Failed to capture request body]"
  }

  // Continue with the request
  await next()

  // Capture response details
  const duration = Date.now() - startTime
  const status = c.res.status

  const responseHeaders: Record<string, string> = {}
  for (const [key, value] of c.res.headers.entries()) {
    responseHeaders[key] = value
  }

  let responseBody: unknown
  try {
    // Try to capture response body (note: this may not work for streaming responses)
    const clonedRes = c.res.clone()
    const text = await clonedRes.text()
    if (text) {
      try {
        responseBody = JSON.parse(text)
      } catch {
        responseBody = text
      }
    }
  } catch {
    responseBody = "[Streaming response or failed to capture]"
  }

  // Log the request/response
  await logRequest({
    endpoint,
    method,
    request: {
      headers: requestHeaders,
      body: requestBody,
    },
    response: {
      status,
      headers: responseHeaders,
      body: responseBody,
    },
    duration,
  })
}
