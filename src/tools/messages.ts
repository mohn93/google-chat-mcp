import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerMessageTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('list_messages', 'List messages in a Google Chat space (newest first). Dates are in local time.', {
    spaceName: z.string().describe('The resource name of the space (e.g. spaces/AAAA)'),
    startDate: z.string().optional().describe('Filter start date in local time (YYYY-MM-DD)'),
    endDate: z.string().optional().describe('Filter end date in local time (YYYY-MM-DD)'),
    pageSize: z.number().optional().describe('Max messages to return (default 25)'),
  }, withErrorHandler(async ({ spaceName, startDate, endDate, pageSize }) => {
    const messages = await client.listMessages(spaceName, startDate, endDate, pageSize ?? 25);

    // Reverse to show newest first
    messages.reverse();

    // Resolve sender names
    const lines = await Promise.all(messages.map(async (m) => {
      const senderId = m.sender?.name ?? 'unknown';
      const senderType = m.sender?.type;
      let senderName: string;
      if (senderType === 'BOT') {
        senderName = m.sender?.displayName ?? 'Bot';
      } else {
        senderName = await client.getUserDisplayName(senderId);
      }
      const time = m.createTime ? new Date(m.createTime).toLocaleTimeString() : '';
      const rawText = m.text?.replace(/\u200B/g, '').trim();
      const text = rawText || (m.attachment?.length ? '(attachment)' : '(no text)');
      const gifs = (m as any).attachedGifs?.length ? ' [GIF]' : '';
      const attachments = m.attachment?.length ? ` [${m.attachment.length} attachment(s)]` : '';
      const thread = m.thread?.name ? ` (thread: ${m.thread.name})` : '';
      return `[${time}] ${senderName}: ${text}${gifs}${attachments}${thread}`;
    }));

    return {
      content: [{ type: 'text', text: `${messages.length} messages (newest first):\n\n${lines.join('\n')}` }],
    };
  }));

  server.tool('get_message', 'Get a specific message from Google Chat', {
    messageName: z.string().describe('The resource name of the message'),
  }, withErrorHandler(async ({ messageName }) => {
    const message = await client.getMessage(messageName);
    const senderId = message.sender?.name ?? 'unknown';
    const senderType = message.sender?.type;
    let senderName: string;
    if (senderType === 'BOT') {
      senderName = message.sender?.displayName ?? 'Bot';
    } else {
      senderName = await client.getUserDisplayName(senderId);
    }

    return {
      content: [{ type: 'text', text: JSON.stringify({ ...message, senderDisplayName: senderName }, null, 2) }],
    };
  }));

  server.tool('send_message', 'Send a message to a Google Chat space (optionally with a GIF)', {
    spaceName: z.string().describe('The resource name of the space'),
    text: z.string().describe('The message text to send'),
    gifUrl: z.string().optional().describe('Optional Tenor GIF URL to embed natively'),
  }, withErrorHandler(async ({ spaceName, text, gifUrl }) => {
    const message = await client.sendMessage(spaceName, text, gifUrl);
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
