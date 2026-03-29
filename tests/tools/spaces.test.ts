import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerSpaceTools } from '../../src/tools/spaces.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    listSpaces: vi.fn().mockResolvedValue([{ name: 'spaces/s1', displayName: 'General' }]),
    getSpace: vi.fn().mockResolvedValue({ name: 'spaces/s1', displayName: 'General' }),
    createSpace: vi.fn().mockResolvedValue({ name: 'spaces/s2', displayName: 'New' }),
    updateSpace: vi.fn().mockResolvedValue({ name: 'spaces/s1', displayName: 'Updated' }),
    deleteSpace: vi.fn().mockResolvedValue(undefined),
  } as unknown as GoogleChatClient;
}

describe('Space Tools', () => {
  let server: McpServer;
  let mcpClient: Client;
  let mockChatClient: ReturnType<typeof createMockClient>;

  beforeEach(async () => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockChatClient = createMockClient();
    registerSpaceTools(server, mockChatClient as unknown as GoogleChatClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    mcpClient = new Client({ name: 'test-client', version: '0.0.1' });
    await mcpClient.connect(clientTransport);
  });

  it('list_spaces calls listSpaces and returns concise summary', async () => {
    const result = await mcpClient.callTool({ name: 'list_spaces', arguments: {} });
    expect(mockChatClient.listSpaces).toHaveBeenCalledWith(undefined);
    expect(result.content).toBeDefined();
    const text = (result.content as any)[0].text;
    expect(text).toContain('Found 1 spaces:');
    expect(text).toContain('spaces/s1');
    expect(text).toContain('General');
  });

  it('list_spaces passes pageSize to listSpaces', async () => {
    await mcpClient.callTool({ name: 'list_spaces', arguments: { pageSize: 10 } });
    expect(mockChatClient.listSpaces).toHaveBeenCalledWith(10);
  });

  it('get_space calls getSpace with spaceName', async () => {
    const result = await mcpClient.callTool({ name: 'get_space', arguments: { spaceName: 'spaces/s1' } });
    expect(mockChatClient.getSpace).toHaveBeenCalledWith('spaces/s1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('General');
  });

  it('create_space calls createSpace with all params', async () => {
    await mcpClient.callTool({
      name: 'create_space',
      arguments: { displayName: 'New', spaceType: 'SPACE', description: 'A space' },
    });
    expect(mockChatClient.createSpace).toHaveBeenCalledWith('New', 'SPACE', 'A space');
  });

  it('update_space calls updateSpace with params', async () => {
    await mcpClient.callTool({
      name: 'update_space',
      arguments: { spaceName: 'spaces/s1', displayName: 'Updated' },
    });
    expect(mockChatClient.updateSpace).toHaveBeenCalledWith('spaces/s1', 'Updated', undefined);
  });

  it('delete_space calls deleteSpace and returns success message', async () => {
    const result = await mcpClient.callTool({
      name: 'delete_space',
      arguments: { spaceName: 'spaces/s1' },
    });
    expect(mockChatClient.deleteSpace).toHaveBeenCalledWith('spaces/s1');
    const text = (result.content as any)[0].text;
    expect(text).toContain('deleted successfully');
  });
});
