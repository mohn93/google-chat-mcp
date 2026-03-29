# @mohn93/google-chat-mcp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Node.js MCP server for Google Chat with 18 tools covering spaces, messages, members, reactions, and attachments.

**Architecture:** Flat module structure with domain-based tool files. A `GoogleChatClient` class wraps the `googleapis` SDK. Each tool file exports a `register*Tools(server, client)` function. Auth uses OAuth 2.0 with an automatic local callback server.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk`, `googleapis`, `google-auth-library`, `commander`, `express`, `open`, `vitest`

**Spec:** `docs/superpowers/specs/2026-03-29-google-chat-mcp-design.md`

---

## File Map

| File | Responsibility |
|------|---------------|
| `src/index.ts` | CLI parsing (commander), transport setup (stdio/HTTP), main() |
| `src/auth.ts` | OAuth 2.0 browser flow, token caching, refresh |
| `src/google-chat.ts` | `GoogleChatClient` class — wraps all Google Chat API calls |
| `src/tools/spaces.ts` | Registers 5 space MCP tools |
| `src/tools/messages.ts` | Registers 6 message MCP tools |
| `src/tools/members.ts` | Registers 3 member MCP tools |
| `src/tools/reactions.ts` | Registers 2 reaction MCP tools |
| `src/tools/attachments.ts` | Registers 2 attachment MCP tools |
| `tests/auth.test.ts` | Auth module unit tests |
| `tests/google-chat.test.ts` | GoogleChatClient unit tests (mocked googleapis) |
| `tests/tools/spaces.test.ts` | Space tool handler tests |
| `tests/tools/messages.test.ts` | Message tool handler tests |
| `tests/tools/members.test.ts` | Member tool handler tests |
| `tests/tools/reactions.test.ts` | Reaction tool handler tests |
| `tests/tools/attachments.test.ts` | Attachment tool handler tests |

**Dependency graph (tasks):**

```
Task 1 (scaffold) ─┬─> Task 2 (auth) ──> Task 3 (client) ─┬─> Task 4 (spaces tools)
                    │                                       ├─> Task 5 (messages tools)
                    │                                       ├─> Task 6 (members tools)
                    │                                       ├─> Task 7 (reactions tools)
                    │                                       └─> Task 8 (attachments tools)
                    │                                                    │
                    └────────────────────────────────────────────────────>┴─> Task 9 (CLI/transport)
                                                                              │
                                                                              └─> Task 10 (README)
```

Tasks 4–8 can run in parallel.

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `vitest.config.ts`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "@mohn93/google-chat-mcp",
  "version": "0.1.0",
  "description": "MCP server for Google Chat — spaces, messages, members, reactions, attachments",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "google-chat-mcp": "dist/index.js"
  },
  "files": [
    "dist"
  ],
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "test": "vitest run",
    "test:watch": "vitest",
    "start": "node dist/index.js",
    "prepublishOnly": "npm run build"
  },
  "engines": {
    "node": ">=18"
  },
  "author": "mohn93",
  "license": "MIT",
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "commander": "^12.0.0",
    "express": "^4.21.0",
    "google-auth-library": "^9.0.0",
    "googleapis": "^144.0.0",
    "open": "^10.0.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/express": "^5.0.0",
    "@types/node": "^22.0.0",
    "typescript": "^5.6.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 3: Create `.gitignore`**

```
node_modules/
dist/
token.json
credentials.json
*.tsbuildinfo
```

- [ ] **Step 4: Create `vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
  },
});
```

- [ ] **Step 5: Install dependencies**

Run: `npm install`
Expected: `node_modules/` created, `package-lock.json` generated, zero errors.

- [ ] **Step 6: Verify TypeScript compiles (empty project)**

Create a placeholder `src/index.ts`:
```typescript
#!/usr/bin/env node
console.log('hello');
```

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json .gitignore vitest.config.ts src/index.ts
git commit -m "chore: scaffold project with dependencies and build config"
```

---

### Task 2: Auth Module

**Files:**
- Create: `src/auth.ts`
- Create: `tests/auth.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/auth.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/auth.test.ts`
Expected: FAIL — `src/auth.ts` does not export `authenticate`.

- [ ] **Step 3: Implement auth module**

```typescript
// src/auth.ts
import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import http from 'http';
import { URL } from 'url';
import open from 'open';

const SCOPES = [
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export interface AuthOptions {
  credentialsPath: string;
  tokenPath: string;
  disableTokenSaving?: boolean;
}

export async function authenticate(options: AuthOptions): Promise<OAuth2Client> {
  const { credentialsPath, tokenPath, disableTokenSaving } = options;

  if (!fs.existsSync(credentialsPath)) {
    throw new Error(
      `credentials.json not found at ${credentialsPath}. ` +
        `Download it from Google Cloud Console: ` +
        `https://console.cloud.google.com/apis/credentials`
    );
  }

  const content = fs.readFileSync(credentialsPath, 'utf-8');
  const credentials = JSON.parse(content);
  const { client_id, client_secret } = credentials.installed || credentials.web;
  const oauth2Client = new OAuth2Client(client_id, client_secret, 'http://localhost');

  // Try loading cached token
  if (fs.existsSync(tokenPath)) {
    const token = JSON.parse(fs.readFileSync(tokenPath, 'utf-8'));
    oauth2Client.setCredentials(token);

    if (token.expiry_date && token.expiry_date > Date.now()) {
      return oauth2Client;
    }

    // Try refresh
    if (token.refresh_token) {
      try {
        const { credentials: refreshed } = await oauth2Client.refreshAccessToken();
        oauth2Client.setCredentials(refreshed);
        if (!disableTokenSaving) {
          fs.writeFileSync(tokenPath, JSON.stringify(refreshed));
        }
        return oauth2Client;
      } catch {
        // Fall through to browser flow
      }
    }
  }

  return startBrowserFlow(client_id, client_secret, tokenPath, disableTokenSaving);
}

async function startBrowserFlow(
  clientId: string,
  clientSecret: string,
  tokenPath: string,
  disableTokenSaving?: boolean
): Promise<OAuth2Client> {
  return new Promise((resolve, reject) => {
    const server = http.createServer();

    server.listen(0, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to start local auth server'));
        return;
      }

      const port = address.port;
      const redirectUri = `http://localhost:${port}/callback`;
      const oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);

      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: SCOPES,
        prompt: 'consent',
      });

      server.on('request', async (req, res) => {
        try {
          const url = new URL(req.url!, `http://localhost:${port}`);
          if (url.pathname !== '/callback') {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const code = url.searchParams.get('code');
          if (!code) {
            res.writeHead(400);
            res.end('Missing authorization code');
            return;
          }

          const { tokens } = await oauth2Client.getToken(code);
          oauth2Client.setCredentials(tokens);

          if (!disableTokenSaving) {
            fs.writeFileSync(tokenPath, JSON.stringify(tokens));
          }

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(
            '<html><body><h1>Authentication successful!</h1>' +
              '<p>You can close this tab.</p></body></html>'
          );

          server.close();
          resolve(oauth2Client);
        } catch (err) {
          res.writeHead(500);
          res.end('Authentication failed');
          server.close();
          reject(err);
        }
      });

      console.error('Opening browser for Google authentication...');
      open(authUrl).catch(() => {
        console.error(`Could not open browser. Visit this URL manually:\n${authUrl}`);
      });
    });
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/auth.test.ts`
Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/auth.ts tests/auth.test.ts
git commit -m "feat: add OAuth 2.0 auth module with automatic browser flow"
```

---

### Task 3: Google Chat Client

**Files:**
- Create: `src/google-chat.ts`
- Create: `tests/google-chat.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/google-chat.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GoogleChatClient } from '../src/google-chat.js';

// Build a mock chat API object
function createMockChatApi() {
  return {
    spaces: {
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      messages: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn(),
        reactions: {
          create: vi.fn(),
          delete: vi.fn(),
        },
        attachments: {
          get: vi.fn(),
        },
      },
      members: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
    },
    media: {
      upload: vi.fn(),
    },
  };
}

describe('GoogleChatClient', () => {
  let mockApi: ReturnType<typeof createMockChatApi>;
  let client: GoogleChatClient;

  beforeEach(() => {
    mockApi = createMockChatApi();
    client = GoogleChatClient.fromChatApi(mockApi as any);
  });

  // --- Spaces ---

  describe('listSpaces', () => {
    it('returns all spaces with pagination', async () => {
      mockApi.spaces.list
        .mockResolvedValueOnce({
          data: {
            spaces: [{ name: 'spaces/s1' }],
            nextPageToken: 'token1',
          },
        })
        .mockResolvedValueOnce({
          data: {
            spaces: [{ name: 'spaces/s2' }],
          },
        });

      const result = await client.listSpaces();
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('spaces/s1');
      expect(result[1].name).toBe('spaces/s2');
      expect(mockApi.spaces.list).toHaveBeenCalledTimes(2);
    });
  });

  describe('getSpace', () => {
    it('returns space by name', async () => {
      mockApi.spaces.get.mockResolvedValue({
        data: { name: 'spaces/s1', displayName: 'General' },
      });

      const result = await client.getSpace('spaces/s1');
      expect(result.displayName).toBe('General');
      expect(mockApi.spaces.get).toHaveBeenCalledWith({ name: 'spaces/s1' });
    });
  });

  describe('createSpace', () => {
    it('creates a space with display name and type', async () => {
      mockApi.spaces.create.mockResolvedValue({
        data: { name: 'spaces/s1', displayName: 'New Space' },
      });

      const result = await client.createSpace('New Space', 'SPACE');
      expect(result.displayName).toBe('New Space');
      expect(mockApi.spaces.create).toHaveBeenCalledWith({
        requestBody: {
          displayName: 'New Space',
          spaceType: 'SPACE',
        },
      });
    });

    it('creates a space with optional description', async () => {
      mockApi.spaces.create.mockResolvedValue({
        data: { name: 'spaces/s1' },
      });

      await client.createSpace('S', 'SPACE', 'A description');
      expect(mockApi.spaces.create).toHaveBeenCalledWith({
        requestBody: {
          displayName: 'S',
          spaceType: 'SPACE',
          spaceDetails: { description: 'A description' },
        },
      });
    });
  });

  describe('updateSpace', () => {
    it('updates display name', async () => {
      mockApi.spaces.patch.mockResolvedValue({
        data: { name: 'spaces/s1', displayName: 'Updated' },
      });

      await client.updateSpace('spaces/s1', 'Updated');
      expect(mockApi.spaces.patch).toHaveBeenCalledWith({
        name: 'spaces/s1',
        updateMask: 'displayName',
        requestBody: { displayName: 'Updated' },
      });
    });

    it('updates both display name and description', async () => {
      mockApi.spaces.patch.mockResolvedValue({ data: {} });

      await client.updateSpace('spaces/s1', 'Updated', 'New desc');
      expect(mockApi.spaces.patch).toHaveBeenCalledWith({
        name: 'spaces/s1',
        updateMask: 'displayName,spaceDetails.description',
        requestBody: {
          displayName: 'Updated',
          spaceDetails: { description: 'New desc' },
        },
      });
    });
  });

  describe('deleteSpace', () => {
    it('deletes a space', async () => {
      mockApi.spaces.delete.mockResolvedValue({});

      await client.deleteSpace('spaces/s1');
      expect(mockApi.spaces.delete).toHaveBeenCalledWith({ name: 'spaces/s1' });
    });
  });

  // --- Messages ---

  describe('listMessages', () => {
    it('returns messages without filter', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1', text: 'hello' }] },
      });

      const result = await client.listMessages('spaces/s1');
      expect(result).toHaveLength(1);
      expect(result[0].text).toBe('hello');
    });

    it('applies date filters', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1' }] },
      });

      await client.listMessages('spaces/s1', '2026-01-01', '2026-01-31');
      const call = mockApi.spaces.messages.list.mock.calls[0][0];
      expect(call.filter).toContain('createTime > "2026-01-01T00:00:00.000Z"');
      expect(call.filter).toContain('createTime < "2026-01-31T23:59:59.000Z"');
    });
  });

  describe('getMessage', () => {
    it('returns a message by name', async () => {
      mockApi.spaces.messages.get.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m1', text: 'hi' },
      });

      const result = await client.getMessage('spaces/s1/messages/m1');
      expect(result.text).toBe('hi');
    });
  });

  describe('sendMessage', () => {
    it('sends a text message', async () => {
      mockApi.spaces.messages.create.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m1', text: 'hello world' },
      });

      const result = await client.sendMessage('spaces/s1', 'hello world');
      expect(result.text).toBe('hello world');
      expect(mockApi.spaces.messages.create).toHaveBeenCalledWith({
        parent: 'spaces/s1',
        requestBody: { text: 'hello world' },
      });
    });
  });

  describe('replyToThread', () => {
    it('sends a reply to an existing thread', async () => {
      mockApi.spaces.messages.create.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m2', text: 'reply' },
      });

      const result = await client.replyToThread(
        'spaces/s1',
        'spaces/s1/threads/t1',
        'reply'
      );
      expect(result.text).toBe('reply');
      expect(mockApi.spaces.messages.create).toHaveBeenCalledWith({
        parent: 'spaces/s1',
        requestBody: {
          text: 'reply',
          thread: { name: 'spaces/s1/threads/t1' },
        },
        messageReplyOption: 'REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD',
      });
    });
  });

  describe('updateMessage', () => {
    it('updates message text', async () => {
      mockApi.spaces.messages.patch.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m1', text: 'updated' },
      });

      const result = await client.updateMessage('spaces/s1/messages/m1', 'updated');
      expect(result.text).toBe('updated');
      expect(mockApi.spaces.messages.patch).toHaveBeenCalledWith({
        name: 'spaces/s1/messages/m1',
        updateMask: 'text',
        requestBody: { text: 'updated' },
      });
    });
  });

  describe('deleteMessage', () => {
    it('deletes a message', async () => {
      mockApi.spaces.messages.delete.mockResolvedValue({});

      await client.deleteMessage('spaces/s1/messages/m1');
      expect(mockApi.spaces.messages.delete).toHaveBeenCalledWith({
        name: 'spaces/s1/messages/m1',
      });
    });
  });

  // --- Members ---

  describe('listMembers', () => {
    it('returns all members with pagination', async () => {
      mockApi.spaces.members.list
        .mockResolvedValueOnce({
          data: {
            memberships: [{ name: 'spaces/s1/members/m1' }],
            nextPageToken: 'tok',
          },
        })
        .mockResolvedValueOnce({
          data: { memberships: [{ name: 'spaces/s1/members/m2' }] },
        });

      const result = await client.listMembers('spaces/s1');
      expect(result).toHaveLength(2);
    });
  });

  describe('addMember', () => {
    it('adds a user to a space', async () => {
      mockApi.spaces.members.create.mockResolvedValue({
        data: { name: 'spaces/s1/members/m1' },
      });

      await client.addMember('spaces/s1', '12345');
      expect(mockApi.spaces.members.create).toHaveBeenCalledWith({
        parent: 'spaces/s1',
        requestBody: {
          member: { name: 'users/12345', type: 'HUMAN' },
        },
      });
    });
  });

  describe('removeMember', () => {
    it('removes a member', async () => {
      mockApi.spaces.members.delete.mockResolvedValue({});

      await client.removeMember('spaces/s1/members/m1');
      expect(mockApi.spaces.members.delete).toHaveBeenCalledWith({
        name: 'spaces/s1/members/m1',
      });
    });
  });

  // --- Reactions ---

  describe('addReaction', () => {
    it('adds a unicode emoji reaction', async () => {
      mockApi.spaces.messages.reactions.create.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m1/reactions/r1' },
      });

      await client.addReaction('spaces/s1/messages/m1', '\u{1F44D}');
      expect(mockApi.spaces.messages.reactions.create).toHaveBeenCalledWith({
        parent: 'spaces/s1/messages/m1',
        requestBody: { emoji: { unicode: '\u{1F44D}' } },
      });
    });
  });

  describe('removeReaction', () => {
    it('removes a reaction', async () => {
      mockApi.spaces.messages.reactions.delete.mockResolvedValue({});

      await client.removeReaction('spaces/s1/messages/m1/reactions/r1');
      expect(mockApi.spaces.messages.reactions.delete).toHaveBeenCalledWith({
        name: 'spaces/s1/messages/m1/reactions/r1',
      });
    });
  });

  // --- Attachments ---

  describe('getAttachment', () => {
    it('returns attachment metadata', async () => {
      mockApi.spaces.messages.attachments.get.mockResolvedValue({
        data: {
          name: 'spaces/s1/messages/m1/attachments/a1',
          contentType: 'image/png',
          downloadUri: 'https://example.com/file.png',
        },
      });

      const result = await client.getAttachment(
        'spaces/s1/messages/m1/attachments/a1'
      );
      expect(result.contentType).toBe('image/png');
    });
  });

  describe('uploadAttachment', () => {
    it('uploads a file to a space', async () => {
      mockApi.media.upload.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m1' },
      });

      await client.uploadAttachment('spaces/s1', '/tmp/test.png');
      const call = mockApi.media.upload.mock.calls[0][0];
      expect(call.parent).toBe('spaces/s1');
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/google-chat.test.ts`
Expected: FAIL — `src/google-chat.ts` does not exist.

- [ ] **Step 3: Implement GoogleChatClient**

```typescript
// src/google-chat.ts
import { google, chat_v1 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import path from 'path';

export class GoogleChatClient {
  private chat: chat_v1.Chat;

  private constructor(chat: chat_v1.Chat) {
    this.chat = chat;
  }

  static fromAuth(auth: OAuth2Client): GoogleChatClient {
    const chat = google.chat({ version: 'v1', auth });
    return new GoogleChatClient(chat);
  }

  /** For testing — inject a mock chat API object */
  static fromChatApi(chat: chat_v1.Chat): GoogleChatClient {
    return new GoogleChatClient(chat);
  }

  // ─── Spaces ─────────────────────────────────────────────

  async listSpaces(): Promise<chat_v1.Schema$Space[]> {
    const spaces: chat_v1.Schema$Space[] = [];
    let pageToken: string | undefined;
    do {
      const res = await this.chat.spaces.list({
        pageSize: 100,
        pageToken,
      });
      if (res.data.spaces) spaces.push(...res.data.spaces);
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken);
    return spaces;
  }

  async getSpace(name: string): Promise<chat_v1.Schema$Space> {
    const res = await this.chat.spaces.get({ name });
    return res.data;
  }

  async createSpace(
    displayName: string,
    spaceType: string,
    description?: string
  ): Promise<chat_v1.Schema$Space> {
    const requestBody: chat_v1.Schema$Space = { displayName, spaceType };
    if (description) {
      requestBody.spaceDetails = { description };
    }
    const res = await this.chat.spaces.create({ requestBody });
    return res.data;
  }

  async updateSpace(
    name: string,
    displayName?: string,
    description?: string
  ): Promise<chat_v1.Schema$Space> {
    const updateMask: string[] = [];
    const requestBody: chat_v1.Schema$Space = {};
    if (displayName !== undefined) {
      updateMask.push('displayName');
      requestBody.displayName = displayName;
    }
    if (description !== undefined) {
      updateMask.push('spaceDetails.description');
      requestBody.spaceDetails = { description };
    }
    const res = await this.chat.spaces.patch({
      name,
      updateMask: updateMask.join(','),
      requestBody,
    });
    return res.data;
  }

  async deleteSpace(name: string): Promise<void> {
    await this.chat.spaces.delete({ name });
  }

  // ─── Messages ───────────────────────────────────────────

  async listMessages(
    spaceName: string,
    startDate?: string,
    endDate?: string,
    pageSize: number = 100
  ): Promise<chat_v1.Schema$Message[]> {
    const messages: chat_v1.Schema$Message[] = [];
    let pageToken: string | undefined;
    let filter: string | undefined;

    if (startDate) {
      const start = new Date(startDate + 'T00:00:00Z');
      filter = `createTime > "${start.toISOString()}"`;
      if (endDate) {
        const end = new Date(endDate + 'T23:59:59Z');
        filter += ` AND createTime < "${end.toISOString()}"`;
      }
    }

    do {
      const res = await this.chat.spaces.messages.list({
        parent: spaceName,
        pageSize: Math.min(pageSize - messages.length, 100),
        pageToken,
        filter,
      });
      if (res.data.messages) messages.push(...res.data.messages);
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken && messages.length < pageSize);

    return messages;
  }

  async getMessage(name: string): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.get({ name });
    return res.data;
  }

  async sendMessage(
    spaceName: string,
    text: string
  ): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody: { text },
    });
    return res.data;
  }

  async replyToThread(
    spaceName: string,
    threadName: string,
    text: string
  ): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody: {
        text,
        thread: { name: threadName },
      },
      messageReplyOption: 'REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD',
    });
    return res.data;
  }

  async updateMessage(
    name: string,
    text: string
  ): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.patch({
      name,
      updateMask: 'text',
      requestBody: { text },
    });
    return res.data;
  }

  async deleteMessage(name: string): Promise<void> {
    await this.chat.spaces.messages.delete({ name });
  }

  // ─── Members ────────────────────────────────────────────

  async listMembers(
    spaceName: string
  ): Promise<chat_v1.Schema$Membership[]> {
    const members: chat_v1.Schema$Membership[] = [];
    let pageToken: string | undefined;
    do {
      const res = await this.chat.spaces.members.list({
        parent: spaceName,
        pageSize: 100,
        pageToken,
      });
      if (res.data.memberships) members.push(...res.data.memberships);
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken);
    return members;
  }

  async addMember(
    spaceName: string,
    userId: string
  ): Promise<chat_v1.Schema$Membership> {
    const res = await this.chat.spaces.members.create({
      parent: spaceName,
      requestBody: {
        member: { name: `users/${userId}`, type: 'HUMAN' },
      },
    });
    return res.data;
  }

  async removeMember(name: string): Promise<void> {
    await this.chat.spaces.members.delete({ name });
  }

  // ─── Reactions ──────────────────────────────────────────

  async addReaction(
    messageName: string,
    emoji: string
  ): Promise<chat_v1.Schema$Reaction> {
    const res = await this.chat.spaces.messages.reactions.create({
      parent: messageName,
      requestBody: { emoji: { unicode: emoji } },
    });
    return res.data;
  }

  async removeReaction(name: string): Promise<void> {
    await this.chat.spaces.messages.reactions.delete({ name });
  }

  // ─── Attachments ────────────────────────────────────────

  async getAttachment(
    name: string
  ): Promise<chat_v1.Schema$Attachment> {
    const res = await this.chat.spaces.messages.attachments.get({ name });
    return res.data;
  }

  async uploadAttachment(
    spaceName: string,
    filePath: string
  ): Promise<chat_v1.Schema$UploadAttachmentResponse> {
    const res = await this.chat.media.upload({
      parent: spaceName,
      requestBody: {
        filename: path.basename(filePath),
      },
      media: {
        body: fs.createReadStream(filePath),
      },
    });
    return res.data;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/google-chat.test.ts`
Expected: All 16 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/google-chat.ts tests/google-chat.test.ts
git commit -m "feat: add GoogleChatClient with all API methods"
```

---

### Task 4: Space Tools

**Files:**
- Create: `src/tools/spaces.ts`
- Create: `tests/tools/spaces.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/tools/spaces.test.ts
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
    // If registerSpaceTools didn't throw, all tools were registered
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/spaces.test.ts`
Expected: FAIL — `src/tools/spaces.ts` does not exist.

- [ ] **Step 3: Implement space tools**

```typescript
// src/tools/spaces.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerSpaceTools(
  server: McpServer,
  client: GoogleChatClient
): void {
  server.tool(
    'list_spaces',
    'List all accessible Google Chat spaces',
    {},
    async () => {
      const spaces = await client.listSpaces();
      return {
        content: [{ type: 'text', text: JSON.stringify(spaces, null, 2) }],
      };
    }
  );

  server.tool(
    'get_space',
    'Get details of a specific Google Chat space',
    { spaceName: z.string().describe('The resource name of the space (e.g. spaces/AAAA)') },
    async ({ spaceName }) => {
      const space = await client.getSpace(spaceName);
      return {
        content: [{ type: 'text', text: JSON.stringify(space, null, 2) }],
      };
    }
  );

  server.tool(
    'create_space',
    'Create a new Google Chat space',
    {
      displayName: z.string().describe('Display name for the space'),
      spaceType: z.string().describe('Type of space: SPACE or GROUP_CHAT'),
      description: z.string().optional().describe('Optional description for the space'),
    },
    async ({ displayName, spaceType, description }) => {
      const space = await client.createSpace(displayName, spaceType, description);
      return {
        content: [{ type: 'text', text: JSON.stringify(space, null, 2) }],
      };
    }
  );

  server.tool(
    'update_space',
    'Update a Google Chat space',
    {
      spaceName: z.string().describe('The resource name of the space'),
      displayName: z.string().optional().describe('New display name'),
      description: z.string().optional().describe('New description'),
    },
    async ({ spaceName, displayName, description }) => {
      const space = await client.updateSpace(spaceName, displayName, description);
      return {
        content: [{ type: 'text', text: JSON.stringify(space, null, 2) }],
      };
    }
  );

  server.tool(
    'delete_space',
    'Delete a Google Chat space',
    { spaceName: z.string().describe('The resource name of the space to delete') },
    async ({ spaceName }) => {
      await client.deleteSpace(spaceName);
      return {
        content: [{ type: 'text', text: `Space ${spaceName} deleted successfully.` }],
      };
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/spaces.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/spaces.ts tests/tools/spaces.test.ts
git commit -m "feat: add space MCP tools (list, get, create, update, delete)"
```

---

### Task 5: Message Tools

**Files:**
- Create: `src/tools/messages.ts`
- Create: `tests/tools/messages.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/tools/messages.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerMessageTools } from '../../src/tools/messages.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    listMessages: vi.fn().mockResolvedValue([{ name: 'spaces/s1/messages/m1', text: 'hi' }]),
    getMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m1', text: 'hi' }),
    sendMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m2', text: 'hello' }),
    replyToThread: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m3', text: 'reply' }),
    updateMessage: vi.fn().mockResolvedValue({ name: 'spaces/s1/messages/m1', text: 'updated' }),
    deleteMessage: vi.fn().mockResolvedValue(undefined),
  } as unknown as GoogleChatClient;
}

describe('Message Tools', () => {
  let server: McpServer;
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerMessageTools(server, mockClient);
  });

  it('registers all 6 message tools without errors', () => {
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/messages.test.ts`
Expected: FAIL — `src/tools/messages.ts` does not exist.

- [ ] **Step 3: Implement message tools**

```typescript
// src/tools/messages.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerMessageTools(
  server: McpServer,
  client: GoogleChatClient
): void {
  server.tool(
    'list_messages',
    'List messages in a Google Chat space with optional date filtering',
    {
      spaceName: z.string().describe('The resource name of the space (e.g. spaces/AAAA)'),
      startDate: z.string().optional().describe('Filter start date (YYYY-MM-DD)'),
      endDate: z.string().optional().describe('Filter end date (YYYY-MM-DD)'),
      pageSize: z.number().optional().describe('Max messages to return (default 100)'),
    },
    async ({ spaceName, startDate, endDate, pageSize }) => {
      const messages = await client.listMessages(spaceName, startDate, endDate, pageSize);
      return {
        content: [{ type: 'text', text: JSON.stringify(messages, null, 2) }],
      };
    }
  );

  server.tool(
    'get_message',
    'Get a specific message from Google Chat',
    { messageName: z.string().describe('The resource name of the message') },
    async ({ messageName }) => {
      const message = await client.getMessage(messageName);
      return {
        content: [{ type: 'text', text: JSON.stringify(message, null, 2) }],
      };
    }
  );

  server.tool(
    'send_message',
    'Send a message to a Google Chat space',
    {
      spaceName: z.string().describe('The resource name of the space'),
      text: z.string().describe('The message text to send'),
    },
    async ({ spaceName, text }) => {
      const message = await client.sendMessage(spaceName, text);
      return {
        content: [{ type: 'text', text: JSON.stringify(message, null, 2) }],
      };
    }
  );

  server.tool(
    'reply_to_thread',
    'Reply to an existing thread in a Google Chat space',
    {
      spaceName: z.string().describe('The resource name of the space'),
      threadName: z.string().describe('The resource name of the thread (e.g. spaces/AAAA/threads/BBBB)'),
      text: z.string().describe('The reply text'),
    },
    async ({ spaceName, threadName, text }) => {
      const message = await client.replyToThread(spaceName, threadName, text);
      return {
        content: [{ type: 'text', text: JSON.stringify(message, null, 2) }],
      };
    }
  );

  server.tool(
    'update_message',
    'Update the text of an existing message',
    {
      messageName: z.string().describe('The resource name of the message to update'),
      text: z.string().describe('The new message text'),
    },
    async ({ messageName, text }) => {
      const message = await client.updateMessage(messageName, text);
      return {
        content: [{ type: 'text', text: JSON.stringify(message, null, 2) }],
      };
    }
  );

  server.tool(
    'delete_message',
    'Delete a message from Google Chat',
    { messageName: z.string().describe('The resource name of the message to delete') },
    async ({ messageName }) => {
      await client.deleteMessage(messageName);
      return {
        content: [{ type: 'text', text: `Message ${messageName} deleted successfully.` }],
      };
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/messages.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/messages.ts tests/tools/messages.test.ts
git commit -m "feat: add message MCP tools (list, get, send, reply, update, delete)"
```

---

### Task 6: Member Tools

**Files:**
- Create: `src/tools/members.ts`
- Create: `tests/tools/members.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/tools/members.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/members.test.ts`
Expected: FAIL — `src/tools/members.ts` does not exist.

- [ ] **Step 3: Implement member tools**

```typescript
// src/tools/members.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerMemberTools(
  server: McpServer,
  client: GoogleChatClient
): void {
  server.tool(
    'list_members',
    'List all members of a Google Chat space',
    { spaceName: z.string().describe('The resource name of the space') },
    async ({ spaceName }) => {
      const members = await client.listMembers(spaceName);
      return {
        content: [{ type: 'text', text: JSON.stringify(members, null, 2) }],
      };
    }
  );

  server.tool(
    'add_member',
    'Add a user to a Google Chat space',
    {
      spaceName: z.string().describe('The resource name of the space'),
      userId: z.string().describe('The user ID to add (e.g. user email or numeric ID)'),
    },
    async ({ spaceName, userId }) => {
      const member = await client.addMember(spaceName, userId);
      return {
        content: [{ type: 'text', text: JSON.stringify(member, null, 2) }],
      };
    }
  );

  server.tool(
    'remove_member',
    'Remove a member from a Google Chat space',
    { memberName: z.string().describe('The resource name of the membership to remove') },
    async ({ memberName }) => {
      await client.removeMember(memberName);
      return {
        content: [{ type: 'text', text: `Member ${memberName} removed successfully.` }],
      };
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/members.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/members.ts tests/tools/members.test.ts
git commit -m "feat: add member MCP tools (list, add, remove)"
```

---

### Task 7: Reaction Tools

**Files:**
- Create: `src/tools/reactions.ts`
- Create: `tests/tools/reactions.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/tools/reactions.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/reactions.test.ts`
Expected: FAIL — `src/tools/reactions.ts` does not exist.

- [ ] **Step 3: Implement reaction tools**

```typescript
// src/tools/reactions.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerReactionTools(
  server: McpServer,
  client: GoogleChatClient
): void {
  server.tool(
    'add_reaction',
    'Add an emoji reaction to a message',
    {
      messageName: z.string().describe('The resource name of the message to react to'),
      emoji: z.string().describe('The emoji to react with (unicode, e.g. \ud83d\udc4d)'),
    },
    async ({ messageName, emoji }) => {
      const reaction = await client.addReaction(messageName, emoji);
      return {
        content: [{ type: 'text', text: JSON.stringify(reaction, null, 2) }],
      };
    }
  );

  server.tool(
    'remove_reaction',
    'Remove an emoji reaction from a message',
    { reactionName: z.string().describe('The resource name of the reaction to remove') },
    async ({ reactionName }) => {
      await client.removeReaction(reactionName);
      return {
        content: [{ type: 'text', text: `Reaction ${reactionName} removed successfully.` }],
      };
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/reactions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/reactions.ts tests/tools/reactions.test.ts
git commit -m "feat: add reaction MCP tools (add, remove)"
```

---

### Task 8: Attachment Tools

**Files:**
- Create: `src/tools/attachments.ts`
- Create: `tests/tools/attachments.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/tools/attachments.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAttachmentTools } from '../../src/tools/attachments.js';
import { GoogleChatClient } from '../../src/google-chat.js';

function createMockClient() {
  return {
    getAttachment: vi.fn().mockResolvedValue({
      name: 'spaces/s1/messages/m1/attachments/a1',
      contentType: 'image/png',
      downloadUri: 'https://example.com/file.png',
    }),
    uploadAttachment: vi.fn().mockResolvedValue({
      attachmentDataRef: { resourceName: 'media/upload123' },
    }),
  } as unknown as GoogleChatClient;
}

describe('Attachment Tools', () => {
  let server: McpServer;
  let mockClient: GoogleChatClient;

  beforeEach(() => {
    server = new McpServer({ name: 'test', version: '0.0.1' });
    mockClient = createMockClient();
    registerAttachmentTools(server, mockClient);
  });

  it('registers all 2 attachment tools without errors', () => {
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/attachments.test.ts`
Expected: FAIL — `src/tools/attachments.ts` does not exist.

- [ ] **Step 3: Implement attachment tools**

```typescript
// src/tools/attachments.ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GoogleChatClient } from '../google-chat.js';

export function registerAttachmentTools(
  server: McpServer,
  client: GoogleChatClient
): void {
  server.tool(
    'get_attachment',
    'Get metadata and download URI for a message attachment',
    {
      attachmentName: z
        .string()
        .describe('The resource name of the attachment (e.g. spaces/AAAA/messages/BBBB/attachments/CCCC)'),
    },
    async ({ attachmentName }) => {
      const attachment = await client.getAttachment(attachmentName);
      return {
        content: [{ type: 'text', text: JSON.stringify(attachment, null, 2) }],
      };
    }
  );

  server.tool(
    'upload_attachment',
    'Upload a file attachment to a Google Chat space',
    {
      spaceName: z.string().describe('The resource name of the space'),
      filePath: z.string().describe('Absolute path to the file to upload'),
    },
    async ({ spaceName, filePath }) => {
      const result = await client.uploadAttachment(spaceName, filePath);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/attachments.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/attachments.ts tests/tools/attachments.test.ts
git commit -m "feat: add attachment MCP tools (get, upload)"
```

---

### Task 9: CLI Entry Point & Transport

**Files:**
- Modify: `src/index.ts` (replace placeholder)
- Create: `tests/index.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// tests/index.test.ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/index.test.ts`
Expected: FAIL — `createServer` is not exported from `src/index.ts`.

- [ ] **Step 3: Implement CLI entry point**

```typescript
// src/index.ts
#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { Command } from 'commander';
import express from 'express';
import { authenticate } from './auth.js';
import { GoogleChatClient } from './google-chat.js';
import { registerSpaceTools } from './tools/spaces.js';
import { registerMessageTools } from './tools/messages.js';
import { registerMemberTools } from './tools/members.js';
import { registerReactionTools } from './tools/reactions.js';
import { registerAttachmentTools } from './tools/attachments.js';

export function createServer(client: GoogleChatClient): McpServer {
  const server = new McpServer({
    name: '@mohn93/google-chat-mcp',
    version: '0.1.0',
  });

  registerSpaceTools(server, client);
  registerMessageTools(server, client);
  registerMemberTools(server, client);
  registerReactionTools(server, client);
  registerAttachmentTools(server, client);

  return server;
}

async function main() {
  const program = new Command()
    .name('google-chat-mcp')
    .description('MCP server for Google Chat')
    .option('--transport <type>', 'Transport: stdio or http', 'stdio')
    .option('--port <number>', 'Port for HTTP transport', '3000')
    .option('--credentials-path <path>', 'Path to OAuth credentials file', './credentials.json')
    .option('--token-path <path>', 'Path to token file', './token.json')
    .option('--disable-token-saving', 'Do not persist tokens to disk', false)
    .parse();

  const opts = program.opts();

  const auth = await authenticate({
    credentialsPath: opts.credentialsPath,
    tokenPath: opts.tokenPath,
    disableTokenSaving: opts.disableTokenSaving,
  });

  const client = GoogleChatClient.fromAuth(auth);
  const server = createServer(client);

  if (opts.transport === 'http') {
    const app = express();
    const port = parseInt(opts.port, 10);
    let sseTransport: SSEServerTransport;

    app.get('/sse', async (_req, res) => {
      sseTransport = new SSEServerTransport('/message', res);
      await server.connect(sseTransport);
    });

    app.post('/message', async (req, res) => {
      if (sseTransport) {
        await sseTransport.handlePostMessage(req, res);
      } else {
        res.status(503).json({ error: 'No active SSE connection' });
      }
    });

    app.listen(port, () => {
      console.error(`Google Chat MCP server listening on http://localhost:${port}`);
      console.error(`SSE endpoint: http://localhost:${port}/sse`);
    });
  } else {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('Google Chat MCP server running on stdio');
  }
}

// Only run main() when executed directly (not imported in tests)
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('/index.js') || process.argv[1].endsWith('/index.ts'));

if (isDirectRun) {
  main().catch((err) => {
    console.error('Fatal error:', err.message);
    process.exit(1);
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/index.test.ts`
Expected: PASS.

- [ ] **Step 5: Build and verify**

Run: `npx tsc`
Expected: Compiles with no errors. `dist/` directory created with all `.js` files.

- [ ] **Step 6: Commit**

```bash
git add src/index.ts tests/index.test.ts
git commit -m "feat: add CLI entry point with stdio and HTTP/SSE transports"
```

---

### Task 10: README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write README**

```markdown
# @mohn93/google-chat-mcp

MCP server for Google Chat — manage spaces, messages, members, reactions, and attachments through the Model Context Protocol.

## Features

- **18 MCP tools** covering the full Google Chat API
- **Spaces** — list, get, create, update, delete
- **Messages** — list, get, send, reply to threads, update, delete
- **Members** — list, add, remove
- **Reactions** — add, remove
- **Attachments** — get metadata, upload files
- **Two transports** — stdio (Claude Desktop, Cursor) and HTTP/SSE (web clients)
- **Automatic OAuth** — browser-based flow, token caching + auto-refresh

## Setup

### 1. Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable the **Google Chat API**
4. Go to **APIs & Services > Credentials**
5. Click **Create Credentials > OAuth client ID**
6. Select **Desktop app**, give it a name
7. Download the JSON and save it as `credentials.json`

### 2. Install & Run

```bash
# stdio transport (for Claude Desktop, Cursor, etc.)
npx @mohn93/google-chat-mcp --credentials-path ./credentials.json

# HTTP/SSE transport
npx @mohn93/google-chat-mcp --transport http --port 3000 --credentials-path ./credentials.json
```

On first run, your browser will open for Google authentication. Approve access and the token is cached automatically.

### 3. Claude Desktop Config

Add to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "google-chat": {
      "command": "npx",
      "args": [
        "@mohn93/google-chat-mcp",
        "--credentials-path",
        "/absolute/path/to/credentials.json"
      ]
    }
  }
}
```

## CLI Options

| Flag | Default | Description |
|------|---------|-------------|
| `--transport` | `stdio` | Transport mode: `stdio` or `http` |
| `--port` | `3000` | Port for HTTP transport |
| `--credentials-path` | `./credentials.json` | Path to OAuth credentials file |
| `--token-path` | `./token.json` | Path to stored token |
| `--disable-token-saving` | `false` | Don't persist tokens to disk |

## Tools

### Spaces
- `list_spaces` — List all accessible spaces
- `get_space` — Get details of a specific space
- `create_space` — Create a new space
- `update_space` — Update space details
- `delete_space` — Delete a space

### Messages
- `list_messages` — List messages with optional date filtering
- `get_message` — Get a specific message
- `send_message` — Send a message to a space
- `reply_to_thread` — Reply to an existing thread
- `update_message` — Update a message's text
- `delete_message` — Delete a message

### Members
- `list_members` — List members of a space
- `add_member` — Add a user to a space
- `remove_member` — Remove a member

### Reactions
- `add_reaction` — Add an emoji reaction
- `remove_reaction` — Remove a reaction

### Attachments
- `get_attachment` — Get attachment metadata and download URL
- `upload_attachment` — Upload a file to a space

## Development

```bash
npm install
npm run build
npm test
```

## License

MIT
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with setup guide and tool reference"
```

---

## Post-Implementation

- [ ] Run full test suite: `npm test`
- [ ] Build: `npm run build`
- [ ] Verify stdio transport: `node dist/index.js --credentials-path /path/to/credentials.json` (requires real credentials)
- [ ] Verify HTTP transport: `node dist/index.js --transport http --port 3000 --credentials-path /path/to/credentials.json`
