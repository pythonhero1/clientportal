import { useState, useEffect, useCallback, useRef } from 'react';
import { messagesApi, type MessageDto } from '../../../services/messages-api';
import { messagesSocket } from '../../../services/messages-socket';
import { useCurrentUser } from '../../../services/session';

/** Adds or replaces messages by id / idempotency key, keeping chronological order. */
function merge(prev: MessageDto[], incoming: MessageDto[]): MessageDto[] {
  const next = [...prev];
  for (const msg of incoming) {
    const index = next.findIndex(
      (m) => m.id === msg.id || (!!m.idempotencyKey && m.idempotencyKey === msg.idempotencyKey),
    );
    if (index >= 0) next[index] = msg;
    else next.push(msg);
  }
  return next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function useMessages(conversationId: string | null) {
  const me = useCurrentUser();
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(messagesSocket.isConnected());
  const [error, setError] = useState<string | null>(null);
  const lastTimestampRef = useRef<string | null>(null);

  useEffect(() => {
    lastTimestampRef.current = messages.length ? messages[messages.length - 1].createdAt : null;
  }, [messages]);

  // Connection status, and catching up on anything missed while disconnected.
  useEffect(() => {
    messagesSocket.connect();
    return messagesSocket.onStatusChange((connected) => {
      setIsConnected(connected);
      if (connected && conversationId && lastTimestampRef.current) {
        messagesApi
          .syncReconnect(conversationId, lastTimestampRef.current)
          .then((missed) => missed.length && setMessages((prev) => merge(prev, missed)))
          .catch(() => {});
      }
    });
  }, [conversationId]);

  // Load the thread and listen for live messages.
  useEffect(() => {
    setMessages([]);
    setError(null);
    if (!conversationId) return;

    let cancelled = false;
    messagesSocket.joinConversation(conversationId);
    setIsLoading(true);
    messagesApi
      .getMessages(conversationId)
      .then((data) => !cancelled && setMessages((prev) => merge(prev, data)))
      .catch((err) => !cancelled && setError(err.message || 'Could not load messages.'))
      .finally(() => !cancelled && setIsLoading(false));

    const unsubscribe = messagesSocket.onMessage((msg) => {
      if (msg.conversationId === conversationId) {
        setMessages((prev) => merge(prev, [msg]));
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      messagesSocket.leaveConversation(conversationId);
    };
  }, [conversationId]);

  const sendMessage = useCallback(
    async (content: string, fileVersionIds?: string[]) => {
      // The API requires text; an attachment on its own gets a short caption.
      const text = content.trim() || (fileVersionIds?.length ? 'Shared a file' : '');
      if (!conversationId || !text) return;

      const idempotencyKey = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const optimistic: MessageDto = {
        id: `pending-${idempotencyKey}`,
        conversationId,
        senderId: me?.id ?? 'me',
        sender: {
          id: me?.id ?? 'me',
          name: me?.name ?? null,
          email: me?.email,
          role: me?.role ?? 'Client',
        },
        content: text,
        idempotencyKey,
        createdAt: new Date().toISOString(),
        pending: true,
      };

      setMessages((prev) => merge(prev, [optimistic]));
      setIsSending(true);
      setError(null);

      try {
        let confirmed: MessageDto;
        try {
          confirmed = await messagesSocket.sendMessage(conversationId, text, idempotencyKey, fileVersionIds);
        } catch {
          // Socket down or unconfirmed: send over HTTP. The idempotency key prevents duplicates.
          confirmed = await messagesApi.sendMessage(conversationId, text, idempotencyKey, fileVersionIds);
        }
        setMessages((prev) => merge(prev, [confirmed]));
        return confirmed;
      } catch (err: any) {
        setMessages((prev) => prev.filter((m) => m.idempotencyKey !== idempotencyKey));
        setError(err?.message || 'Your message was not sent.');
        throw err;
      } finally {
        setIsSending(false);
      }
    },
    [conversationId, me],
  );

  return { messages, isLoading, isSending, isConnected, error, sendMessage, currentUserId: me?.id ?? null };
}
