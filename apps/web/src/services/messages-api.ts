import { getAuthHeaders } from './projects-api';
import { apiUrl } from './api-client';

export interface MessageAttachmentDto {
  id: string;
  messageId: string;
  fileVersionId: string;
  fileVersion: {
    id: string;
    fileName: string;
    fileExtension: string;
    byteSize: number | string;
    scanStatus: 'QUARANTINED' | 'CLEAN' | 'INFECTED' | 'FAILED';
    fileId: string;
  };
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  sender: {
    id: string;
    name: string | null;
    email?: string;
    role: string;
  };
  content: string;
  idempotencyKey: string | null;
  attachments?: MessageAttachmentDto[];
  createdAt: string;
  /** Client-side only: the message is still being sent. */
  pending?: boolean;
}

export interface ConversationMembershipDto {
  id: string;
  conversationId: string;
  userId: string;
  role: 'Owner' | 'Member' | 'OWNER' | 'MEMBER';
  joinedAt: string;
  leftAt: string | null;
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
  };
}

export interface ConversationDto {
  id: string;
  type: 'PROJECT' | 'DIRECT' | 'GENERAL' | 'GROUP';
  title: string | null;
  projectId: string | null;
  project?: {
    id: string;
    name: string;
  } | null;
  createdById: string;
  lastMessageAt: string | null;
  memberships: ConversationMembershipDto[];
  messages?: MessageDto[];
  /** Messages from others since the signed-in user last opened this conversation. */
  unreadCount?: number;
}

export interface UnreadSummaryDto {
  total: number;
  byConversation: Record<string, number>;
}

export interface ClientSummaryDto {
  id: string;
  name: string | null;
  email: string;
  status: string;
  companyName: string | null;
}

/** Reads the API's error message when there is one. */
async function failure(res: Response, fallback: string): Promise<never> {
  let message = fallback;
  try {
    const body = await res.json();
    if (typeof body?.message === 'string') message = body.message;
  } catch {
    // keep the fallback
  }
  throw new Error(message);
}

async function request<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: { ...getAuthHeaders(), ...(init.headers || {}) },
  });
  if (!res.ok) return failure(res, fallback);
  return (await res.json()) as T;
}

export const messagesApi = {
  listConversations(): Promise<ConversationDto[]> {
    return request('/api/conversations', {}, 'Could not load your conversations.');
  },

  getUnread(): Promise<UnreadSummaryDto> {
    return request('/api/conversations/unread', {}, 'Could not load unread messages.');
  },

  async markRead(conversationId: string): Promise<void> {
    const res = await fetch(apiUrl(`/api/conversations/${conversationId}/read`), {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) await failure(res, 'Could not mark the conversation read.');
  },

  getConversation(id: string): Promise<ConversationDto> {
    return request(`/api/conversations/${id}`, {}, 'Conversation not found.');
  },

  /** Client: the private conversation with the admin (created on first use). */
  openAdminConversation(): Promise<ConversationDto> {
    return request('/api/conversations/admin', { method: 'POST' }, 'Could not open the conversation.');
  },

  /** Admin: the private conversation with a client (created on first use). */
  openDirectConversation(userId: string): Promise<ConversationDto> {
    return request(
      `/api/admin/conversations/direct/${encodeURIComponent(userId)}`,
      { method: 'POST' },
      'Could not open the conversation.',
    );
  },

  /** Admin: approved and pending clients, for starting a conversation. */
  listClients(): Promise<ClientSummaryDto[]> {
    return request('/api/admin/users/clients', {}, 'Could not load clients.');
  },

  getMessages(conversationId: string, cursor?: string, limit = 50): Promise<MessageDto[]> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return request(
      `/api/conversations/${conversationId}/messages?${params}`,
      {},
      'Could not load messages.',
    );
  },

  sendMessage(
    conversationId: string,
    content: string,
    idempotencyKey: string,
    fileVersionIds?: string[],
  ): Promise<MessageDto> {
    return request(
      `/api/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ content, idempotencyKey, fileVersionIds }),
      },
      'Your message was not sent.',
    );
  },

  syncReconnect(conversationId: string, since: string): Promise<MessageDto[]> {
    const params = new URLSearchParams({ since });
    return request(
      `/api/conversations/${conversationId}/sync?${params}`,
      {},
      'Could not catch up on messages.',
    );
  },

  createConversation(data: {
    type: 'PROJECT' | 'DIRECT' | 'GENERAL' | 'GROUP';
    title?: string;
    projectId?: string;
    participantUserIds: string[];
  }): Promise<ConversationDto> {
    return request(
      '/api/admin/conversations',
      { method: 'POST', body: JSON.stringify(data) },
      'Could not create the conversation.',
    );
  },

  manageMember(conversationId: string, action: 'ADD' | 'REMOVE', userId: string): Promise<any> {
    return request(
      `/api/admin/conversations/${conversationId}/members`,
      { method: 'PATCH', body: JSON.stringify({ action, userId }) },
      'Could not update the members.',
    );
  },
};
