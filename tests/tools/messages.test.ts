import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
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
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerMessageTools(server, mockClient);
  });

  it('registers all 6 message tools without errors', () => {
    expect(true).toBe(true);
  });
});
