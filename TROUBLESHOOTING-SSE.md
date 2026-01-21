# Troubleshooting Guide: SSE Parsing Errors

## Problem: "Failed to parse for preview: SyntaxError: Unexpected token 'e', "event: mes"... is not valid JSON"

### What Causes This Error?

This error occurs when the log viewer attempts to parse Server-Sent Events (SSE) streaming responses as JSON. SSE responses have a different format:

```
event: message_start
data: {"type":"message_start","message":{"id":"msg_123"}}

event: content_block_delta
data: {"type":"content_block_delta","delta":{"text":"Hello"}}
```

When JavaScript tries to `JSON.parse()` this text starting with `"event: mes..."`, it fails because it expects valid JSON like `{"key":"value"}`.

### Solution

The fix involves checking whether a response is in SSE format before attempting to parse it as JSON.

### Code Changes Made

#### 1. Fixed `createRequestItem` Function (Line ~1051-1072)

**Before:**
```javascript
// Count tool calls in the response
if (log.response && log.response.body) {
    const resBody = typeof log.response.body === 'string'
        ? JSON.parse(log.response.body)  // ❌ This fails on SSE responses
        : log.response.body;
    toolCallCount = resBody.content?.filter(c => c.type === 'tool_use').length || 0;
}
```

**After:**
```javascript
// Count tool calls in the response
if (log.response && log.response.body) {
    try {
        let resBody = typeof log.response.body === 'string'
            ? log.response.body
            : log.response.body;

        // Check if it's SSE format and parse accordingly
        if (typeof resBody === 'string') {
            const sseResult = parseSSEResponse(resBody);
            if (sseResult) {
                resBody = sseResult.reconstructed;  // ✅ Use reconstructed response
            } else {
                resBody = JSON.parse(resBody);
            }
        }

        toolCallCount = resBody.content?.filter(c => c.type === 'tool_use').length || 0;
    } catch (e) {
        // Ignore parsing errors for preview
    }
}
```

#### 2. Fixed `createDetailPanel` Function (Line ~1139-1157)

**Before:**
```javascript
// Parse Claude API response
if (log.response && log.response.body) {
    try {
        const body = typeof log.response.body === 'string'
            ? JSON.parse(log.response.body)  // ❌ This fails on SSE responses
            : log.response.body;
        responseDetails = parseClaudeResponse(body);
    } catch (e) {
        console.error('Failed to parse response:', e);
    }
}
```

**After:**
```javascript
// Parse Claude API response
if (log.response && log.response.body) {
    try {
        // parseClaudeResponse handles both JSON and SSE formats
        let body = log.response.body;

        // Only parse as JSON if it's a string and NOT SSE format
        if (typeof body === 'string') {
            // Check if it looks like SSE (let parseClaudeResponse handle it)
            if (!body.includes('event:') && !body.includes('data:')) {
                body = JSON.parse(body);
            }
        }

        responseDetails = parseClaudeResponse(body);  // ✅ Handles SSE internally
    } catch (e) {
        console.error('Failed to parse response:', e);
    }
}
```

### How It Works

1. **Detection**: Before parsing as JSON, check if the string contains SSE markers (`event:` or `data:`)
2. **SSE Parsing**: If detected, use the existing `parseSSEResponse()` function to reconstruct the response
3. **Fallback**: If not SSE, proceed with normal JSON parsing
4. **Error Handling**: Wrap everything in try-catch to gracefully handle any edge cases

### Verifying the Fix

After applying the fix:

1. **Browser Console**: Should no longer show parsing errors
2. **Log Display**: Both JSON and SSE responses should display correctly
3. **Streaming Events**: SSE responses show reconstructed message and event details
4. **Tool Calls**: Properly counted and displayed for both response types

### Related Files

- `src/public/log-viewer.html` (lines 1051-1072, 1139-1157)
- `parseSSEResponse()` function (line ~698-789)
- `parseClaudeResponse()` function (line ~980-1023)

### Testing

To test if the fix is working:

1. Make a request that returns an SSE streaming response
2. Check browser console (F12) for any errors
3. View the log entry in the viewer
4. Expand the response details
5. Verify both "Reconstructed Response" and "SSE Event Stream" sections appear

### Additional Notes

- The `parseSSEResponse()` function was already present but wasn't being used in the preview logic
- The fix reuses existing code rather than duplicating SSE parsing logic
- Both regular JSON and SSE streaming responses are now handled seamlessly
- The viewer displays SSE responses with additional formatting to show the event stream structure
