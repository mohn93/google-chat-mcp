import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerGifTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('search_gifs', 'Search for GIFs using Tenor (requires --tenor-api-key)', {
    query: z.string().describe('Search query for GIFs (e.g. "thumbs up", "celebration")'),
    limit: z.number().optional().describe('Max results to return (default 10, max 50)'),
  }, withErrorHandler(async ({ query, limit }) => {
    const results = await client.searchGifs(query, limit);
    const lines = results.map((g, i) =>
      `${i + 1}. ${g.title}\n   URL: ${g.url}`
    ).join('\n\n');
    return {
      content: [{ type: 'text', text: `Found ${results.length} GIFs for "${query}":\n\n${lines}` }],
    };
  }));

  server.tool('send_gif', 'Send a GIF to a Google Chat space (Tenor URLs only)', {
    spaceName: z.string().describe('The resource name of the space'),
    gifUrl: z.string().describe('Tenor GIF URL (from search_gifs or media.tenor.com)'),
    text: z.string().optional().describe('Optional message text to accompany the GIF'),
  }, withErrorHandler(async ({ spaceName, gifUrl, text }) => {
    const message = await client.sendGif(spaceName, gifUrl, text);
    return {
      content: [{ type: 'text', text: `GIF sent successfully to ${spaceName}` }],
    };
  }));
}
