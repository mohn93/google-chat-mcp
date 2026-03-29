import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerMessageTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_messages', 'List messages in a Google Chat space with optional date filtering', {
    spaceName: z.string().describe('The resource name of the space (e.g. spaces/AAAA)'),
    startDate: z.string().optional().describe('Filter start date (YYYY-MM-DD)'),
    endDate: z.string().optional().describe('Filter end date (YYYY-MM-DD)'),
    pageSize: z.number().optional().describe('Max messages to return (default 100)'),
  }, withErrorHandler(async ({ spaceName, startDate, endDate, pageSize }) => {
    const messages = await client.listMessages(spaceName, startDate, endDate, pageSize);
    return { content: [{ type: 'text', text: JSON.stringify(messages, null, 2) }] };
  }));

  server.tool('get_message', 'Get a specific message from Google Chat', {
    messageName: z.string().describe('The resource name of the message'),
  }, withErrorHandler(async ({ messageName }) => {
    const message = await client.getMessage(messageName);
    return { content: [{ type: 'text', text: JSON.stringify(message, null, 2) }] };
  }));

  server.tool('send_message', 'Send a message to a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    text: z.string().describe('The message text to send'),
  }, withErrorHandler(async ({ spaceName, text }) => {
    const message = await client.sendMessage(spaceName, text);
    return { content: [{ type: 'text', text: JSON.stringify(message, null, 2) }] };
  }));

  server.tool('reply_to_thread', 'Reply to an existing thread in a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    threadName: z.string().describe('The resource name of the thread (e.g. spaces/AAAA/threads/BBBB)'),
    text: z.string().describe('The reply text'),
  }, withErrorHandler(async ({ spaceName, threadName, text }) => {
    const message = await client.replyToThread(spaceName, threadName, text);
    return { content: [{ type: 'text', text: JSON.stringify(message, null, 2) }] };
  }));

  server.tool('update_message', 'Update the text of an existing message', {
    messageName: z.string().describe('The resource name of the message to update'),
    text: z.string().describe('The new message text'),
  }, withErrorHandler(async ({ messageName, text }) => {
    const message = await client.updateMessage(messageName, text);
    return { content: [{ type: 'text', text: JSON.stringify(message, null, 2) }] };
  }));

  server.tool('delete_message', 'Delete a message from Google Chat', {
    messageName: z.string().describe('The resource name of the message to delete'),
  }, withErrorHandler(async ({ messageName }) => {
    await client.deleteMessage(messageName);
    return { content: [{ type: 'text', text: `Message ${messageName} deleted successfully.` }] };
  }));
}
