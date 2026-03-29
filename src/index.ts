#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { Command } from 'commander';
import express from 'express';
import { authenticate } from './auth.js';
import { GoogleChatClient } from './google-chat.js';
import { registerSpaceTools } from './tools/spaces.js';
import { registerMessageTools } from './tools/messages.js';
import { registerMemberTools } from './tools/members.js';
import { registerReactionTools } from './tools/reactions.js';
import { registerAttachmentTools } from './tools/attachments.js';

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
    .parse();

  const opts = program.opts();

  const auth = await authenticate({
    credentialsPath: opts.credentialsPath,
    tokenPath: opts.tokenPath,
    disableTokenSaving: opts.disableTokenSaving,
  });

  const client = GoogleChatClient.fromAuth(auth);
  const server = createServer(client);

  if (opts.transport === 'http') {
    const app = express();
    const port = parseInt(opts.port, 10);
    let sseTransport: SSEServerTransport;

    app.get('/sse', async (_req, res) => {
      sseTransport = new SSEServerTransport('/message', res);
      await server.connect(sseTransport);
    });

    app.post('/message', async (req, res) => {
      if (sseTransport) {
        await sseTransport.handlePostMessage(req, res);
      } else {
        res.status(503).json({ error: 'No active SSE connection' });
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

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('/index.js') || process.argv[1].endsWith('/index.ts'));

if (isDirectRun) {
  main().catch((err) => {
    console.error('Fatal error:', err.message);
    process.exit(1);
  });
}
