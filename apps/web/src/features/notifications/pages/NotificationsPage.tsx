import React, { useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { PageHeader } from '../../../components/ui/PageHeader';
import { CheckCheck, BellRing, AlertCircle, RotateCw } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';
import { NotificationCard } from '../components/NotificationCard';
import { NotificationFilters } from '../components/NotificationFilters';
import { PushBanner } from '../components/PushBanner';
import { categoryOf, dayBucket, type NotificationCategory } from '../utils/categories';

const BUCKET_ORDER = ['Today', 'Yesterday', 'This week', 'Earlier'];

export const NotificationsPage: React.FC = () => {
  const { notifications, unreadCount, isLoading, error, filter, setFilter, markRead, markAllRead, refetch } =
    useNotifications();
  const [category, setCategory] = useState<NotificationCategory | null>(null);

  const available = useMemo(
    () => Array.from(new Set(notifications.map((n) => categoryOf(n.type).key))),
    [notifications],
  );

  const groups = useMemo(() => {
    const shown = category ? notifications.filter((n) => categoryOf(n.type).key === category) : notifications;
    const map = new Map<string, typeof shown>();
    [...shown]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .forEach((n) => {
        const bucket = dayBucket(n.createdAt);
        map.set(bucket, [...(map.get(bucket) || []), n]);
      });
    return BUCKET_ORDER.filter((b) => map.has(b)).map((b) => ({ label: b, items: map.get(b)! }));
  }, [notifications, category]);

  const showingUnread = filter.isRead === false;

  return (
    <div className="space-y-6 text-left max-w-4xl mx-auto portal-stagger">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications Center"
        description={
          unreadCount > 0
            ? `You have ${unreadCount} unread ${unreadCount === 1 ? 'update' : 'updates'} about your projects.`
            : 'Updates about files, messages, milestones and invoices appear here.'
        }
        actions={
          unreadCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={markAllRead} leftIcon={<CheckCheck className="w-4 h-4" />}>
              Mark all as read
            </Button>
          ) : undefined
        }
      />

      <PushBanner />

      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--card-shadow)] overflow-hidden">
        <div className="px-4 md:px-5 py-4 border-b border-[var(--border)]">
          <NotificationFilters
            currentFilter={filter}
            onFilterChange={(f) => {
              setFilter(f);
              setCategory(null);
            }}
            unreadCount={unreadCount}
            category={category}
            onCategoryChange={setCategory}
            availableCategories={available}
          />
        </div>

        {isLoading ? (
          <div className="divide-y divide-[var(--border)]" aria-label="Loading notifications">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3.5 px-5 py-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--surface-raised)] animate-pulse" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-3 w-1/3 rounded bg-[var(--surface-raised)] animate-pulse" />
                  <div className="h-3 w-2/3 rounded bg-[var(--surface-raised)] animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center text-center px-6 py-14">
            <span className="w-12 h-12 rounded-2xl bg-[var(--danger-bg)] text-[var(--danger-text)] flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </span>
            <p className="text-sm font-semibold text-[var(--text)]">Couldn’t load notifications</p>
            <p className="text-xs text-[var(--muted-text)] mt-1 mb-4">{error}</p>
            <Button variant="secondary" size="sm" onClick={refetch} leftIcon={<RotateCw className="w-3.5 h-3.5" />}>
              Try again
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center text-center px-6 py-16">
            <span className="relative mb-4">
              <span className="absolute inset-0 rounded-2xl bg-[var(--primary)]/20 blur-xl" aria-hidden="true" />
              <span className="relative w-14 h-14 rounded-2xl bg-[image:var(--grad-btn)] text-white flex items-center justify-center">
                <BellRing className="w-6 h-6" />
              </span>
            </span>
            <p className="text-base font-semibold text-[var(--text)]">
              {showingUnread || category ? 'Nothing here' : 'You’re all caught up'}
            </p>
            <p className="text-sm text-[var(--muted-text)] mt-1 max-w-sm">
              {showingUnread
                ? 'No unread notifications. New activity will show up here.'
                : category
                  ? 'No notifications of this type yet.'
                  : 'When there’s news about your files, messages or invoices, you’ll see it here first.'}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="sticky top-0 z-[1] px-4 md:px-5 py-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-[var(--muted-text)] bg-[var(--inset-surface)] border-b border-[var(--border)]">
                {group.label}
              </h2>
              <div className="divide-y divide-[var(--border)]">
                {group.items.map((n) => (
                  <NotificationCard key={n.id} notification={n} onMarkRead={markRead} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
