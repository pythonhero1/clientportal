import React, { useState } from 'react';
import type { ConversationDto } from '../../../services/messages-api';
import { Avatar } from '../../../components/ui/Avatar';
import { FolderGit2, Users, Search, MessageSquarePlus } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { conversationTitle, counterpart, shortTime, type ChatViewer } from '../utils/conversation';
import { useUnreadMessages } from '../../../services/unread';

interface ConversationListProps {
  conversations: ConversationDto[];
  activeId: string | null;
  onSelect: (id: string) => void;
  viewer?: ChatViewer;
  isLoading?: boolean;
  className?: string;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  activeId,
  onSelect,
  viewer = 'client',
  isLoading = false,
  className,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const { byConversation } = useUnreadMessages();
  const term = searchTerm.trim().toLowerCase();

  const filtered = conversations.filter((c) => {
    if (!term) return true;
    const other = counterpart(c, viewer);
    return [conversationTitle(c, viewer), other?.email, c.project?.name]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(term));
  });

  return (
    <div className={cn('flex flex-col h-full bg-[var(--surface)] border-r border-[var(--border)]', className)}>
      <div className="p-4 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text)]">Conversations</h2>
          <span className="text-[0.6875rem] font-medium text-[var(--muted-text)] tabular-nums">
            {conversations.length}
          </span>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-text)]" />
          <input
            type="search"
            placeholder="Search conversations"
            aria-label="Search conversations"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[var(--surface-raised)] border border-transparent rounded-full pl-9 pr-3 py-2 text-xs text-[var(--text)] placeholder-[var(--muted-text)] focus:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5" role="listbox" aria-label="Conversations">
        {isLoading && conversations.length === 0 ? (
          <div className="space-y-2 p-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 p-2">
                <div className="w-10 h-10 rounded-full bg-[var(--surface-raised)] animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-2/3 rounded bg-[var(--surface-raised)] animate-pulse" />
                  <div className="h-2.5 w-1/2 rounded bg-[var(--surface-raised)] animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center text-center px-6 py-10 text-[var(--muted-text)]">
            <MessageSquarePlus className="w-6 h-6 mb-2" />
            <p className="text-xs">{term ? 'No conversations match your search.' : 'No conversations yet.'}</p>
          </div>
        ) : (
          filtered.map((conv) => {
            const isSelected = conv.id === activeId;
            const unread = isSelected ? 0 : (byConversation[conv.id] ?? 0);
            const title = conversationTitle(conv, viewer);
            const other = counterpart(conv, viewer);
            const last = conv.messages?.[0];
            const preview = last
              ? last.content || (last.attachments?.length ? 'Sent an attachment' : '')
              : 'No messages yet';

            return (
              <button
                key={conv.id}
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(conv.id)}
                className={cn(
                  'w-full text-left px-2.5 py-2.5 rounded-2xl transition-colors flex items-center gap-3 select-none cursor-pointer',
                  isSelected
                    ? 'bg-[var(--primary-soft)] ring-1 ring-[var(--primary)]/20'
                    : 'hover:bg-[var(--surface-raised)]',
                )}
              >
                {conv.type === 'PROJECT' || conv.type === 'GROUP' ? (
                  <span className="w-10 h-10 rounded-full bg-[var(--surface-raised)] border border-[var(--border)] flex items-center justify-center shrink-0 text-[var(--primary)]">
                    {conv.type === 'PROJECT' ? <FolderGit2 className="w-4.5 h-4.5" /> : <Users className="w-4.5 h-4.5" />}
                  </span>
                ) : (
                  <Avatar name={title} email={other?.email} seed={other?.id || conv.id} size="md" />
                )}

                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span
                      className={cn(
                        'text-[0.8125rem] truncate',
                        isSelected ? 'font-semibold text-[var(--primary-link)]' : unread ? 'font-semibold text-[var(--text)]' : 'font-medium text-[var(--text)]',
                      )}
                    >
                      {title}
                    </span>
                    <span className={cn('text-[0.625rem] shrink-0 tabular-nums', unread ? 'text-[var(--primary-link)] font-semibold' : 'text-[var(--muted-text)]')}>
                      {shortTime(conv.lastMessageAt)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 mt-0.5">
                    <span className={cn('flex-1 text-xs truncate', unread ? 'text-[var(--text)] font-medium' : 'text-[var(--muted-text)]')}>{preview}</span>
                    {unread > 0 && (
                      <span
                        className="min-w-5 h-5 px-1.5 rounded-full bg-[image:var(--grad-btn)] text-white text-[0.625rem] font-bold flex items-center justify-center shrink-0"
                        aria-label={`${unread} unread`}
                      >
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
