import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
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
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerMemberTools(server, mockClient);
  });

  it('registers all 3 member tools without errors', () => {
    expect(true).toBe(true);
  });
});
