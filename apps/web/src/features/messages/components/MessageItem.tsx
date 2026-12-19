import React from 'react';
import type { MessageDto } from '../../../services/messages-api';
import { Avatar } from '../../../components/ui/Avatar';
import { FileText, Check, Clock } from 'lucide-react';
import { cn } from '../../../utils/cn';

interface MessageItemProps {
  message: MessageDto;
  isOwn: boolean;
  /** First message of a run from the same sender: shows the avatar and name. */
  showHeader?: boolean;
}

export const MessageItem: React.FC<MessageItemProps> = ({ message, isOwn, showHeader = true }) => {
  const time = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const senderName =
    message.sender?.name || (message.sender?.role === 'Owner' ? 'Stephen Oderinde' : message.sender?.email || 'Client');

  return (
    <div
      className={cn(
        'flex gap-2.5 max-w-[85%] md:max-w-[70%] animate-[msg-in_0.25s_var(--ease)]',
        isOwn ? 'ml-auto flex-row-reverse' : 'mr-auto',
        showHeader ? 'mt-3' : 'mt-0.5',
      )}
    >
      {!isOwn && (
        <div className="w-8 shrink-0">
          {showHeader && (
            <Avatar name={senderName} email={message.sender?.email} seed={message.senderId} size="sm" />
          )}
        </div>
      )}

      <div className={cn('flex flex-col min-w-0', isOwn ? 'items-end' : 'items-start')}>
        {showHeader && !isOwn && (
          <span className="text-[0.6875rem] font-semibold text-[var(--muted-text)] mb-1 px-1">{senderName}</span>
        )}

        <div
          className={cn(
            'px-3.5 py-2.5 text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap text-left',
            isOwn
              ? 'bg-[image:var(--grad-btn)] text-white rounded-[18px] rounded-br-md shadow-[0_8px_20px_-12px_rgb(37_86_204/60%)]'
              : 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-[18px] rounded-bl-md shadow-[var(--card-shadow)]',
            message.pending && 'opacity-70',
          )}
        >
          {message.content}

          {message.attachments && message.attachments.length > 0 && (
            <div className={cn('space-y-1.5', message.content && 'mt-2.5')}>
              {message.attachments.map((att) => (
                <div
                  key={att.id}
                  className={cn(
                    'flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs',
                    isOwn ? 'bg-white/15 text-white' : 'bg-[var(--surface-raised)] text-[var(--text)]',
                  )}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate font-medium flex-1">{att.fileVersion.fileName}</span>
                  <span className="text-[0.625rem] opacity-75 shrink-0">
                    {Math.max(1, Math.round(Number(att.fileVersion.byteSize) / 1024))} KB
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <span className="flex items-center gap-1 text-[0.625rem] text-[var(--muted-text)] mt-1 px-1 tabular-nums">
          {time}
          {isOwn &&
            (message.pending ? (
              <Clock className="w-3 h-3" aria-label="Sending" />
            ) : (
              <Check className="w-3 h-3 text-[var(--success-text)]" aria-label="Sent" />
            ))}
        </span>
      </div>
    </div>
  );
};
