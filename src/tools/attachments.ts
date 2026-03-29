import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';
import { withErrorHandler } from './error-handler.js';

export function registerAttachmentTools(server: McpServer, client: GoogleChatClient): void {
  server.tool('get_attachment', 'Get metadata and download URI for a message attachment', {
    attachmentName: z.string().describe('The resource name of the attachment (e.g. spaces/AAAA/messages/BBBB/attachments/CCCC)'),
  }, withErrorHandler(async ({ attachmentName }) => {
    const attachment = await client.getAttachment(attachmentName);
    return { content: [{ type: 'text', text: JSON.stringify(attachment, null, 2) }] };
  }));

  server.tool('upload_attachment', 'Upload a file and send it as a message in a Google Chat space', {
    spaceName: z.string().describe('The resource name of the space'),
    filePath: z.string().describe('Absolute path to the file to upload'),
    text: z.string().optional().describe('Optional message text to accompany the attachment'),
  }, withErrorHandler(async ({ spaceName, filePath, text }) => {
    const message = await client.sendMessageWithAttachment(spaceName, filePath, text);
    return { content: [{ type: 'text', text: JSON.stringify(message, null, 2) }] };
  }));
}
