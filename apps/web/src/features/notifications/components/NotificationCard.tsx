import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import type { NotificationItem } from '../../../services/notifications-api';
import { categoryOf, relativeTime } from '../utils/categories';
import { cn } from '../../../utils/cn';

interface NotificationCardProps {
  notification: NotificationItem;
  onMarkRead: (id: string) => void;
}

/** One inbox row: the whole row opens the linked page and marks it read. */
export const NotificationCard: React.FC<NotificationCardProps> = ({ notification, onMarkRead }) => {
  const navigate = useNavigate();
  const category = categoryOf(notification.type);
  const Icon = category.icon;
  const unread = !notification.isRead;

  const open = () => {
    if (unread) onMarkRead(notification.id);
    if (notification.link) navigate(notification.link);
  };

  return (
    <div
      className={cn(
        'group relative flex items-start gap-3.5 px-4 md:px-5 py-4 transition-colors',
        unread ? 'bg-[var(--primary-soft)]/60' : 'hover:bg-[var(--surface-raised)]/60',
      )}
    >
      {unread && (
        <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full bg-[image:var(--grad-btn)]" aria-hidden="true" />
      )}

      <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', category.tile)}>
        <Icon className="w-[18px] h-[18px]" />
      </span>

      <button
        type="button"
        onClick={open}
        className={cn('flex-1 min-w-0 text-left', notification.link || unread ? 'cursor-pointer' : 'cursor-default')}
        aria-label={`${notification.title}${unread ? ' (unread)' : ''}`}
      >
        <span className="flex items-start gap-2">
          <span className={cn('text-sm md:truncate', unread ? 'font-semibold text-[var(--text)]' : 'font-medium text-[var(--text)]')}>
            {notification.title}
          </span>
          {unread && <span className="w-2 h-2 rounded-full bg-[var(--primary)] shrink-0 mt-1.5" aria-hidden="true" />}
        </span>
        <span className="block text-[0.8125rem] text-[var(--muted-text)] mt-0.5 line-clamp-2 leading-relaxed">
          {notification.message}
        </span>
        <span className="flex items-center gap-2 mt-1.5 text-[0.6875rem] text-[var(--muted-text)]">
          <span className="font-medium">{category.label}</span>
          <span aria-hidden="true">·</span>
          <span>{relativeTime(notification.createdAt)}</span>
        </span>
      </button>

      <div className="flex items-center gap-1 shrink-0 self-center">
        {unread && (
          <button
            type="button"
            onClick={() => onMarkRead(notification.id)}
            className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--success-text)] hover:bg-[var(--surface)] md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
            aria-label="Mark as read"
            title="Mark as read"
          >
            <Check className="w-4 h-4" />
          </button>
        )}
        {notification.link && (
          <ChevronRight className="w-4 h-4 text-[var(--muted-text)] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
        )}
      </div>
    </div>
  );
};
