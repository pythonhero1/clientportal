import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { PageHeader } from '../../../components/ui/PageHeader';
import { ChatWorkspace } from '../../messages/components/ChatWorkspace';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { NewDirectMessageModal } from '../components/NewDirectMessageModal';
import { useConversations } from '../../messages/hooks/useConversations';
import { MessageSquarePlus, Users, MessagesSquare } from 'lucide-react';

export const OwnerMessagesPage: React.FC = () => {
  const {
    conversations,
    activeConversation,
    activeConversationId,
    setActiveConversationId,
    upsertAndSelect,
    isLoading,
    error,
    refresh,
  } = useConversations();

  const [isGroupOpen, setIsGroupOpen] = useState(false);
  const [isDirectOpen, setIsDirectOpen] = useState(false);

  return (
    <div className="flex flex-col gap-5 h-[calc(100dvh-9.5rem)] md:h-[calc(100dvh-11rem)] min-h-[520px]">
      <PageHeader
        eyebrow="Admin · Messages"
        title="Client conversations"
        description="Reply to clients in real time, start a private conversation or open a project group."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<Users className="w-3.5 h-3.5" />} onClick={() => setIsGroupOpen(true)}>
              New group
            </Button>
            <Button variant="primary" size="sm" leftIcon={<MessageSquarePlus className="w-3.5 h-3.5" />} onClick={() => setIsDirectOpen(true)}>
              New message
            </Button>
          </>
        }
      />

      <ChatWorkspace
        viewer="admin"
        conversations={conversations}
        activeConversation={activeConversation}
        activeConversationId={activeConversationId}
        onSelect={setActiveConversationId}
        isLoading={isLoading}
        listError={error}
        emptyState={
          !isLoading && conversations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center mb-4">
                <MessagesSquare className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[var(--text)]">No conversations yet</p>
              <p className="text-xs text-[var(--muted-text)] mt-1 mb-4 max-w-xs">
                Clients' messages appear here. You can also start a conversation with any approved client.
              </p>
              <Button size="sm" onClick={() => setIsDirectOpen(true)}>
                New message
              </Button>
            </div>
          ) : undefined
        }
      />

      <CreateGroupModal open={isGroupOpen} onOpenChange={setIsGroupOpen} onCreated={refresh} />
      <NewDirectMessageModal open={isDirectOpen} onOpenChange={setIsDirectOpen} onOpened={upsertAndSelect} />
    </div>
  );
};
