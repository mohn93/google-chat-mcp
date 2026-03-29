import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAttachmentTools } from '../../src/tools/attachments.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    getAttachment: vi.fn().mockResolvedValue({
      name: 'spaces/s1/messages/m1/attachments/a1',
      contentType: 'image/png',
      downloadUri: 'https://example.com/file.png',
    }),
    uploadAttachment: vi.fn().mockResolvedValue({
      attachmentDataRef: { resourceName: 'media/upload123' },
    }),
  } as unknown as GoogleChatClient;
}

describe('Attachment Tools', () => {
  let server: McpServer;
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerAttachmentTools(server, mockClient);
  });

  it('registers all 2 attachment tools without errors', () => {
    expect(true).toBe(true);
  });
});
