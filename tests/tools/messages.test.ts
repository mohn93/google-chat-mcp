import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerMessageTools } from '../../src/tools/messages.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    listMessages: vi.fn().mockResolvedValue([{ name: 'spaces/s1/messages/m1', text: 'hi' }]),
    getMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m1', text: 'hi' }),
    sendMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m2', text: 'hello' }),
    replyToThread: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m3', text: 'reply' }),
    updateMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m1', text: 'updated' }),
    deleteMessage: vi.fn().mockResolvedValue(undefined),
  } as unknown as GoogleChatClient;
}

describe('Message Tools', () => {
  let server: McpServer;
  let mcpClient: Client;
  let mockChatClient: ReturnType<typeof createMockClient>;

  beforeEach(async () => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockChatClient = createMockClient();
    registerMessageTools(server, mockChatClient as unknown as GoogleChatClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    mcpClient = new Client({ name: 'test-client', version: '0.0.1' });
    await mcpClient.connect(clientTransport);
  });

  it('list_messages calls listMessages with all args and returns result', async () => {
    const result = await mcpClient.callTool({
      name: 'list_messages',
      arguments: { spaceName: 'spaces/s1', startDate: '2024-01-01', endDate: '2024-01-31', pageSize: 50 },
    });
    expect(mockChatClient.listMessages).toHaveBeenCalledWith('spaces/s1', '2024-01-01', '2024-01-31', 50);
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/messages/m1');
  });

  it('get_message calls getMessage with messageName', async () => {
    const result = await mcpClient.callTool({
      name: 'get_message',
      arguments: { messageName: 'spaces/s1/messages/m1' },
    });
    expect(mockChatClient.getMessage).toHaveBeenCalledWith('spaces/s1/messages/m1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('hi');
  });

  it('send_message calls sendMessage with spaceName and text', async () => {
    const result = await mcpClient.callTool({
      name: 'send_message',
      arguments: { spaceName: 'spaces/s1', text: 'hello' },
    });
    expect(mockChatClient.sendMessage).toHaveBeenCalledWith('spaces/s1', 'hello');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/messages/m2');
  });

  it('reply_to_thread calls replyToThread with all params', async () => {
    const result = await mcpClient.callTool({
      name: 'reply_to_thread',
      arguments: { spaceName: 'spaces/s1', threadName: 'spaces/s1/threads/t1', text: 'reply' },
    });
    expect(mockChatClient.replyToThread).toHaveBeenCalledWith('spaces/s1', 'spaces/s1/threads/t1', 'reply');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/messages/m3');
  });

  it('update_message calls updateMessage with messageName and text', async () => {
    const result = await mcpClient.callTool({
      name: 'update_message',
      arguments: { messageName: 'spaces/s1/messages/m1', text: 'updated' },
    });
    expect(mockChatClient.updateMessage).toHaveBeenCalledWith('spaces/s1/messages/m1', 'updated');
    const text = (result.content as any)[0].text;
    expect(text).toContain('updated');
  });

  it('delete_message calls deleteMessage and returns success message', async () => {
    const result = await mcpClient.callTool({
      name: 'delete_message',
      arguments: { messageName: 'spaces/s1/messages/m1' },
    });
    expect(mockChatClient.deleteMessage).toHaveBeenCalledWith('spaces/s1/messages/m1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('deleted successfully');
  });
});
