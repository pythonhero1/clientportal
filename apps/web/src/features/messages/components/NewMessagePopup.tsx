import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X, Reply } from 'lucide-react';
import type { MessageDto } from '../../../services/messages-api';
import { onIncomingMessage } from '../../../services/unread';
import { Avatar } from '../../../components/ui/Avatar';

const VISIBLE_MS = 8000;

/**
 * Pops up when someone messages you while you are elsewhere in the portal. When the tab is in the
 * background and browser notifications are allowed, a system notification is shown as well.
 */
export const NewMessagePopup: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const [message, setMessage] = useState<MessageDto | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const location = useLocation();
  const navigate = useNavigate();
  const inboxPath = isAdmin ? '/admin/messages' : '/messages';
  const onInbox = location.pathname === inboxPath;

  useEffect(
    () =>
      onIncomingMessage((msg) => {
        const sender = msg.sender?.name || msg.sender?.email || 'New message';

        if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            const n = new Notification(sender, { body: msg.content, tag: `conversation-${msg.conversationId}`, icon: '/logo.png' });
            n.onclick = () => {
              window.focus();
              navigate(`${inboxPath}?c=${msg.conversationId}`);
              n.close();
            };
          } catch {
            // some browsers only allow notifications from a service worker
          }
        }

        if (window.location.pathname === inboxPath) return; // the inbox shows it already
        setMessage(msg);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setMessage(null), VISIBLE_MS);
      }),
    [inboxPath, navigate],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (onInbox) setMessage(null);
  }, [onInbox]);

  if (!message) return null;
  const sender = message.sender?.name || (message.sender?.role === 'Owner' ? 'Stephen Oderinde' : message.sender?.email || 'New message');

  const open = () => {
    setMessage(null);
    navigate(`${inboxPath}?c=${message.conversationId}`);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-50 bottom-4 right-4 left-4 sm:left-auto sm:w-[360px] portal-page-in"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--float-shadow)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-[image:var(--grad-btn)]" aria-hidden="true" />
        <div className="flex items-start gap-3 p-4">
          <Avatar name={sender} email={message.sender?.email} seed={message.senderId} size="md" />
          <button type="button" onClick={open} className="flex-1 min-w-0 text-left cursor-pointer">
            <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-[var(--primary-link)]">
              New message
            </span>
            <span className="block text-sm font-semibold text-[var(--text)] truncate">{sender}</span>
            <span className="block text-[0.8125rem] text-[var(--muted-text)] line-clamp-2 mt-0.5">{message.content}</span>
          </button>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="p-1.5 -mr-1 -mt-1 rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2 px-4 pb-4 -mt-1">
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="px-3 py-1.5 text-xs font-semibold rounded-full text-[var(--muted-text)] hover:bg-[var(--surface-raised)]"
          >
            Later
          </button>
          <button
            type="button"
            onClick={open}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full text-white bg-[image:var(--grad-btn)] shadow-[0_8px_20px_-10px_rgb(37_86_204/70%)]"
          >
            <Reply className="w-3.5 h-3.5" /> Reply
          </button>
        </div>
      </div>
    </div>
  );
};
