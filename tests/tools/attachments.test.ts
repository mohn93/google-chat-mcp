import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerAttachmentTools } from '../../src/tools/attachments.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    getAttachment: vi.fn().mockResolvedValue({
      name: 'spaces/s1/messages/m1/attachments/a1',
      contentType: 'image/png',
      downloadUri: 'https://example.com/file.png',
    }),
    sendMessageWithAttachment: vi.fn().mockResolvedValue({
      name: 'spaces/s1/messages/m2',
      text: 'Here is the file',
    }),
  } as unknown as GoogleChatClient;
}

describe('Attachment Tools', () => {
  let server: McpServer;
  let mcpClient: Client;
  let mockChatClient: ReturnType<typeof createMockClient>;

  beforeEach(async () => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockChatClient = createMockClient();
    registerAttachmentTools(server, mockChatClient as unknown as GoogleChatClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    mcpClient = new Client({ name: 'test-client', version: '0.0.1' });
    await mcpClient.connect(clientTransport);
  });

  it('get_attachment calls getAttachment with attachmentName and returns metadata', async () => {
    const result = await mcpClient.callTool({
      name: 'get_attachment',
      arguments: { attachmentName: 'spaces/s1/messages/m1/attachments/a1' },
    });
    expect(mockChatClient.getAttachment).toHaveBeenCalledWith('spaces/s1/messages/m1/attachments/a1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('image/png');
    expect(text).toContain('https://example.com/file.png');
  });

  it('upload_attachment sends a message with the file attached', async () => {
    const result = await mcpClient.callTool({
      name: 'upload_attachment',
      arguments: { spaceName: 'spaces/s1', filePath: '/tmp/file.png', text: 'Here is the file' },
    });
    expect(mockChatClient.sendMessageWithAttachment).toHaveBeenCalledWith('spaces/s1', '/tmp/file.png', 'Here is the file');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/messages/m2');
  });

  it('upload_attachment works without optional text', async () => {
    const result = await mcpClient.callTool({
      name: 'upload_attachment',
      arguments: { spaceName: 'spaces/s1', filePath: '/tmp/file.png' },
    });
    expect(mockChatClient.sendMessageWithAttachment).toHaveBeenCalledWith('spaces/s1', '/tmp/file.png', undefined);
  });
});
