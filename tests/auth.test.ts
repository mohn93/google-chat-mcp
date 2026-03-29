import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';

vi.mock('fs');
vi.mock('open', () => ({ default: vi.fn() }));

const MOCK_CREDENTIALS = {
  installed: {
    client_id: 'test-client-id',
    client_secret: 'test-client-secret',
    redirect_uris: ['http://localhost'],
  },
};

const MOCK_TOKEN = {
  access_token: 'test-access-token',
  refresh_token: 'test-refresh-token',
  expiry_date: Date.now() + 3600000, // 1 hour from now
};

const EXPIRED_TOKEN = {
  access_token: 'expired-access-token',
  refresh_token: 'test-refresh-token',
  expiry_date: Date.now() - 3600000, // 1 hour ago
};

describe('authenticate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('throws if credentials file does not exist', async () => {
    const { authenticate } = await import('../src/auth.js');
    vi.mocked(fs.existsSync).mockReturnValue(false);

    await expect(
      authenticate({ credentialsPath: 'missing.json', tokenPath: 'token.json' })
    ).rejects.toThrow('credentials.json not found');
  });

  it('returns client with valid cached token', async () => {
    const { authenticate } = await import('../src/auth.js');
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockImplementation((filePath: any) => {
      if (String(filePath).includes('creds')) return JSON.stringify(MOCK_CREDENTIALS);
      return JSON.stringify(MOCK_TOKEN);
    });

    const client = await authenticate({
      credentialsPath: 'creds.json',
      tokenPath: 'token.json',
    });

    expect(client).toBeDefined();
    expect(client.credentials.access_token).toBe('test-access-token');
  });

  it('does not write token when disableTokenSaving is true', async () => {
    const { authenticate } = await import('../src/auth.js');
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockImplementation((filePath: any) => {
      if (String(filePath).includes('creds')) return JSON.stringify(MOCK_CREDENTIALS);
      return JSON.stringify(MOCK_TOKEN);
    });

    await authenticate({
      credentialsPath: 'creds.json',
      tokenPath: 'token.json',
      disableTokenSaving: true,
    });

    expect(fs.writeFileSync).not.toHaveBeenCalled();
  });
});
