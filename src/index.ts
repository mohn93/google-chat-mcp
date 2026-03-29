#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { Command } from 'commander';
import express from 'express';
import { fileURLToPath } from 'url';
import { authenticate } from './auth.js';
import { GoogleChatClient } from './google-chat.js';
import { registerSpaceTools } from './tools/spaces.js';
import { registerMessageTools } from './tools/messages.js';
import { registerMemberTools } from './tools/members.js';
import { registerReactionTools } from './tools/reactions.js';
import { registerAttachmentTools } from './tools/attachments.js';
import { registerGifTools } from './tools/gifs.js';

export function createServer(client: GoogleChatClient): McpServer {
  const server = new McpServer({
    name: '@mohn93/google-chat-mcp',
    version: '0.1.0',
  });

  registerSpaceTools(server, client);
  registerMessageTools(server, client);
  registerMemberTools(server, client);
  registerReactionTools(server, client);
  registerAttachmentTools(server, client);
  registerGifTools(server, client);

  return server;
}

async function main() {
  const program = new Command()
    .name('google-chat-mcp')
    .description('MCP server for Google Chat')
    .option('--transport <type>', 'Transport: stdio or http', 'stdio')
    .option('--port <number>', 'Port for HTTP transport', '3000')
    .option('--credentials-path <path>', 'Path to OAuth credentials file', './credentials.json')
    .option('--token-path <path>', 'Path to token file', './token.json')
    .option('--disable-token-saving', 'Do not persist tokens to disk', false)
    .option('--tenor-api-key <key>', 'Tenor API key for GIF search (free from Google Cloud Console)')
    .parse();

  const opts = program.opts();

  const auth = await authenticate({
    credentialsPath: opts.credentialsPath,
    tokenPath: opts.tokenPath,
    disableTokenSaving: opts.disableTokenSaving,
  });

  const client = GoogleChatClient.fromAuth(auth, opts.tenorApiKey);
  const server = createServer(client);

  if (opts.transport === 'http') {
    const app = express();
    const port = parseInt(opts.port, 10);
    const transports = new Map<string, SSEServerTransport>();

    app.get('/sse', async (_req, res) => {
      const transport = new SSEServerTransport('/message', res);
      transports.set(transport.sessionId, transport);
      res.on('close', () => transports.delete(transport.sessionId));
      await server.connect(transport);
    });

    app.post('/message', async (req, res) => {
      const sessionId = req.query.sessionId as string;
      const transport = transports.get(sessionId);
      if (transport) {
        await transport.handlePostMessage(req, res);
      } else {
        res.status(400).json({ error: 'Invalid or missing session ID' });
      }
    });

    app.listen(port, () => {
      console.error(`Google Chat MCP server listening on http://localhost:${port}`);
      console.error(`SSE endpoint: http://localhost:${port}/sse`);
    });
  } else {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('Google Chat MCP server running on stdio');
  }
}

const __filename = fileURLToPath(import.meta.url);

if (process.argv[1] === __filename) {
  main().catch((err) => {
    console.error('Fatal error:', err.message);
    process.exit(1);
  });
}
