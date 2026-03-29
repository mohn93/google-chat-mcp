# @mohn93/google-chat-mcp

MCP server for Google Chat — manage spaces, messages, members, reactions, attachments, and GIFs through the Model Context Protocol.

## Features

- **20 MCP tools** covering the full Google Chat API
- **Spaces** — list, get, create, update, delete
- **Messages** — list (newest first), get, send, reply to threads, update, delete
- **Members** — list, add, remove, get user info
- **Reactions** — add, remove
- **Attachments** — get metadata, upload files with messages
- **GIFs** — send native Tenor GIFs
- **Two transports** — stdio and HTTP/SSE
- **Automatic OAuth** — browser-based flow, token caching + auto-refresh
- **Smart formatting** — concise human-readable responses, automatic user name resolution

## Setup

### 1. Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable the **Google Chat API**
4. Go to **APIs & Services > Credentials**
5. Click **Create Credentials > OAuth client ID**
6. Choose **Desktop app** or **Web application**
   - If **Web application**: add `http://localhost:18273/auth/callback` as an authorized redirect URI (or any `http://localhost:{port}/{path}` — the server reads it from your credentials file)
   - If **Desktop app**: no redirect URI needed
7. Download the JSON and save it as `credentials.json`

### 2. Install & Run

```bash
# Build from source
npm install && npm run build

# Run with stdio transport
node dist/index.js --credentials-path ./credentials.json

# Run with HTTP/SSE transport
node dist/index.js --transport http --port 3000 --credentials-path ./credentials.json
```

On first run, your browser will open for Google authentication. Approve access and the token is cached automatically.

### 3. Connect to AI Agents

#### Claude Code (CLI)

```bash
claude mcp add google-chat -- node /path/to/dist/index.js --credentials-path /path/to/credentials.json
```

Add `-s user` to make it available across all projects:

```bash
claude mcp add google-chat -s user -- node /path/to/dist/index.js --credentials-path /path/to/credentials.json
```

#### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "google-chat": {
      "command": "node",
      "args": [
        "/path/to/dist/index.js",
        "--credentials-path",
        "/path/to/credentials.json"
      ]
    }
  }
}
```

#### Cursor

Add to Cursor's MCP settings (Settings > MCP Servers):

```json
{
  "google-chat": {
    "command": "node",
    "args": [
      "/path/to/dist/index.js",
      "--credentials-path",
      "/path/to/credentials.json"
    ]
  }
}
```

#### Windsurf / Continue / Other MCP Clients

Any MCP client that supports stdio transport can connect. Use:
- **Command:** `node`
- **Args:** `/path/to/dist/index.js --credentials-path /path/to/credentials.json`

For HTTP/SSE clients, run the server with `--transport http --port 3000` and connect to `http://localhost:3000/sse`.

## CLI Options

| Flag | Default | Description |
|------|---------|-------------|
| `--transport` | `stdio` | Transport mode: `stdio` or `http` |
| `--port` | `3000` | Port for HTTP transport |
| `--credentials-path` | `./credentials.json` | Path to OAuth credentials file |
| `--token-path` | `./token.json` | Path to stored token |
| `--disable-token-saving` | `false` | Don't persist tokens to disk |

## Tools

### Spaces
| Tool | Description |
|------|-------------|
| `list_spaces` | List all accessible spaces (concise format, configurable pageSize) |
| `get_space` | Get full details of a specific space |
| `create_space` | Create a new space |
| `update_space` | Update space display name or description |
| `delete_space` | Delete a space |

### Messages
| Tool | Description |
|------|-------------|
| `list_messages` | List messages newest-first with sender names resolved. Supports date filtering (local timezone) and pageSize |
| `get_message` | Get a specific message with sender name resolved |
| `send_message` | Send a text message (optionally with an embedded GIF) |
| `reply_to_thread` | Reply to an existing thread |
| `update_message` | Update a message's text |
| `delete_message` | Delete a message |

### Members
| Tool | Description |
|------|-------------|
| `list_members` | List members with display names resolved |
| `add_member` | Add a user to a space |
| `remove_member` | Remove a member from a space |
| `get_user_info` | Look up a user's display name, email, and photo |

### Reactions
| Tool | Description |
|------|-------------|
| `add_reaction` | Add an emoji reaction to a message |
| `remove_reaction` | Remove a reaction |

### Attachments
| Tool | Description |
|------|-------------|
| `get_attachment` | Get attachment metadata and download URL |
| `upload_attachment` | Upload a file and send it as a message |

### GIFs
| Tool | Description |
|------|-------------|
| `send_gif` | Send a native embedded GIF (Tenor URLs only — `media.tenor.com`) |

## OAuth Scopes

The server requests these Google OAuth scopes:

- `chat.spaces` — read/write spaces
- `chat.messages` — read/write messages
- `chat.memberships` — read/write memberships
- `chat.messages.reactions` — read/write reactions
- `userinfo.profile` — authenticated user profile
- `directory.readonly` — workspace user directory (for name resolution)

## Troubleshooting

### `redirect_uri_mismatch` error
Your OAuth credentials have a registered redirect URI that doesn't match. The server reads the redirect URI from your `credentials.json` automatically. Make sure the URI registered in Google Cloud Console matches what's in the file.

### User names showing as `users/123456...`
The People API may not resolve names depending on your Google Workspace privacy settings. The server caches display names from Chat API responses (members, message senders) as a fallback.

### Token expired
Delete your `token.json` file and restart — the browser auth flow will re-trigger.

## Development

```bash
npm install
npm run build
npm test
```

## License

MIT
