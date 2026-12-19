import { useState, useEffect, useCallback } from 'react';
import { messagesApi, type ConversationDto } from '../../../services/messages-api';
import { messagesSocket } from '../../../services/messages-socket';

function byLatest(a: ConversationDto, b: ConversationDto): number {
  return (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '');
}

export interface UseConversationsOptions {
  /** Client side: make sure the private conversation with the admin exists before listing. */
  ensureAdminThread?: boolean;
}

export function useConversations({ ensureAdminThread = false }: UseConversationsOptions = {}) {
  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  // A link like /messages?c=<id> (from a notification or the new-message pop-up) opens that conversation.
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('c') : null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (ensureAdminThread) {
        // Created on first use; a failure here should not hide other conversations.
        await messagesApi.openAdminConversation().catch(() => null);
      }
      const data = (await messagesApi.listConversations()).sort(byLatest);
      setConversations(data);
      setActiveConversationId((prev) => prev || (data.length > 0 ? data[0].id : null));
    } catch (err: any) {
      setError(err.message || 'Failed to load conversations');
    } finally {
      setIsLoading(false);
    }
  }, [ensureAdminThread]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Keep previews and ordering live; a message in an unknown conversation means a new one.
  useEffect(() => {
    messagesSocket.connect();
    return messagesSocket.onMessage((msg) => {
      let known = true;
      setConversations((prev) => {
        known = prev.some((c) => c.id === msg.conversationId);
        if (!known) return prev;
        return prev
          .map((c) =>
            c.id === msg.conversationId
              ? { ...c, lastMessageAt: msg.createdAt, messages: [msg] }
              : c,
          )
          .sort(byLatest);
      });
      if (!known) fetchConversations();
    });
  }, [fetchConversations]);

  /** Adds or refreshes a conversation (e.g. one just opened) and selects it. */
  const upsertAndSelect = useCallback((conversation: ConversationDto) => {
    setConversations((prev) =>
      [conversation, ...prev.filter((c) => c.id !== conversation.id)].sort(byLatest),
    );
    setActiveConversationId(conversation.id);
  }, []);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;

  return {
    conversations,
    activeConversation,
    activeConversationId,
    setActiveConversationId,
    upsertAndSelect,
    isLoading,
    error,
    refresh: fetchConversations,
  };
}
