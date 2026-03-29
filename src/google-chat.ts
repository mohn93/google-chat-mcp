import { google, chat_v1, people_v1 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import path from 'path';

export interface TenorGifResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
}

export class GoogleChatClient {
  private chat: chat_v1.Chat;
  private people: people_v1.People | null;
  private tenorApiKey: string | null;
  private displayNameCache = new Map<string, string>();

  private constructor(chat: chat_v1.Chat, people: people_v1.People | null = null, tenorApiKey: string | null = null) {
    this.chat = chat;
    this.people = people;
    this.tenorApiKey = tenorApiKey;
  }

  static fromAuth(auth: OAuth2Client, tenorApiKey?: string): GoogleChatClient {
    const chat = google.chat({ version: 'v1', auth });
    const people = google.people({ version: 'v1', auth });
    return new GoogleChatClient(chat, people, tenorApiKey ?? null);
  }

  static fromChatApi(chat: chat_v1.Chat, people: people_v1.People | null = null, tenorApiKey: string | null = null): GoogleChatClient {
    return new GoogleChatClient(chat, people, tenorApiKey);
  }

  /** Cache a display name learned from Chat API responses (members, message senders) */
  cacheDisplayName(userId: string, displayName: string): void {
    const id = userId.startsWith('users/') ? userId : `users/${userId}`;
    if (displayName && displayName !== id) {
      this.displayNameCache.set(id, displayName);
    }
  }

  private async lookupPerson(numericId: string): Promise<people_v1.Schema$Person | null> {
    if (!this.people) return null;

    // Try 1: people.get with READ_SOURCE_TYPE_PROFILE
    try {
      const res = await this.people.people.get({
        resourceName: `people/${numericId}`,
        personFields: 'names,emailAddresses,photos',
        sources: ['READ_SOURCE_TYPE_PROFILE'],
      });
      if (res.data.names?.[0]?.displayName) return res.data;
    } catch {
      // Fall through
    }

    // Try 2: people.get without sources (public profile)
    try {
      const res = await this.people.people.get({
        resourceName: `people/${numericId}`,
        personFields: 'names,emailAddresses,photos',
      });
      if (res.data.names?.[0]?.displayName) return res.data;
    } catch {
      // Fall through
    }

    return null;
  }

  async getUserDisplayName(userId: string): Promise<string> {
    const id = userId.startsWith('users/') ? userId : `users/${userId}`;
    const numericId = id.replace('users/', '');

    if (this.displayNameCache.has(id)) {
      return this.displayNameCache.get(id)!;
    }

    const person = await this.lookupPerson(numericId);
    const name = person?.names?.[0]?.displayName ?? id;
    this.displayNameCache.set(id, name);
    return name;
  }

  async getUserInfo(userId: string): Promise<{ displayName: string; email?: string; photoUrl?: string }> {
    const id = userId.startsWith('users/') ? userId : `users/${userId}`;
    const numericId = id.replace('users/', '');

    const person = await this.lookupPerson(numericId);
    if (!person) {
      return { displayName: id };
    }

    const displayName = person.names?.[0]?.displayName ?? id;
    const email = person.emailAddresses?.[0]?.value ?? undefined;
    const photoUrl = person.photos?.[0]?.url ?? undefined;

    this.displayNameCache.set(id, displayName);
    return { displayName, email, photoUrl };
  }

  // Spaces
  async listSpaces(pageSize: number = 50): Promise<chat_v1.Schema$Space[]> {
    const spaces: chat_v1.Schema$Space[] = [];
    let pageToken: string | undefined;
    do {
      const res = await this.chat.spaces.list({
        pageSize: Math.min(pageSize - spaces.length, 100),
        pageToken,
      });
      if (res.data.spaces) spaces.push(...res.data.spaces);
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken && spaces.length < pageSize);
    return spaces;
  }

  async getSpace(name: string): Promise<chat_v1.Schema$Space> {
    const res = await this.chat.spaces.get({ name });
    return res.data;
  }

  async createSpace(displayName: string, spaceType: string, description?: string): Promise<chat_v1.Schema$Space> {
    const requestBody: chat_v1.Schema$Space = { displayName, spaceType };
    if (description) {
      requestBody.spaceDetails = { description };
    }
    const res = await this.chat.spaces.create({ requestBody });
    return res.data;
  }

  async updateSpace(name: string, displayName?: string, description?: string): Promise<chat_v1.Schema$Space> {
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
    if (updateMask.length === 0) {
      throw new Error('At least one of displayName or description must be provided');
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

  // Messages
  async listMessages(spaceName: string, startDate?: string, endDate?: string, pageSize: number = 100): Promise<chat_v1.Schema$Message[]> {
    const messages: chat_v1.Schema$Message[] = [];
    let pageToken: string | undefined;
    let filter: string | undefined;

    if (startDate || endDate) {
      const parts: string[] = [];
      if (startDate) {
        const start = new Date(startDate + 'T00:00:00Z');
        parts.push(`createTime > "${start.toISOString()}"`);
      }
      if (endDate) {
        const end = new Date(endDate + 'T23:59:59Z');
        parts.push(`createTime < "${end.toISOString()}"`);
      }
      filter = parts.join(' AND ');
    }

    do {
      const res = await this.chat.spaces.messages.list({
        parent: spaceName,
        pageSize: Math.min(pageSize - messages.length, 100),
        pageToken,
        filter,
      });
      if (res.data.messages) {
        // Cache sender display names from Chat API
        for (const m of res.data.messages) {
          if (m.sender?.name && m.sender?.displayName) {
            this.cacheDisplayName(m.sender.name, m.sender.displayName);
          }
        }
        messages.push(...res.data.messages);
      }
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken && messages.length < pageSize);

    return messages;
  }

  async getMessage(name: string): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.get({ name });
    return res.data;
  }

  async sendMessage(spaceName: string, text: string, gifUrl?: string): Promise<chat_v1.Schema$Message> {
    const requestBody: any = { text };
    if (gifUrl) {
      requestBody.attachedGifs = [{ uri: gifUrl }];
    }
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody,
    });
    return res.data;
  }

  async replyToThread(spaceName: string, threadName: string, text: string): Promise<chat_v1.Schema$Message> {
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody: { text, thread: { name: threadName } },
      messageReplyOption: 'REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD',
    });
    return res.data;
  }

  async updateMessage(name: string, text: string): Promise<chat_v1.Schema$Message> {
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

  // Members
  async listMembers(spaceName: string, pageSize: number = 100): Promise<chat_v1.Schema$Membership[]> {
    const members: chat_v1.Schema$Membership[] = [];
    let pageToken: string | undefined;
    do {
      const res = await this.chat.spaces.members.list({
        parent: spaceName,
        pageSize: Math.min(pageSize - members.length, 100),
        pageToken,
      });
      if (res.data.memberships) {
        // Cache display names from Chat API responses
        for (const m of res.data.memberships) {
          if (m.member?.name && m.member?.displayName) {
            this.cacheDisplayName(m.member.name, m.member.displayName);
          }
        }
        members.push(...res.data.memberships);
      }
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken && members.length < pageSize);
    return members;
  }

  async addMember(spaceName: string, userId: string): Promise<chat_v1.Schema$Membership> {
    const res = await this.chat.spaces.members.create({
      parent: spaceName,
      requestBody: { member: { name: `users/${userId}`, type: 'HUMAN' } },
    });
    return res.data;
  }

  async removeMember(name: string): Promise<void> {
    await this.chat.spaces.members.delete({ name });
  }

  // Reactions
  async addReaction(messageName: string, emoji: string): Promise<chat_v1.Schema$Reaction> {
    const res = await this.chat.spaces.messages.reactions.create({
      parent: messageName,
      requestBody: { emoji: { unicode: emoji } },
    });
    return res.data;
  }

  async removeReaction(name: string): Promise<void> {
    await this.chat.spaces.messages.reactions.delete({ name });
  }

  // Attachments
  async getAttachment(name: string): Promise<chat_v1.Schema$Attachment> {
    const res = await this.chat.spaces.messages.attachments.get({ name });
    return res.data;
  }

  async sendMessageWithAttachment(
    spaceName: string,
    filePath: string,
    text?: string
  ): Promise<chat_v1.Schema$Message> {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    // Step 1: Upload the file
    const uploadRes = await this.chat.media.upload({
      parent: spaceName,
      requestBody: { filename: path.basename(filePath) },
      media: { body: fs.createReadStream(filePath) },
    });

    const attachmentDataRef = (uploadRes.data as any).attachmentDataRef;

    // Step 2: Create a message with the uploaded attachment
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody: {
        text: text ?? '',
        attachment: [
          {
            contentType: 'application/octet-stream',
            attachmentDataRef,
          },
        ],
      },
    });
    return res.data;
  }

  // GIFs

  async sendGif(spaceName: string, gifUrl: string, text?: string): Promise<chat_v1.Schema$Message> {
    const requestBody: any = {
      text: text ?? '',
      attachedGifs: [{ uri: gifUrl }],
    };
    const res = await this.chat.spaces.messages.create({
      parent: spaceName,
      requestBody,
    });
    return res.data;
  }

  async searchGifs(query: string, limit: number = 10): Promise<TenorGifResult[]> {
    if (!this.tenorApiKey) {
      throw new Error(
        'Tenor API key not configured. Pass --tenor-api-key to enable GIF search. ' +
        'Get a free key from Google Cloud Console (enable Tenor API, create API key).'
      );
    }

    const url = new URL('https://tenor.googleapis.com/v2/search');
    url.searchParams.set('q', query);
    url.searchParams.set('key', this.tenorApiKey);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('media_filter', 'gif');

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`Tenor API error: ${res.status} ${res.statusText}`);
    }

    const data = await res.json() as any;
    return (data.results ?? []).map((r: any) => ({
      id: r.id,
      title: r.title || r.content_description || '',
      url: r.media_formats?.gif?.url ?? r.url ?? '',
      previewUrl: r.media_formats?.tinygif?.url ?? r.media_formats?.gif?.url ?? '',
    }));
  }
}
