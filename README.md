# Claude Code Log Viewer

This log viewer provides a comprehensive interface to monitor and debug Claude API requests and responses through the copilot-api proxy.

## Features

- **Real-time Request/Response Logging**: Automatically captures all requests and responses going through the proxy
- **Beautiful Web Interface**: Modern, dark-themed UI inspired by GitHub's design
- **Session Management**: View and manage multiple logging sessions with session selection dropdown
- **Subagent Tracking**: Visual indicators and parent-child relationship tracking for Claude subagent requests
- **SSE Streaming Support**: Properly handles and displays Server-Sent Events (SSE) streaming responses
- **Detailed View**: Expandable log entries showing:
  - Request/response headers
  - Request/response bodies with JSON syntax highlighting
  - Duration metrics
  - HTTP status codes
  - Timestamps
  - Tool calls and tool results
  - System prompts (collapsible)
  - Message history with pagination
- **Filtering & Search**: Filter by method, status code, or search by endpoint
- **Statistics Dashboard**: View total requests, average duration, and success rate
- **Auto-refresh**: Automatically updates every 2 seconds (can be toggled)
- **Log Management**: Clear or delete sessions individually

## Installation

The log viewer is already integrated into the copilot-api project. No additional installation is required.

## Usage

### Starting the Server

Start the copilot-api server as usual:

```bash
cd ../copilot-api
bun run dev
```

Or in production:

```bash
bun run start
```

### Accessing the Log Viewer

Once the server is running, open your browser and navigate to:

```
http://localhost:3000/viewer
```

(Replace `3000` with your configured port if different)

### Using the Interface

#### Main Features

1. **Session Management**:
   - Select different logging sessions from the dropdown in the header
   - The active session is marked with `[ACTIVE]`
   - View session statistics (request count, duration)
   - Clear or delete individual sessions

2. **View Logs**: All requests are automatically logged and displayed in the main list
   - Parent requests show spawned subagents count
   - Subagent requests are visually distinguished with a purple indicator
   - Click "Jump to" links to navigate between parent and child requests

3. **Expand Details**: Click on any log entry to view full request/response details
   - System prompts are collapsible (expand/collapse)
   - Message history shows first 10 messages by default with "Show All" option
   - SSE streaming responses are automatically detected and formatted
   - Tool calls and results are highlighted with syntax coloring

4. **Search**: Use the search bar to filter logs by endpoint, method, or status

5. **Auto-refresh**: Enable/disable automatic refresh (updates every 2 seconds)

6. **Copy Functions**: Copy buttons available for:
   - System prompts
   - Text outputs
   - Tool call inputs
   - Raw response bodies

#### Statistics

The dashboard displays:
- **Total Requests**: Count of all logged requests
- **Average Duration**: Mean response time in milliseconds
- **Success Rate**: Percentage of 2xx responses

#### Log Entry Details

Each log entry shows:
- HTTP method (color-coded)
- Endpoint path
- Model name
- Status code (color-coded by category)
- Response duration
- Timestamp
- Badges for subagent type and operations (e.g., Context Summary)
- Message count and tool call count
- Spawned subagent count (if any)

When expanded, you can view:
- Complete request headers
- Request body (with JSON syntax highlighting)
- Complete response headers
- Response body (with JSON syntax highlighting or SSE event stream)
- System prompt (collapsible)
- Full message history (paginated)
- Available tools list
- Tool calls with parameters
- Parent/child request relationships
- Error messages (if any)

#### Understanding SSE Responses

The viewer automatically detects Server-Sent Events (SSE) streaming responses and displays them in two formats:

1. **Reconstructed Response**: Shows the final assembled response with:
   - Message ID and model
   - Token usage (input/output)
   - Complete text content
   - Tool calls made

2. **SSE Event Stream**: Shows individual streaming events:
   - `message_start`: Initial message metadata
   - `content_block_start`: Beginning of content blocks
   - `content_block_delta`: Streaming text/JSON chunks
   - `content_block_stop`: End of content blocks
   - `message_delta`: Final message updates

## API Endpoints

The log viewer provides a REST API for programmatic access:

### List Sessions

```
GET /logs/sessions
```

Returns all logging sessions with metadata:
```json
[
  {
    "sessionId": "uuid",
    "startedAt": "ISO 8601 timestamp",
    "lastActivity": "ISO 8601 timestamp",
    "requestCount": 42
  }
]
```

### Get Current Session

```
GET /logs/current-session
```

Returns the currently active session ID:
```json
{
  "sessionId": "uuid"
}
```

### Get Logs for Session

```
GET /logs?sessionId=<id>&limit=100
```

Returns up to 100 most recent log entries for the specified session (default limit).
If `sessionId` is omitted, returns logs from the current session.

### Get Specific Log Entry

```
GET /logs/:id?sessionId=<session-id>
```

Returns a single log entry by ID. Optionally filter by session.

### Clear Session Logs

```
DELETE /logs?sessionId=<id>
```

Clears all logs for the specified session (keeps the session file but empties it).

### Delete Session

```
DELETE /logs/sessions/:sessionId
```

Completely deletes a session and its log file.

## File Locations

- **Log Files**: Stored in `<data-dir>/sessions/requests-<session-id>.jsonl` (one file per session)
- **Web Interface**: `src/public/log-viewer.html`
- **Logger Module**: `src/lib/request-logger.ts`
- **Middleware**: `src/lib/request-logger-middleware.ts`
- **API Routes**: `src/routes/logs/route.ts`

## Log Format

Logs are stored in JSONL (JSON Lines) format, with each line containing:

```json
{
  "id": "uuid",
  "timestamp": "ISO 8601 timestamp",
  "endpoint": "/v1/messages",
  "method": "POST",
  "request": {
    "headers": {},
    "body": {}
  },
  "response": {
    "status": 200,
    "headers": {},
    "body": {}
  },
  "duration": 1234
}
```

## Performance Considerations

- Logs are stored in separate JSONL files per session
- Sessions automatically timeout after 5 minutes of inactivity, creating a new session
- Use the "Clear Session" feature to empty a session's logs
- Use the "Delete Session" feature to completely remove old sessions
- Auto-refresh can be disabled if viewing many logs to reduce browser load
- The viewer shows the most recent 100 entries by default (configurable via API)
- Message history is paginated (first 10 messages shown, expandable)

## Privacy & Security

- All logs are stored locally on your machine
- The log viewer is only accessible from localhost by default
- Request/response bodies may contain sensitive data - be careful when sharing logs
- Consider clearing logs after debugging sessions

## Troubleshooting

### Logs not appearing

1. Check that the server is running
2. Verify that requests are actually going through the proxy
3. Check the server console for any error messages
4. Ensure the sessions directory exists and is writable
5. Verify the correct session is selected in the dropdown

### Viewer not loading

1. Verify the server is accessible at the correct port
2. Check browser console for JavaScript errors
3. Ensure `/viewer` endpoint is properly configured
4. Hard refresh the page (Ctrl+F5 or Cmd+Shift+R) to clear cache

### "Failed to parse response" errors

If you see parsing errors in the console:
1. Ensure you're using the latest version with SSE support
2. The viewer now automatically detects and handles SSE streaming responses
3. Check that the log files aren't corrupted (each line should be valid JSON)

### Performance issues

1. Clear old logs if the log file is large using "Clear Session"
2. Delete unused sessions using "Delete Session"
3. Disable auto-refresh when viewing many logs
4. Use filters to reduce the number of displayed entries
5. Collapse system prompts and message history to improve render performance

### Subagent relationships not showing

1. Ensure both parent and child requests are in the same session
2. The viewer automatically detects Task tool calls and tool_result blocks
3. Refresh the page if relationships don't appear immediately

## Contributing

To modify the log viewer:

1. **UI Changes**: Edit `src/public/log-viewer.html`
2. **Logging Logic**: Edit `src/lib/request-logger.ts`
3. **Middleware**: Edit `src/lib/request-logger-middleware.ts`
4. **API Routes**: Edit `src/routes/logs/route.ts`

## License

Same as copilot-api project.
