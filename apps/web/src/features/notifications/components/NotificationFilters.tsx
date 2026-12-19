import React from 'react';
import type { NotificationFilterParams } from '../../../services/notifications-api';
import { CATEGORIES, type NotificationCategory } from '../utils/categories';
import { cn } from '../../../utils/cn';

interface NotificationFiltersProps {
  currentFilter?: NotificationFilterParams;
  onFilterChange: (filter: NotificationFilterParams) => void;
  unreadCount: number;
  category?: NotificationCategory | null;
  onCategoryChange?: (category: NotificationCategory | null) => void;
  /** Categories that actually have notifications; others are hidden. */
  availableCategories?: NotificationCategory[];
}

export const NotificationFilters: React.FC<NotificationFiltersProps> = ({
  currentFilter = {},
  onFilterChange,
  unreadCount,
  category = null,
  onCategoryChange,
  availableCategories,
}) => {
  const showUnread = currentFilter.isRead === false;
  const chips = CATEGORIES.filter((c) => !availableCategories || availableCategories.includes(c.key));

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* All / Unread segmented control */}
      <div className="inline-flex p-1 rounded-full bg-[var(--surface-raised)] self-start" role="tablist" aria-label="Show">
        {[
          { label: 'All', active: !showUnread, filter: {} },
          { label: `Unread (${unreadCount})`, active: showUnread, filter: { isRead: false } },
        ].map((tab) => (
          <button
            key={tab.label}
            role="tab"
            aria-selected={tab.active}
            onClick={() => onFilterChange(tab.filter)}
            className={cn(
              'px-4 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition-all',
              tab.active
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_3px_rgb(25_37_58/12%)]'
                : 'text-[var(--muted-text)] hover:text-[var(--text)]',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Category chips */}
      {onCategoryChange && chips.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1" aria-label="Filter by type">
          {chips.map(({ key, label, icon: Icon }) => {
            const active = category === key;
            return (
              <button
                key={key}
                onClick={() => onCategoryChange(active ? null : key)}
                aria-pressed={active}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap transition-colors',
                  active
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-link)]'
                    : 'border-[var(--border)] text-[var(--muted-text)] hover:text-[var(--text)] hover:border-[var(--border-strong)]',
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
