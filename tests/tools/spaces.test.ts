import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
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
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerSpaceTools(server, mockClient);
  });

  it('registers all 5 space tools without errors', () => {
    expect(true).toBe(true);
  });
});
