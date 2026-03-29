import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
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
  let mcpClient: Client;
  let mockChatClient: ReturnType<typeof createMockClient>;

  beforeEach(async () => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockChatClient = createMockClient();
    registerReactionTools(server, mockChatClient as unknown as GoogleChatClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    mcpClient = new Client({ name: 'test-client', version: '0.0.1' });
    await mcpClient.connect(clientTransport);
  });

  it('add_reaction calls addReaction with messageName and emoji', async () => {
    const result = await mcpClient.callTool({
      name: 'add_reaction',
      arguments: { messageName: 'spaces/s1/messages/m1', emoji: '👍' },
    });
    expect(mockChatClient.addReaction).toHaveBeenCalledWith('spaces/s1/messages/m1', '👍');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/messages/m1/reactions/r1');
  });

  it('remove_reaction calls removeReaction and returns success message', async () => {
    const result = await mcpClient.callTool({
      name: 'remove_reaction',
      arguments: { reactionName: 'spaces/s1/messages/m1/reactions/r1' },
    });
    expect(mockChatClient.removeReaction).toHaveBeenCalledWith('spaces/s1/messages/m1/reactions/r1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('removed successfully');
  });
});
