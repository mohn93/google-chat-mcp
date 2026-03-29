import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerReactionTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('add_reaction', 'Add an emoji reaction to a message', {
    messageName: z.string().describe('The resource name of the message to react to'),
    emoji: z.string().describe('The emoji to react with (unicode, e.g. 👍)'),
  }, withErrorHandler(async ({ messageName, emoji }) => {
    const reaction = await client.addReaction(messageName, emoji);
    return { content: [{ type: 'text', text: JSON.stringify(reaction, null, 2) }] };
  }));

  server.tool('remove_reaction', 'Remove an emoji reaction from a message', {
    reactionName: z.string().describe('The resource name of the reaction to remove'),
  }, withErrorHandler(async ({ reactionName }) => {
    await client.removeReaction(reactionName);
    return { content: [{ type: 'text', text: `Reaction ${reactionName} removed successfully.` }] };
  }));
}
