/**
 * Unread messages, shared by the whole portal: the sidebar and top-bar badges, the tab title,
 * the new-message pop-up and the per-conversation counts in the inbox all read from here.
 *
 * Counts come from the API (GET /api/conversations/unread) and stay live through the socket:
 * every message sent to one of the user's conversations reaches their personal room.
 */
import { useEffect, useState } from 'react';
import { messagesApi, type MessageDto } from './messages-api';
import { messagesSocket } from './messages-socket';
import { getCurrentUser } from './session';

interface UnreadState {
  total: number;
  byConversation: Record<string, number>;
}

let state: UnreadState = { total: 0, byConversation: {} };
let activeConversationId: string | null = null;
let started = false;
const listeners = new Set<(s: UnreadState) => void>();
const incomingListeners = new Set<(msg: MessageDto) => void>();

function emit(next: UnreadState) {
  state = next;
  listeners.forEach((l) => l(state));
}

function setCount(conversationId: string, count: number) {
  const byConversation = { ...state.byConversation, [conversationId]: count };
  if (count <= 0) delete byConversation[conversationId];
  emit({ byConversation, total: Object.values(byConversation).reduce((a, b) => a + b, 0) });
}

export async function refreshUnread(): Promise<void> {
  try {
    const summary = await messagesApi.getUnread();
    emit({ total: summary.total || 0, byConversation: summary.byConversation || {} });
  } catch {
    // keep the last known counts
  }
}

/** Marks a conversation read now (on the server and locally). */
export function markConversationRead(conversationId: string): void {
  if (state.byConversation[conversationId]) setCount(conversationId, 0);
  messagesApi.markRead(conversationId).catch(() => {});
}

/** The conversation open on screen: its new messages count as read while the tab is visible. */
export function setActiveConversation(conversationId: string | null): void {
  activeConversationId = conversationId;
  if (conversationId) markConversationRead(conversationId);
}

/** Called once by the app shell. */
export function startUnreadTracking(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  messagesSocket.connect();
  refreshUnread();

  messagesSocket.onMessage((msg) => {
    const me = getCurrentUser();
    if (!me || msg.senderId === me.id) return;

    const viewing = activeConversationId === msg.conversationId && document.visibilityState === 'visible';
    if (viewing) {
      markConversationRead(msg.conversationId);
      return;
    }
    setCount(msg.conversationId, (state.byConversation[msg.conversationId] || 0) + 1);
    incomingListeners.forEach((l) => l(msg));
  });

  // Catch up after the socket reconnects or the tab comes back.
  messagesSocket.onStatusChange((connected) => connected && refreshUnread());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (activeConversationId) markConversationRead(activeConversationId);
    refreshUnread();
  });
  setInterval(refreshUnread, 120_000);
}

export function useUnreadMessages(): UnreadState {
  const [value, setValue] = useState(state);
  useEffect(() => {
    listeners.add(setValue);
    setValue(state);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}

/** Runs the callback for each message from someone else that arrives while not being read. */
export function onIncomingMessage(callback: (msg: MessageDto) => void): () => void {
  incomingListeners.add(callback);
  return () => {
    incomingListeners.delete(callback);
  };
}
