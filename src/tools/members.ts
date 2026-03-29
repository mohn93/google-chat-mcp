import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerMemberTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_members', 'List all members of a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
  }, async ({ spaceName }) => {
    const members = await client.listMembers(spaceName);
    return { content: [{ type: 'text', text: JSON.stringify(members, null, 2) }] };
  });

  server.tool('add_member', 'Add a user to a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    userId: z.string().describe('The user ID to add (e.g. user email or numeric ID)'),
  }, async ({ spaceName, userId }) => {
    const member = await client.addMember(spaceName, userId);
    return { content: [{ type: 'text', text: JSON.stringify(member, null, 2) }] };
  });

  server.tool('remove_member', 'Remove a member from a Google Chat space', {
    memberName: z.string().describe('The resource name of the membership to remove'),
  }, async ({ memberName }) => {
    await client.removeMember(memberName);
    return { content: [{ type: 'text', text: `Member ${memberName} removed successfully.` }] };
  });
}
