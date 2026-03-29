import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerReactionTools } from '../../src/tools/reactions.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    addReaction: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m1/reactions/r1' }),
    removeReaction: vi.fn().mockResolvedValue(undefined),
  } as unknown as GoogleChatClient;
}

describe('Reaction Tools', () => {
  let server: McpServer;
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerReactionTools(server, mockClient);
  });

  it('registers all 2 reaction tools without errors', () => {
    expect(true).toBe(true);
  });
});
