import React, { useEffect, useRef } from 'react';
import type { MessageDto } from '../../../services/messages-api';
import { MessageItem } from './MessageItem';
import { MessageSquare } from 'lucide-react';
import { dayLabel } from '../utils/conversation';

interface MessageThreadProps {
  messages: MessageDto[];
  isLoading: boolean;
  /** The signed-in user's portal id, to place their own messages on the right. */
  currentUserId?: string | null;
  emptyHint?: string;
}

const GROUP_WINDOW_MS = 5 * 60_000;

export const MessageThread: React.FC<MessageThreadProps> = ({
  messages,
  isLoading,
  currentUserId,
  emptyHint = 'Send a message below to start the conversation.',
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  if (isLoading && messages.length === 0) {
    return (
      <div className="flex-1 p-6 space-y-4" aria-label="Loading messages">
        {[0, 1, 2].map((i) => (
          <div key={i} className={i % 2 ? 'flex justify-end' : 'flex'}>
            <div className="h-10 w-48 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center mb-4 text-[var(--primary)]">
          <MessageSquare className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[var(--text)]">No messages yet</p>
        <p className="text-xs text-[var(--muted-text)] max-w-xs mt-1">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 px-4 md:px-6 py-4 overflow-y-auto" role="log" aria-live="polite" aria-label="Message History">
      {messages.map((msg, index) => {
        const prev = messages[index - 1];
        const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(msg.createdAt).toDateString();
        const showHeader =
          newDay ||
          prev.senderId !== msg.senderId ||
          new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() > GROUP_WINDOW_MS;

        return (
          <React.Fragment key={msg.id}>
            {newDay && (
              <div className="flex items-center gap-3 my-4" role="separator">
                <span className="flex-1 h-px bg-[var(--border)]" />
                <span className="text-[0.6875rem] font-medium text-[var(--muted-text)]">{dayLabel(msg.createdAt)}</span>
                <span className="flex-1 h-px bg-[var(--border)]" />
              </div>
            )}
            <MessageItem message={msg} isOwn={!!currentUserId && msg.senderId === currentUserId} showHeader={showHeader} />
          </React.Fragment>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
};
