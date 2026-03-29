import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerSpaceTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_spaces', 'List accessible Google Chat spaces. Optionally filter by name.', {
    query: z.string().optional().describe('Search query to filter spaces by display name (case-insensitive)'),
    pageSize: z.number().optional().describe('Max spaces to return (default 50)'),
  }, withErrorHandler(async ({ query, pageSize }) => {
    let spaces = await client.listSpaces(query ? 500 : pageSize);
    if (query) {
      const q = query.toLowerCase();
      spaces = spaces.filter(s =>
        (s.displayName ?? '').toLowerCase().includes(q)
      );
      if (pageSize) {
        spaces = spaces.slice(0, pageSize);
      }
    }
    const summary = spaces.map(s =>
      `${s.name} | ${s.displayName ?? '(unnamed)'} | ${s.spaceType ?? 'UNKNOWN'}`
    ).join('\n');
    return {
      content: [{ type: 'text', text: `Found ${spaces.length} spaces:\n\n${summary}` }],
    };
  }));

  server.tool('get_space', 'Get details of a specific Google Chat space', {
    spaceName: z.string().describe('The resource name of the space (e.g. spaces/AAAA)'),
  }, withErrorHandler(async ({ spaceName }) => {
    const space = await client.getSpace(spaceName);
    return { content: [{ type: 'text', text: JSON.stringify(space, null, 2) }] };
  }));

  server.tool('create_space', 'Create a new Google Chat space', {
    displayName: z.string().describe('Display name for the space'),
    spaceType: z.string().describe('Type of space: SPACE or GROUP_CHAT'),
    description: z.string().optional().describe('Optional description for the space'),
  }, withErrorHandler(async ({ displayName, spaceType, description }) => {
    const space = await client.createSpace(displayName, spaceType, description);
    return { content: [{ type: 'text', text: JSON.stringify(space, null, 2) }] };
  }));

  server.tool('update_space', 'Update a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    displayName: z.string().optional().describe('New display name'),
    description: z.string().optional().describe('New description'),
  }, withErrorHandler(async ({ spaceName, displayName, description }) => {
    const space = await client.updateSpace(spaceName, displayName, description);
    return { content: [{ type: 'text', text: JSON.stringify(space, null, 2) }] };
  }));

  server.tool('delete_space', 'Delete a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space to delete'),
  }, withErrorHandler(async ({ spaceName }) => {
    await client.deleteSpace(spaceName);
    return { content: [{ type: 'text', text: `Space ${spaceName} deleted successfully.` }] };
  }));
}
