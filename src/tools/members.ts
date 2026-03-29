import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerMemberTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_members', 'List all members of a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    pageSize: z.number().optional().describe('Max members to return (default 100)'),
  }, withErrorHandler(async ({ spaceName, pageSize }) => {
    const members = await client.listMembers(spaceName, pageSize);

    const lines = await Promise.all(members.map(async (m) => {
      const userId = m.member?.name ?? 'unknown';
      const memberType = m.member?.type ?? 'UNKNOWN';
      let displayName: string;
      if (memberType === 'BOT') {
        displayName = m.member?.displayName ?? 'Bot';
      } else {
        displayName = await client.getUserDisplayName(userId);
      }
      const role = m.role ?? 'MEMBER';
      return `${displayName} | ${userId} | ${memberType} | ${role}`;
    }));

    return {
      content: [{ type: 'text', text: `${members.length} members:\n\n${lines.join('\n')}` }],
    };
  }));

  server.tool('add_member', 'Add a user to a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    userId: z.string().describe('The user ID to add (e.g. user email or numeric ID)'),
  }, withErrorHandler(async ({ spaceName, userId }) => {
    const member = await client.addMember(spaceName, userId);
    return { content: [{ type: 'text', text: JSON.stringify(member, null, 2) }] };
  }));

  server.tool('remove_member', 'Remove a member from a Google Chat space', {
    memberName: z.string().describe('The resource name of the membership to remove'),
  }, withErrorHandler(async ({ memberName }) => {
    await client.removeMember(memberName);
    return { content: [{ type: 'text', text: `Member ${memberName} removed successfully.` }] };
  }));

  server.tool('find_dm', 'Find a direct message space by searching for a person\'s name. Searches through all DMs to find one with a matching member.', {
    query: z.string().describe('Person\'s name to search for (case-insensitive, partial match)'),
  }, withErrorHandler(async ({ query }) => {
    const result = await client.findDmByMemberName(query);
    if (!result) {
      return {
        content: [{ type: 'text', text: `No DM found with a member matching "${query}". You may not have an existing DM with this person.` }],
      };
    }
    return {
      content: [{ type: 'text', text: `Found DM with ${result.memberName}:\n\nSpace: ${result.space.name}` }],
    };
  }));

  server.tool('get_user_info', 'Get display name and contact info for a Google Chat user', {
    userId: z.string().describe('The user ID (e.g. users/12345 or just 12345)'),
  }, withErrorHandler(async ({ userId }) => {
    const info = await client.getUserInfo(userId);
    return {
      content: [{ type: 'text', text: JSON.stringify(info, null, 2) }],
    };
  }));
}
