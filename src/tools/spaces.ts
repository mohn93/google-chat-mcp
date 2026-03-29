import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerSpaceTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_spaces', 'List and search Google Chat spaces. Filter by name, type, or both.', {
    query: z.string().optional().describe('Search query to filter spaces by display name (case-insensitive)'),
    type: z.enum(['SPACE', 'GROUP_CHAT', 'DIRECT_MESSAGE']).optional().describe('Filter by space type'),
    pageSize: z.number().optional().describe('Max spaces to return (default 50)'),
  }, withErrorHandler(async ({ query, type, pageSize }) => {
    let spaces = await client.listSpaces(query || type ? 500 : pageSize);
    if (type) {
      spaces = spaces.filter(s => s.spaceType === type);
    }
    if (query) {
      const q = query.toLowerCase();
      spaces = spaces.filter(s =>
        (s.displayName ?? '').toLowerCase().includes(q) ||
        (s.name ?? '').toLowerCase().includes(q)
      );
    }
    if (pageSize) {
      spaces = spaces.slice(0, pageSize);
    }
    const summary = spaces.map(s => {
      const name = s.displayName ?? '(unnamed)';
      const typ = s.spaceType ?? 'UNKNOWN';
      return `${s.name} | ${name} | ${typ}`;
    }).join('\n');
    const label = [
      query ? `matching "${query}"` : null,
      type ? `type=${type}` : null,
    ].filter(Boolean).join(', ');
    const header = label ? `Found ${spaces.length} spaces (${label})` : `Found ${spaces.length} spaces`;
    return {
      content: [{ type: 'text', text: `${header}:\n\n${summary}` }],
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
