import React from 'react';
import { PageHeader } from '../../../components/ui/PageHeader';
import { ChatWorkspace } from '../components/ChatWorkspace';
import { useConversations } from '../hooks/useConversations';

export const MessagesPage: React.FC = () => {
  const { conversations, activeConversation, activeConversationId, setActiveConversationId, isLoading, error } =
    useConversations({ ensureAdminThread: true });

  return (
    <div className="flex flex-col gap-5 h-[calc(100dvh-9.5rem)] md:h-[calc(100dvh-11rem)] min-h-[520px]">
      <PageHeader
        eyebrow="Messages"
        title="Talk to Stephen"
        description="Questions, feedback and approvals in one private conversation. Messages arrive instantly."
      />
      <ChatWorkspace
        viewer="client"
        conversations={conversations}
        activeConversation={activeConversation}
        activeConversationId={activeConversationId}
        onSelect={setActiveConversationId}
        isLoading={isLoading}
        listError={error}
      />
    </div>
  );
};
