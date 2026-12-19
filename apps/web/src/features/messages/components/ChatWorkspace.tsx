import React, { useEffect, useState } from 'react';
import { setActiveConversation } from '../../../services/unread';
import type { ConversationDto } from '../../../services/messages-api';
import { Avatar } from '../../../components/ui/Avatar';
import { ConversationList } from './ConversationList';
import { MessageThread } from './MessageThread';
import { MessageComposer } from './MessageComposer';
import { useMessages } from '../hooks/useMessages';
import { ArrowLeft, FolderGit2, Users, AlertCircle, MessagesSquare, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { conversationSubtitle, conversationTitle, counterpart, type ChatViewer } from '../utils/conversation';

export interface ChatWorkspaceProps {
  viewer: ChatViewer;
  conversations: ConversationDto[];
  activeConversation: ConversationDto | null;
  activeConversationId: string | null;
  onSelect: (id: string) => void;
  isLoading: boolean;
  listError?: string | null;
  /** Shown in the thread pane when nothing is selected. */
  emptyState?: React.ReactNode;
}

export const LiveStatus: React.FC<{ connected: boolean }> = ({ connected }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-medium',
      connected ? 'bg-[var(--success-bg)] text-[var(--success-text)]' : 'bg-[var(--warning-bg)] text-[var(--warning-text)]',
    )}
    role="status"
  >
    <span className="relative flex w-2 h-2">
      {connected && <span className="absolute inset-0 rounded-full bg-current opacity-60 animate-ping" />}
      <span className="relative w-2 h-2 rounded-full bg-current" />
    </span>
    {connected ? 'Live' : 'Reconnecting'}
  </span>
);

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  viewer,
  conversations,
  activeConversation,
  activeConversationId,
  onSelect,
  isLoading,
  listError,
  emptyState,
}) => {
  const { messages, isLoading: isMessagesLoading, isSending, isConnected, error, sendMessage, currentUserId } =
    useMessages(activeConversationId);
  const [showMobileThread, setShowMobileThread] = useState(false);

  // The open conversation counts as read; new messages in it stay read while it is on screen.
  useEffect(() => {
    setActiveConversation(activeConversationId);
    return () => setActiveConversation(null);
  }, [activeConversationId]);
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  const handleSelect = (id: string) => {
    onSelect(id);
    setShowMobileThread(true);
  };

  const title = activeConversation ? conversationTitle(activeConversation, viewer) : '';
  const other = activeConversation ? counterpart(activeConversation, viewer) : null;
  const shownError = error && error !== dismissedError ? error : null;

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--card-shadow)]">
      <div className={cn('w-full md:w-80 shrink-0 h-full flex-col', showMobileThread ? 'hidden md:flex' : 'flex')}>
        {listError && (
          <div className="mx-3 mt-3 rounded-xl bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs px-3 py-2">{listError}</div>
        )}
        <ConversationList
          conversations={conversations}
          activeId={activeConversationId}
          onSelect={handleSelect}
          viewer={viewer}
          isLoading={isLoading}
        />
      </div>

      <section
        className={cn('flex-1 min-w-0 flex-col h-full bg-[var(--canvas)]', showMobileThread ? 'flex' : 'hidden md:flex')}
        aria-label="Conversation"
      >
        {activeConversation ? (
          <>
            <header className="px-3 md:px-5 py-3 border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setShowMobileThread(false)}
                  className="md:hidden p-2 -ml-1 text-[var(--muted-text)] hover:text-[var(--text)] rounded-full hover:bg-[var(--surface-raised)]"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                {activeConversation.type === 'PROJECT' || activeConversation.type === 'GROUP' ? (
                  <span className="w-10 h-10 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                    {activeConversation.type === 'PROJECT' ? <FolderGit2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                  </span>
                ) : (
                  <Avatar name={title} email={other?.email} seed={other?.id || activeConversation.id} size="md" online={isConnected} />
                )}
                <div className="min-w-0 text-left">
                  <p className="text-sm font-semibold text-[var(--text)] truncate">{title}</p>
                  <p className="text-xs text-[var(--muted-text)] truncate">{conversationSubtitle(activeConversation, viewer)}</p>
                </div>
              </div>
              <LiveStatus connected={isConnected} />
            </header>

            {shownError && (
              <div className="mx-3 md:mx-5 mt-3 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs px-3 py-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                <span className="flex-1 text-left">{shownError}</span>
                <button onClick={() => setDismissedError(shownError)} aria-label="Dismiss" className="shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <MessageThread
              messages={messages}
              isLoading={isMessagesLoading}
              currentUserId={currentUserId}
              emptyHint={
                viewer === 'client'
                  ? 'Ask a question, share feedback or request a change. Stephen usually replies within one business day.'
                  : 'Send the first message in this conversation.'
              }
            />

            <MessageComposer
              onSend={sendMessage}
              isSending={isSending}
              isConnected={isConnected}
              projectId={activeConversation.projectId}
              savedReplies={viewer !== 'client'}
            />
          </>
        ) : (
          emptyState || (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center mb-4">
                <MessagesSquare className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[var(--text)]">{isLoading ? 'Loading conversations…' : 'Select a conversation'}</p>
              <p className="text-xs text-[var(--muted-text)] mt-1">Choose a conversation from the list to start messaging.</p>
            </div>
          )
        )}
      </section>
    </div>
  );
};
