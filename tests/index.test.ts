import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

vi.mock('../src/auth.js', () => ({
  authenticate: vi.fn().mockResolvedValue({
    credentials: { access_token: 'test' },
  }),
}));

vi.mock('../src/google-chat.js', () => ({
  GoogleChatClient: {
    fromAuth: vi.fn().mockReturnValue({}),
  },
}));

describe('createServer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('returns an McpServer instance', async () => {
    const { createServer } = await import('../src/index.js');
    const server = createServer({} as any);
    expect(server).toBeInstanceOf(McpServer);
  });

  it('registers tools so the server has tools available', async () => {
    const { createServer } = await import('../src/index.js');
    const server = createServer({} as any);
    // McpServer exposes registered tools via _registeredTools
    const registeredTools = (server as any)._registeredTools;
    expect(Object.keys(registeredTools).length).toBeGreaterThan(0);
  });

  it('registers all 18 expected tools', async () => {
    const { createServer } = await import('../src/index.js');
    const server = createServer({} as any);
    const registeredTools = (server as any)._registeredTools;
    const toolNames = Object.keys(registeredTools);
    expect(toolNames).toContain('list_spaces');
    expect(toolNames).toContain('get_space');
    expect(toolNames).toContain('create_space');
    expect(toolNames).toContain('update_space');
    expect(toolNames).toContain('delete_space');
    expect(toolNames).toContain('list_messages');
    expect(toolNames).toContain('get_message');
    expect(toolNames).toContain('send_message');
    expect(toolNames).toContain('reply_to_thread');
    expect(toolNames).toContain('update_message');
    expect(toolNames).toContain('delete_message');
    expect(toolNames).toContain('list_members');
    expect(toolNames).toContain('add_member');
    expect(toolNames).toContain('remove_member');
    expect(toolNames).toContain('add_reaction');
    expect(toolNames).toContain('remove_reaction');
    expect(toolNames).toContain('get_attachment');
    expect(toolNames).toContain('upload_attachment');
  });
});
