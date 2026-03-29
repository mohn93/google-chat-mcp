import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerGifTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('send_gif', 'Send a native embedded GIF to a Google Chat space. Only Tenor URLs (media.tenor.com) work as native GIFs.', {
    spaceName: z.string().describe('The resource name of the space'),
    gifUrl: z.string().describe('Tenor GIF URL (e.g. https://media.tenor.com/..../something.gif)'),
    text: z.string().optional().describe('Optional message text to accompany the GIF'),
  }, withErrorHandler(async ({ spaceName, gifUrl, text }) => {
    const message = await client.sendGif(spaceName, gifUrl, text);
    return {
      content: [{ type: 'text', text: `GIF sent successfully to ${spaceName}` }],
    };
  }));
}
