import {
  FileCheck2,
  MessageSquare,
  Receipt,
  CalendarDays,
  LifeBuoy,
  Flag,
  Bell,
  type LucideIcon,
} from 'lucide-react';

export type NotificationCategory = 'messages' | 'files' | 'billing' | 'meetings' | 'milestones' | 'support' | 'system';

export interface CategoryMeta {
  key: NotificationCategory;
  label: string;
  icon: LucideIcon;
  /** Tinted icon tile, readable in light and dark themes. */
  tile: string;
}

const TILE = {
  blue: 'bg-[#2556cc]/10 text-[#2556cc] [[data-theme=dark]_&]:bg-[#568aff]/15 [[data-theme=dark]_&]:text-[#8fb0ff]',
  indigo: 'bg-[#4a3fd0]/10 text-[#4a3fd0] [[data-theme=dark]_&]:bg-[#a99fff]/15 [[data-theme=dark]_&]:text-[#a99fff]',
  mint: 'bg-[#0f7a5a]/10 text-[#0f7a5a] [[data-theme=dark]_&]:bg-[#61e3ba]/12 [[data-theme=dark]_&]:text-[#61e3ba]',
  amber: 'bg-[#b45309]/10 text-[#b45309] [[data-theme=dark]_&]:bg-[#ffc65c]/12 [[data-theme=dark]_&]:text-[#ffc65c]',
  rose: 'bg-[#be185d]/10 text-[#be185d] [[data-theme=dark]_&]:bg-[#f472b6]/12 [[data-theme=dark]_&]:text-[#f9a8d4]',
  cyan: 'bg-[#0e7490]/10 text-[#0e7490] [[data-theme=dark]_&]:bg-[#22b8cf]/12 [[data-theme=dark]_&]:text-[#67e8f9]',
  slate: 'bg-[var(--surface-raised)] text-[var(--muted-text)]',
};

export const CATEGORIES: CategoryMeta[] = [
  { key: 'messages', label: 'Messages', icon: MessageSquare, tile: TILE.blue },
  { key: 'files', label: 'Files', icon: FileCheck2, tile: TILE.indigo },
  { key: 'billing', label: 'Billing', icon: Receipt, tile: TILE.mint },
  { key: 'meetings', label: 'Meetings', icon: CalendarDays, tile: TILE.cyan },
  { key: 'milestones', label: 'Milestones', icon: Flag, tile: TILE.amber },
  { key: 'support', label: 'Support', icon: LifeBuoy, tile: TILE.rose },
  { key: 'system', label: 'System', icon: Bell, tile: TILE.slate },
];

export function categoryOf(type: string): CategoryMeta {
  const t = (type || '').toUpperCase();
  const key: NotificationCategory = t.startsWith('MESSAGE')
    ? 'messages'
    : t.startsWith('FILE')
      ? 'files'
      : t.startsWith('INVOICE') || t.startsWith('PAYMENT')
        ? 'billing'
        : t.startsWith('MEETING')
          ? 'meetings'
          : t.startsWith('MILESTONE')
            ? 'milestones'
            : t.startsWith('SUPPORT')
              ? 'support'
              : 'system';
  return CATEGORIES.find((c) => c.key === key)!;
}

export function relativeTime(iso: string): string {
  const diffMins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (Number.isNaN(diffMins)) return '';
  if (diffMins < 1) return 'Just now'; // includes small clock differences that put it slightly in the future
  if (diffMins < 60) return `${diffMins}m ago`;
  const hours = Math.floor(diffMins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** Today / Yesterday / This week / Earlier */
export function dayBucket(iso: string): string {
  const date = new Date(iso);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((startOfToday.getTime() - date.getTime()) / 86_400_000);
  if (date >= startOfToday) return 'Today';
  if (diffDays < 1) return 'Yesterday';
  if (diffDays < 7) return 'This week';
  return 'Earlier';
}
