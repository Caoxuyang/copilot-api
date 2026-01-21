# Changelog

All notable changes to the Claude Code Log Viewer will be documented in this file.

## [Unreleased]

### Added
- Session management with dropdown selector
- Subagent tracking and parent-child relationship visualization
- SSE (Server-Sent Events) streaming response support
- Collapsible system prompts for better readability
- Message history pagination (show first 10, expand to show all)
- Copy buttons for system prompts, text outputs, and tool inputs
- Visual badges for subagent types and operations
- Jump-to-parent/child navigation links
- Session deletion functionality
- Individual session log clearing

### Fixed
- JSON parsing errors when handling SSE streaming responses
  - Fixed `createRequestItem` function to check for SSE format before JSON parsing
  - Fixed `createDetailPanel` function to properly handle SSE responses
  - Added SSE detection logic to prevent "Unexpected token 'e'" errors
- Lint errors in TypeScript files:
  - Fixed unnecessary conditional checks in `request-logger-middleware.ts`
  - Replaced `.forEach()` with `for...of` loops for better performance
  - Removed unused variables (`currentSessionStartedAt`, `stats`)
  - Reduced code nesting depth by extracting helper functions
  - Removed unnecessary `async` keyword from synchronous handlers
  - Fixed line ending issues (CRLF → LF)

### Changed
- Log storage moved from single file to per-session files (`requests-<session-id>.jsonl`)
- Session timeout increased to 5 minutes of inactivity
- Default message display limited to 10 with expand option
- Response body display now collapsible
- Improved visual hierarchy with better color coding

### Technical Details

#### SSE Response Handling
The viewer now properly detects and parses Server-Sent Events format:
- Checks for `event:` and `data:` markers before attempting JSON parse
- Reconstructs streaming responses into complete message objects
- Displays both raw event stream and reconstructed response
- Handles partial token streaming and tool use events

#### Subagent Detection
Automatically identifies subagent requests by:
- Analyzing system prompts for subagent indicators
- Tracking Task tool calls in parent responses
- Matching tool_result blocks in child requests
- Building parent-child relationship maps

#### Performance Improvements
- Message pagination reduces initial render time
- Collapsible sections reduce DOM complexity
- Per-session file storage improves disk I/O
- Optimized search and filter operations

## [Initial Release]

### Added
- Basic request/response logging
- Web-based log viewer interface
- Dark-themed GitHub-inspired UI
- JSON syntax highlighting
- Search and filter functionality
- Statistics dashboard
- Auto-refresh capability
- REST API for programmatic access
