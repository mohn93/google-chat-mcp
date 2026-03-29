import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerMemberTools } from '../../src/tools/members.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    listMembers: vi.fn().mockResolvedValue([{
      name: 'spaces/s1/members/m1',
      member: { name: 'users/123', type: 'HUMAN', displayName: 'Alice' },
      role: 'ROLE_MEMBER',
    }]),
    addMember: vi.fn().mockResolvedValue({ name: 'spaces/s1/members/m2' }),
    removeMember: vi.fn().mockResolvedValue(undefined),
    getUserDisplayName: vi.fn().mockResolvedValue('Alice'),
    getUserInfo: vi.fn().mockResolvedValue({ displayName: 'Alice', email: 'alice@example.com' }),
    findDmByMemberName: vi.fn().mockResolvedValue(null),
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

  it('list_members calls listMembers with spaceName and returns concise format', async () => {
    const result = await mcpClient.callTool({
      name: 'list_members',
      arguments: { spaceName: 'spaces/s1' },
    });
    expect(mockChatClient.listMembers).toHaveBeenCalledWith('spaces/s1', undefined);
    const text = (result.content as any)[0].text;
    expect(text).toContain('1 members:');
    expect(text).toContain('Alice');
    expect(text).toContain('users/123');
  });

  it('list_members passes pageSize to listMembers', async () => {
    await mcpClient.callTool({
      name: 'list_members',
      arguments: { spaceName: 'spaces/s1', pageSize: 20 },
    });
    expect(mockChatClient.listMembers).toHaveBeenCalledWith('spaces/s1', 20);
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

  it('find_dm returns matching DM space', async () => {
    (mockChatClient.findDmByMemberName as any).mockResolvedValue({
      space: { name: 'spaces/dm123', spaceType: 'DIRECT_MESSAGE' },
      memberName: 'Sana Rashed',
    });
    const result = await mcpClient.callTool({
      name: 'find_dm',
      arguments: { query: 'sana' },
    });
    expect(mockChatClient.findDmByMemberName).toHaveBeenCalledWith('sana');
    const text = (result.content as any)[0].text;
    expect(text).toContain('Sana Rashed');
    expect(text).toContain('spaces/dm123');
  });

  it('find_dm returns not found message when no match', async () => {
    (mockChatClient.findDmByMemberName as any).mockResolvedValue(null);
    const result = await mcpClient.callTool({
      name: 'find_dm',
      arguments: { query: 'nonexistent' },
    });
    const text = (result.content as any)[0].text;
    expect(text).toContain('No DM found');
    expect(text).toContain('nonexistent');
  });

  it('get_user_info calls getUserInfo and returns JSON result', async () => {
    const result = await mcpClient.callTool({
      name: 'get_user_info',
      arguments: { userId: 'users/123' },
    });
    expect(mockChatClient.getUserInfo).toHaveBeenCalledWith('users/123');
    const text = (result.content as any)[0].text;
    expect(text).toContain('Alice');
    expect(text).toContain('alice@example.com');
  });
});
