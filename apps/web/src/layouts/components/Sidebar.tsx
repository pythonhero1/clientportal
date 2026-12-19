import React, { useEffect, useState } from 'react';
import { NavItem } from './NavItem';
import { Avatar } from '../../components/ui/Avatar';
import {
  LayoutDashboard,
  Sparkles,
  FolderGit2,
  FileText,
  Receipt,
  MessageSquare,
  Calendar,
  Bell,
  Settings,
  HelpCircle,
  Users,
  Gauge,
  FolderKanban,
  FileCheck2,
  CreditCard,
  LifeBuoy,
  LogOut,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useNotifications } from '../../features/notifications/hooks/useNotifications';
import { apiUrl } from '../../services/api-client';
import { getAuthHeaders } from '../../services/projects-api';
import { signOutOfPortal } from '../../services/session';
import { useUnreadMessages } from '../../services/unread';

export interface SidebarProps {
  role?: 'Admin' | 'Owner' | 'Client';
  compact?: boolean;
  onItemClick?: () => void;
  className?: string;
  userName?: string;
  userEmail?: string;
}

interface NavEntry {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  end?: boolean;
}

/** Number of sign-ups waiting for approval (admin only). */
function usePendingApprovals(enabled: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = () =>
      fetch(apiUrl('/api/admin/users/pending'), { headers: getAuthHeaders() })
        .then((res) => (res.ok ? res.json() : []))
        .then((list) => !cancelled && setCount(Array.isArray(list) ? list.length : 0))
        .catch(() => {});
    load();
    const timer = setInterval(load, 120_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [enabled]);
  return count;
}

export const Sidebar: React.FC<SidebarProps> = ({
  role = 'Client',
  compact = false,
  onItemClick,
  className,
  userName = '',
  userEmail = '',
}) => {
  const { unreadCount } = useNotifications();
  const isAdmin = role === 'Admin' || role === 'Owner';
  const pending = usePendingApprovals(isAdmin);
  const unread = unreadCount > 0 ? unreadCount : undefined;
  const { total: unreadMessages } = useUnreadMessages();
  const messagesBadge = unreadMessages > 0 ? unreadMessages : undefined;

  const clientGroups: { label: string; items: NavEntry[] }[] = [
    {
      label: 'Workspace',
      items: [
        { to: '/overview', label: 'Overview', icon: LayoutDashboard },
        { to: '/projects', label: 'Projects', icon: FolderGit2 },
        { to: '/files', label: 'Files & feedback', icon: FileText },
        { to: '/invoices', label: 'Invoices', icon: Receipt },
      ],
    },
    {
      label: 'Collaborate',
      items: [
        { to: '/messages', label: 'Messages', icon: MessageSquare, badge: messagesBadge },
        { to: '/meetings', label: 'Meetings', icon: Calendar },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: unread },
      ],
    },
    {
      label: 'Account',
      items: [
        { to: '/onboarding', label: 'Onboarding', icon: Sparkles },
        { to: '/settings', label: 'Profile & security', icon: Settings },
        { to: '/support', label: 'Help & support', icon: HelpCircle },
      ],
    },
  ];

  const adminGroups: { label: string; items: NavEntry[] }[] = [
    {
      label: 'Command',
      items: [
        { to: '/admin', label: 'Overview', icon: Gauge, end: true },
        { to: '/admin/clients', label: 'Clients', icon: Users, badge: pending > 0 ? pending : undefined },
      ],
    },
    {
      label: 'Delivery',
      items: [
        { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
        { to: '/admin/files', label: 'Deliverables', icon: FileCheck2 },
        { to: '/admin/messages', label: 'Messages', icon: MessageSquare, badge: messagesBadge },
        { to: '/admin/meetings', label: 'Meetings', icon: Calendar },
      ],
    },
    {
      label: 'Business',
      items: [
        { to: '/admin/invoices', label: 'Invoices', icon: CreditCard },
        { to: '/admin/support', label: 'Support queue', icon: LifeBuoy },
        { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: unread },
      ],
    },
  ];

  const groups = isAdmin ? adminGroups : clientGroups;

  return (
    <aside
      className={cn(
        'portal-sidebar relative flex flex-col h-full text-white select-none overflow-hidden',
        compact ? 'w-[76px] px-2.5 py-4 items-center' : 'w-[264px] px-4 py-5',
        className,
      )}
    >
      {/* Brand */}
      <div className={cn('relative flex items-center gap-3 mb-7', compact ? 'justify-center' : 'px-1')}>
        <img src="/logo.png" alt="Oderinde Stephen logo" className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-white/10" />
        {!compact && (
          <div className="flex flex-col min-w-0 text-left">
            <span className="font-[family-name:var(--font-display)] font-semibold text-[0.8125rem] tracking-[0.08em] text-white truncate">
              ODERINDE STEPHEN
            </span>
            <span className="text-[0.625rem] font-semibold tracking-[0.16em] uppercase text-[#61e3ba]">
              {isAdmin ? 'Admin console' : 'Client portal'}
            </span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 overflow-y-auto -mx-1 px-1 space-y-6 portal-scroll-dark" aria-label="Main Navigation">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!compact ? (
              <p className="px-3 mb-2 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-[#5f6d87]">{group.label}</p>
            ) : (
              <div className="mx-auto mb-2 w-6 h-px bg-white/10" aria-hidden="true" />
            )}
            {group.items.map((item) => (
              <NavItem
                key={item.to}
                to={item.to}
                end={item.end}
                label={item.label}
                icon={item.icon}
                badge={item.badge}
                compact={compact}
                onClick={onItemClick}
              />
            ))}
          </div>
        ))}
      </nav>

      {/* Signed-in user */}
      <div className={cn('relative mt-4 pt-4 border-t border-white/10', compact && 'w-full flex justify-center')}>
        {compact ? (
          <button
            onClick={() => signOutOfPortal(isAdmin)}
            className="w-11 h-11 flex items-center justify-center rounded-xl text-[#a3b0c6] hover:text-white hover:bg-white/[0.06]"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.06] p-2.5">
            <Avatar name={userName} email={userEmail} size="sm" className="[&>span]:ring-[#0a1324]" />
            <div className="flex-1 min-w-0 text-left">
              <p className="text-xs font-semibold text-white truncate">{userName || (isAdmin ? 'Admin' : 'Client')}</p>
              <p className="text-[0.6875rem] text-[#7d8aa3] truncate">{userEmail || 'Signed in'}</p>
            </div>
            <button
              onClick={() => signOutOfPortal(isAdmin)}
              className="p-2 rounded-lg text-[#7d8aa3] hover:text-white hover:bg-white/[0.08] transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
