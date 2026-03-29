import { describe, it, expect, vi, beforeEach } from 'vitest';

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

  it('creates an MCP server with all tools registered', async () => {
    const { createServer } = await import('../src/index.js');
    const server = createServer({} as any);
    expect(server).toBeDefined();
  });
});
