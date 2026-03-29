import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerMemberTools } from '../../src/tools/members.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    listMembers: vi.fn().mockResolvedValue([{ name: 'spaces/s1/members/m1' }]),
    addMember: vi.fn().mockResolvedValue({ name: 'spaces/s1/members/m2' }),
    removeMember: vi.fn().mockResolvedValue(undefined),
  } as unknown as GoogleChatClient;
}

describe('Member Tools', () => {
  let server: McpServer;
  let mcpClient: Client;
  let mockChatClient: ReturnType<typeof createMockClient>;

  beforeEach(async () => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockChatClient = createMockClient();
    registerMemberTools(server, mockChatClient as unknown as GoogleChatClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    mcpClient = new Client({ name: 'test-client', version: '0.0.1' });
    await mcpClient.connect(clientTransport);
  });

  it('list_members calls listMembers with spaceName and returns result', async () => {
    const result = await mcpClient.callTool({
      name: 'list_members',
      arguments: { spaceName: 'spaces/s1' },
    });
    expect(mockChatClient.listMembers).toHaveBeenCalledWith('spaces/s1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/members/m1');
  });

  it('add_member calls addMember with spaceName and userId', async () => {
    const result = await mcpClient.callTool({
      name: 'add_member',
      arguments: { spaceName: 'spaces/s1', userId: 'user@example.com' },
    });
    expect(mockChatClient.addMember).toHaveBeenCalledWith('spaces/s1', 'user@example.com');
    const text = (result.content as any)[0].text;
    expect(text).toContain('spaces/s1/members/m2');
  });

  it('remove_member calls removeMember and returns success message', async () => {
    const result = await mcpClient.callTool({
      name: 'remove_member',
      arguments: { memberName: 'spaces/s1/members/m1' },
    });
    expect(mockChatClient.removeMember).toHaveBeenCalledWith('spaces/s1/members/m1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('removed successfully');
  });
});
