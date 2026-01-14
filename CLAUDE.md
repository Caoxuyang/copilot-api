# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Copilot API is a reverse-engineered proxy for GitHub Copilot API that exposes it as OpenAI and Anthropic compatible services. It allows tools expecting OpenAI/Anthropic APIs to use GitHub Copilot as a backend.

## Build and Development Commands

```bash
# Install dependencies
bun install

# Development mode (watch mode)
bun run dev

# Production mode
bun run start

# Build for distribution
bun run build

# Type checking
bun run typecheck

# Linting (uses ESLint with Prettier integration)
bun run lint          # Lint staged files
bun run lint:all      # Lint all files

# Dead code detection
bun run knip
```

## Architecture

### Entry Points
- `src/main.ts` - CLI entry point using citty for subcommand handling (`start`, `auth`, `check-usage`, `debug`)
- `src/start.ts` - Main server startup logic with configuration options
- `src/server.ts` - Hono server setup with route registration

### Directory Structure
- `src/lib/` - Core utilities: state management, rate limiting, token handling, session logging, proxy configuration
- `src/routes/` - API route handlers organized by endpoint (chat-completions, messages, embeddings, models, etc.)
- `src/services/` - External service integrations:
  - `copilot/` - Copilot API calls (completions, embeddings, models)
  - `github/` - GitHub OAuth and token management

### API Compatibility Layer
The server exposes dual API compatibility:
- **OpenAI**: `/v1/chat/completions`, `/v1/models`, `/v1/embeddings`
- **Anthropic**: `/v1/messages`, `/v1/messages/count_tokens`

Routes are duplicated with and without `/v1/` prefix for compatibility.

### State Management
Global state in `src/lib/state.ts` holds runtime configuration: tokens, rate limits, account type, and feature flags.

### Path Alias
The project uses `~/` as a path alias for `./src/` (configured in tsconfig.json).

## Key Technologies
- **Bun** - Runtime and package manager
- **Hono** - Web framework
- **citty** - CLI framework
- **srvx** - HTTP server
- **Zod** - Schema validation

## Code Style Rules

### Array method callbacks
Do not pass functions directly to `.filter()`, `.map()`, `.some()`, `.every()`, etc. Always wrap in an arrow function to avoid unexpected behavior from additional arguments (index, array) being passed.

```typescript
// Bad
items.filter(isValid)

// Good
items.filter((item) => isValid(item))
```
