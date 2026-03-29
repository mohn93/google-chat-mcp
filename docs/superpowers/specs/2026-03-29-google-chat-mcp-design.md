# @mohn93/google-chat-mcp — Design Spec

## Overview

A Node.js MCP server for Google Chat that exposes full collaboration capabilities (spaces, messages, members, reactions, attachments) via the Model Context Protocol. Published as an npm package, supports both stdio and HTTP (SSE) transports.

This is an alternative to [chy168/google-chat-mcp-server](https://github.com/chy168/google-chat-mcp-server) (Python, read-only) — rebuilt in Node.js/TypeScript with write operations and a broader tool set.

## MCP Tools (18 total)

### Spaces (5 tools)

| Tool | Parameters | Description |
|------|-----------|-------------|
| `list_spaces` | — | List all accessible Google Chat spaces |
| `get_space` | `spaceName` | Get details of a specific space |
| `create_space` | `displayName`, `spaceType`, `description?` | Create a new space |
| `update_space` | `spaceName`, `displayName?`, `description?` | Update space details |
| `delete_space` | `spaceName` | Delete a space |

### Messages (6 tools)

| Tool | Parameters | Description |
|------|-----------|-------------|
| `list_messages` | `spaceName`, `startDate?`, `endDate?`, `pageSize?` | List messages with optional date filtering |
| `get_message` | `messageName` | Get a specific message |
| `send_message` | `spaceName`, `text` | Send a message to a space |
| `reply_to_thread` | `spaceName`, `threadName`, `text` | Reply to an existing thread (uses `thread.name` from the Google Chat API) |
| `update_message` | `messageName`, `text` | Update a message's content |
| `delete_message` | `messageName` | Delete a message |

### Members (3 tools)

| Tool | Parameters | Description |
|------|-----------|-------------|
| `list_members` | `spaceName` | List members of a space |
| `add_member` | `spaceName`, `userId` | Add a member to a space |
| `remove_member` | `memberName` | Remove a member from a space |

### Reactions (2 tools)

| Tool | Parameters | Description |
|------|-----------|-------------|
| `add_reaction` | `messageName`, `emoji` | Add a reaction to a message |
| `remove_reaction` | `reactionName` | Remove a reaction |

### Attachments (2 tools)

| Tool | Parameters | Description |
|------|-----------|-------------|
| `get_attachment` | `attachmentName` | Get attachment metadata/download URL |
| `upload_attachment` | `spaceName`, `filePath` | Upload an attachment to a space |

## Authentication

OAuth 2.0 with automatic browser-based flow:

1. User provides a `credentials.json` from Google Cloud Console (one-time setup)
2. On first run (no valid token), a temporary local HTTP server starts on a random port
3. Browser opens automatically to Google's consent screen
4. User approves — Google redirects to `http://localhost:{port}/callback`
5. Auth code is captured, exchanged for tokens, saved to `token.json`
6. Temp server shuts down, MCP server starts
7. On subsequent runs, cached token is used and auto-refreshed silently
8. If refresh fails, the browser flow is triggered again

**OAuth Scopes:**

```
https://www.googleapis.com/auth/chat.spaces
https://www.googleapis.com/auth/chat.messages
https://www.googleapis.com/auth/chat.memberships
https://www.googleapis.com/auth/chat.messages.reactions
https://www.googleapis.com/auth/userinfo.profile
```

## Transport & CLI

Two transport modes:

```bash
# stdio (default)
npx @mohn93/google-chat-mcp

# HTTP SSE
npx @mohn93/google-chat-mcp --transport http --port 3000
```

**CLI flags:**

| Flag | Default | Description |
|------|---------|-------------|
| `--transport` | `stdio` | Transport mode: `stdio` or `http` |
| `--port` | `3000` | Port for HTTP transport |
| `--credentials-path` | `./credentials.json` | Path to OAuth credentials file |
| `--token-path` | `./token.json` | Path to stored token |
| `--disable-token-saving` | `false` | Don't persist tokens to disk |

## Project Structure

```
@mohn93/google-chat-mcp/
├── src/
│   ├── index.ts              # CLI entry point, transport setup
│   ├── auth.ts               # OAuth 2.0 flow (local callback server, token mgmt)
│   ├── google-chat.ts        # Google Chat API client wrapper
│   └── tools/
│       ├── spaces.ts         # space tools (list, get, create, update, delete)
│       ├── messages.ts       # message tools (list, get, send, reply, update, delete)
│       ├── members.ts        # member tools (list, add, remove)
│       ├── reactions.ts      # reaction tools (add, remove)
│       └── attachments.ts    # attachment tools (get, upload)
├── package.json
├── tsconfig.json
├── README.md
└── .gitignore
```

## Tech Stack

**Runtime dependencies:**
- `@modelcontextprotocol/sdk` — MCP protocol implementation
- `googleapis` — Google Chat API client
- `google-auth-library` — OAuth 2.0
- `commander` — CLI argument parsing
- `open` — open browser for OAuth flow

**Dev dependencies:**
- `typescript`
- `@types/node`

**Build:**
- TypeScript compiled to `dist/` via `tsc`
- `"bin": { "google-chat-mcp": "./dist/index.js" }`
- `"files": ["dist"]` for lean npm package
- `engines: { node: ">=18" }`

## Error Handling

- API errors return structured messages with Google API error code and description (no raw stack traces)
- Token expired + refresh fails: auto-triggers browser OAuth flow
- Rate limiting (429): returns error with retry-after hint, no automatic retry
- Invalid space/message name: format validation before API call
- Missing credentials.json: clear error with setup instructions
- Port conflict (HTTP transport): error with `--port` suggestion
- Pagination: handled internally by list tools, default max 100 items (configurable via `pageSize`)
