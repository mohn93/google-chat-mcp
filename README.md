# @mohn93/google-chat-mcp

MCP server for Google Chat — manage spaces, messages, members, reactions, and attachments through the Model Context Protocol.

## Features

- **18 MCP tools** covering the full Google Chat API
- **Spaces** — list, get, create, update, delete
- **Messages** — list, get, send, reply to threads, update, delete
- **Members** — list, add, remove
- **Reactions** — add, remove
- **Attachments** — get metadata, upload files
- **Two transports** — stdio (Claude Desktop, Cursor) and HTTP/SSE (web clients)
- **Automatic OAuth** — browser-based flow, token caching + auto-refresh

## Setup

### 1. Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable the **Google Chat API**
4. Go to **APIs & Services > Credentials**
5. Click **Create Credentials > OAuth client ID**
6. Select **Desktop app**, give it a name
7. Download the JSON and save it as `credentials.json`

### 2. Install & Run

```bash
# stdio transport (for Claude Desktop, Cursor, etc.)
npx @mohn93/google-chat-mcp --credentials-path ./credentials.json

# HTTP/SSE transport
npx @mohn93/google-chat-mcp --transport http --port 3000 --credentials-path ./credentials.json
```

On first run, your browser will open for Google authentication. Approve access and the token is cached automatically.

### 3. Claude Desktop Config

Add to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "google-chat": {
      "command": "npx",
      "args": [
        "@mohn93/google-chat-mcp",
        "--credentials-path",
        "/absolute/path/to/credentials.json"
      ]
    }
  }
}
```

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
- `list_spaces` — List all accessible spaces
- `get_space` — Get details of a specific space
- `create_space` — Create a new space
- `update_space` — Update space details
- `delete_space` — Delete a space

### Messages
- `list_messages` — List messages with optional date filtering
- `get_message` — Get a specific message
- `send_message` — Send a message to a space
- `reply_to_thread` — Reply to an existing thread
- `update_message` — Update a message's text
- `delete_message` — Delete a message

### Members
- `list_members` — List members of a space
- `add_member` — Add a user to a space
- `remove_member` — Remove a member

### Reactions
- `add_reaction` — Add an emoji reaction
- `remove_reaction` — Remove a reaction

### Attachments
- `get_attachment` — Get attachment metadata and download URL
- `upload_attachment` — Upload a file to a space

## Development

```bash
npm install
npm run build
npm test
```

## License

MIT
