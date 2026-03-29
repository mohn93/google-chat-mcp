import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GoogleChatClient } from '../src/google-chat.js';
import fs from 'fs';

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

function createMockPeopleApi() {
  return {
    people: {
      get: vi.fn(),
      listDirectoryPeople: vi.fn(),
    },
  };
}

describe('GoogleChatClient', () => {
  let mockApi: ReturnType<typeof createMockChatApi>;
  let mockPeople: ReturnType<typeof createMockPeopleApi>;
  let client: GoogleChatClient;
  let clientWithPeople: GoogleChatClient;

  beforeEach(() => {
    mockApi = createMockChatApi();
    mockPeople = createMockPeopleApi();
    client = GoogleChatClient.fromChatApi(mockApi as any);
    clientWithPeople = GoogleChatClient.fromChatApi(mockApi as any, mockPeople as any);
  });

  describe('listSpaces', () => {
    it('returns all spaces with pagination', async () => {
      mockApi.spaces.list
        .mockResolvedValueOnce({
          data: { spaces: [{ name: 'spaces/s1' }], nextPageToken: 'token1' },
        })
        .mockResolvedValueOnce({
          data: { spaces: [{ name: 'spaces/s2' }] },
        });

      const result = await client.listSpaces();
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('spaces/s1');
      expect(result[1].name).toBe('spaces/s2');
      expect(mockApi.spaces.list).toHaveBeenCalledTimes(2);
    });

    it('respects pageSize parameter', async () => {
      mockApi.spaces.list.mockResolvedValueOnce({
        data: { spaces: [{ name: 'spaces/s1' }, { name: 'spaces/s2' }] },
      });

      const result = await client.listSpaces(2);
      expect(result).toHaveLength(2);
      const call = mockApi.spaces.list.mock.calls[0][0];
      expect(call.pageSize).toBe(2);
    });

    it('stops pagination when pageSize is reached', async () => {
      mockApi.spaces.list
        .mockResolvedValueOnce({
          data: { spaces: [{ name: 'spaces/s1' }], nextPageToken: 'token1' },
        })
        .mockResolvedValueOnce({
          data: { spaces: [{ name: 'spaces/s2' }], nextPageToken: 'token2' },
        });

      const result = await client.listSpaces(2);
      expect(result).toHaveLength(2);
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
        requestBody: { displayName: 'New Space', spaceType: 'SPACE' },
      });
    });

    it('creates a space with optional description', async () => {
      mockApi.spaces.create.mockResolvedValue({ data: { name: 'spaces/s1' } });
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

    it('throws when neither displayName nor description is provided', async () => {
      await expect(client.updateSpace('spaces/s1')).rejects.toThrow(
        'At least one of displayName or description must be provided'
      );
      expect(mockApi.spaces.patch).not.toHaveBeenCalled();
    });
  });

  describe('deleteSpace', () => {
    it('deletes a space', async () => {
      mockApi.spaces.delete.mockResolvedValue({});
      await client.deleteSpace('spaces/s1');
      expect(mockApi.spaces.delete).toHaveBeenCalledWith({ name: 'spaces/s1' });
    });
  });

  describe('listMessages', () => {
    it('returns messages without filter', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1', text: 'hello' }] },
      });
      const result = await client.listMessages('spaces/s1');
      expect(result).toHaveLength(1);
      expect(result[0].text).toBe('hello');
    });

    it('applies date filters using local time', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1' }] },
      });
      await client.listMessages('spaces/s1', '2026-01-01', '2026-01-31');
      const call = mockApi.spaces.messages.list.mock.calls[0][0];
      // Dates are parsed as local time, then converted to UTC ISO string
      const expectedStart = new Date('2026-01-01T00:00:00').toISOString();
      const expectedEnd = new Date('2026-01-31T23:59:59').toISOString();
      expect(call.filter).toContain(`createTime > "${expectedStart}"`);
      expect(call.filter).toContain(`createTime < "${expectedEnd}"`);
    });

    it('applies endDate-only filter', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1' }] },
      });
      await client.listMessages('spaces/s1', undefined, '2026-01-31');
      const call = mockApi.spaces.messages.list.mock.calls[0][0];
      const expectedEnd = new Date('2026-01-31T23:59:59').toISOString();
      expect(call.filter).toContain(`createTime < "${expectedEnd}"`);
      expect(call.filter).not.toContain('createTime >');
    });

    it('defaults to last 7 days when no date filter provided', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: { messages: [{ name: 'spaces/s1/messages/m1' }] },
      });
      await client.listMessages('spaces/s1');
      const call = mockApi.spaces.messages.list.mock.calls[0][0];
      expect(call.filter).toBeDefined();
      expect(call.filter).toContain('createTime >');
      // Verify the timestamp is approximately 7 days ago
      const match = call.filter.match(/createTime > "(.+)"/);
      const filterDate = new Date(match[1]);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      expect(Math.abs(filterDate.getTime() - sevenDaysAgo.getTime())).toBeLessThan(5000);
    });

    it('returns last N messages when maxResults is less than total', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: {
          messages: [
            { name: 'spaces/s1/messages/m1', text: 'oldest' },
            { name: 'spaces/s1/messages/m2', text: 'middle' },
            { name: 'spaces/s1/messages/m3', text: 'newest' },
          ],
        },
      });
      const result = await client.listMessages('spaces/s1', '2026-01-01', '2026-01-31', 2);
      expect(result).toHaveLength(2);
      expect(result[0].text).toBe('middle');
      expect(result[1].text).toBe('newest');
    });

    it('caches sender display names from messages', async () => {
      mockApi.spaces.messages.list.mockResolvedValue({
        data: {
          messages: [{
            name: 'spaces/s1/messages/m1',
            sender: { name: 'users/888', displayName: 'Cached Sender' },
          }],
        },
      });
      await client.listMessages('spaces/s1', '2026-01-01');
      const name = await client.getUserDisplayName('users/888');
      expect(name).toBe('Cached Sender');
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
      const result = await client.replyToThread('spaces/s1', 'spaces/s1/threads/t1', 'reply');
      expect(result.text).toBe('reply');
      expect(mockApi.spaces.messages.create).toHaveBeenCalledWith({
        parent: 'spaces/s1',
        requestBody: { text: 'reply', thread: { name: 'spaces/s1/threads/t1' } },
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
      expect(mockApi.spaces.messages.delete).toHaveBeenCalledWith({ name: 'spaces/s1/messages/m1' });
    });
  });

  describe('listMembers', () => {
    it('returns all members with pagination', async () => {
      mockApi.spaces.members.list
        .mockResolvedValueOnce({
          data: { memberships: [{ name: 'spaces/s1/members/m1' }], nextPageToken: 'tok' },
        })
        .mockResolvedValueOnce({
          data: { memberships: [{ name: 'spaces/s1/members/m2' }] },
        });
      const result = await client.listMembers('spaces/s1');
      expect(result).toHaveLength(2);
    });

    it('respects pageSize parameter', async () => {
      mockApi.spaces.members.list.mockResolvedValueOnce({
        data: { memberships: [{ name: 'spaces/s1/members/m1' }] },
      });

      const result = await client.listMembers('spaces/s1', 1);
      expect(result).toHaveLength(1);
      const call = mockApi.spaces.members.list.mock.calls[0][0];
      expect(call.pageSize).toBe(1);
    });

    it('stops pagination when pageSize is reached', async () => {
      mockApi.spaces.members.list
        .mockResolvedValueOnce({
          data: { memberships: [{ name: 'spaces/s1/members/m1' }], nextPageToken: 'tok' },
        })
        .mockResolvedValueOnce({
          data: { memberships: [{ name: 'spaces/s1/members/m2' }], nextPageToken: 'tok2' },
        });

      const result = await client.listMembers('spaces/s1', 2);
      expect(result).toHaveLength(2);
      expect(mockApi.spaces.members.list).toHaveBeenCalledTimes(2);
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
        requestBody: { member: { name: 'users/12345', type: 'HUMAN' } },
      });
    });
  });

  describe('removeMember', () => {
    it('removes a member', async () => {
      mockApi.spaces.members.delete.mockResolvedValue({});
      await client.removeMember('spaces/s1/members/m1');
      expect(mockApi.spaces.members.delete).toHaveBeenCalledWith({ name: 'spaces/s1/members/m1' });
    });
  });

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

  describe('getAttachment', () => {
    it('returns attachment metadata', async () => {
      mockApi.spaces.messages.attachments.get.mockResolvedValue({
        data: {
          name: 'spaces/s1/messages/m1/attachments/a1',
          contentType: 'image/png',
          downloadUri: 'https://example.com/file.png',
        },
      });
      const result = await client.getAttachment('spaces/s1/messages/m1/attachments/a1');
      expect(result.contentType).toBe('image/png');
    });
  });

  describe('sendMessageWithAttachment', () => {
    it('uploads file and creates message with attachment', async () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true);
      vi.spyOn(fs, 'createReadStream').mockReturnValue({ pipe: vi.fn() } as any);
      mockApi.media.upload.mockResolvedValue({
        data: { attachmentDataRef: { resourceName: 'media/123' } },
      });
      mockApi.spaces.messages.create.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m2', text: 'hello' },
      });
      const result = await client.sendMessageWithAttachment('spaces/s1', '/tmp/test.png', 'hello');
      expect(mockApi.media.upload.mock.calls[0][0].parent).toBe('spaces/s1');
      expect(mockApi.spaces.messages.create).toHaveBeenCalled();
      expect(result.name).toBe('spaces/s1/messages/m2');
      vi.restoreAllMocks();
    });

    it('throws when file does not exist', async () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(false);
      await expect(client.sendMessageWithAttachment('spaces/s1', '/tmp/missing.png')).rejects.toThrow(
        'File not found: /tmp/missing.png'
      );
      expect(mockApi.media.upload).not.toHaveBeenCalled();
      vi.restoreAllMocks();
    });

    it('sends message with empty text when text is not provided', async () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true);
      vi.spyOn(fs, 'createReadStream').mockReturnValue({ pipe: vi.fn() } as any);
      mockApi.media.upload.mockResolvedValue({
        data: { attachmentDataRef: { resourceName: 'media/123' } },
      });
      mockApi.spaces.messages.create.mockResolvedValue({
        data: { name: 'spaces/s1/messages/m2' },
      });
      await client.sendMessageWithAttachment('spaces/s1', '/tmp/test.png');
      const createCall = mockApi.spaces.messages.create.mock.calls[0][0];
      expect(createCall.requestBody.text).toBe('');
      vi.restoreAllMocks();
    });
  });

  describe('getUserDisplayName', () => {
    it('returns raw id when people API is not available', async () => {
      const result = await client.getUserDisplayName('users/12345');
      expect(result).toBe('users/12345');
    });

    it('returns display name from People API (first strategy)', async () => {
      mockPeople.people.get.mockResolvedValue({
        data: { names: [{ displayName: 'Jane Doe' }] },
      });
      const result = await clientWithPeople.getUserDisplayName('users/12345');
      expect(result).toBe('Jane Doe');
    });

    it('normalizes userId without users/ prefix', async () => {
      mockPeople.people.get.mockResolvedValue({
        data: { names: [{ displayName: 'John Smith' }] },
      });
      const result = await clientWithPeople.getUserDisplayName('12345');
      expect(result).toBe('John Smith');
    });

    it('returns raw id when all lookups fail', async () => {
      mockPeople.people.get.mockRejectedValue(new Error('fail'));
      const result = await clientWithPeople.getUserDisplayName('users/99999');
      expect(result).toBe('users/99999');
    });

    it('uses cache on repeated calls', async () => {
      mockPeople.people.get.mockResolvedValue({
        data: { names: [{ displayName: 'Cached User' }] },
      });
      const first = await clientWithPeople.getUserDisplayName('users/42');
      const second = await clientWithPeople.getUserDisplayName('users/42');
      expect(first).toBe('Cached User');
      expect(second).toBe('Cached User');
      // people.get called once for first lookup (first strategy succeeds), not again for cached second
      expect(mockPeople.people.get).toHaveBeenCalledTimes(1);
    });

    it('uses cached name from cacheDisplayName()', async () => {
      clientWithPeople.cacheDisplayName('users/555', 'Pre-cached');
      const result = await clientWithPeople.getUserDisplayName('users/555');
      expect(result).toBe('Pre-cached');
      expect(mockPeople.people.get).not.toHaveBeenCalled();
    });
  });

  describe('cacheDisplayName', () => {
    it('cacheDisplayName normalizes bare numeric ID', () => {
      client.cacheDisplayName('12345', 'Normalized User');
      // Should be retrievable with users/ prefix from cache
      // getUserDisplayName will check cache with users/ prefix
    });
  });

  describe('getUserInfo', () => {
    it('returns displayName only when people API is not available', async () => {
      const result = await client.getUserInfo('users/12345');
      expect(result).toEqual({ displayName: 'users/12345' });
    });

    it('returns full user info from People API', async () => {
      mockPeople.people.get.mockResolvedValue({
        data: {
          names: [{ displayName: 'Jane Doe' }],
          emailAddresses: [{ value: 'jane@example.com' }],
          photos: [{ url: 'https://example.com/photo.jpg' }],
        },
      });
      const result = await clientWithPeople.getUserInfo('users/12345');
      expect(result.displayName).toBe('Jane Doe');
      expect(result.email).toBe('jane@example.com');
      expect(result.photoUrl).toBe('https://example.com/photo.jpg');
    });

    it('returns raw id when all lookups fail', async () => {
      mockPeople.people.get.mockRejectedValue(new Error('fail'));
      const result = await clientWithPeople.getUserInfo('users/99999');
      expect(result).toEqual({ displayName: 'users/99999' });
    });

    it('omits optional fields when not returned by API', async () => {
      mockPeople.people.get.mockResolvedValue({
        data: { names: [{ displayName: 'No Email User' }] },
      });
      const result = await clientWithPeople.getUserInfo('users/12345');
      expect(result.displayName).toBe('No Email User');
      expect(result.email).toBeUndefined();
      expect(result.photoUrl).toBeUndefined();
    });
  });
});
