import React, { useEffect, useState } from 'react';
import { NavItem } from './NavItem';
import { Avatar } from '../../components/ui/Avatar';
import {
  LayoutDashboard,
  Sparkles,
  FolderGit2,
  FileText,
  Receipt,
  FileSignature,
  MessageSquare,
  Calendar,
  Activity,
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
  CalendarClock,
  ArrowRight, Landmark } from 'lucide-react';
import { Link } from 'react-router-dom';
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
        { to: '/proposals', label: 'Proposals', icon: FileSignature },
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
        { to: '/admin/websites', label: 'Website care', icon: Activity },
      ],
    },
    {
      label: 'Business',
      items: [
        { to: '/admin/invoices', label: 'Invoices', icon: CreditCard },
        { to: '/admin/settings/payments', label: 'Payment details', icon: Landmark },
        { to: '/admin/support', label: 'Support queue', icon: LifeBuoy },
        { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: unread },
      ],
    },
  ];

  const groups = isAdmin ? adminGroups : clientGroups;

  return (
    <aside
      className={cn(
        'portal-sidebar relative flex flex-col h-full text-[var(--text)] select-none overflow-hidden',
        compact ? 'w-[76px] px-2.5 py-4 items-center' : 'w-[264px] px-4 py-5',
        className,
      )}
    >
      {/* Brand, written as on the website: "Oderinde Stephen" with Stephen in blue */}
      <div className={cn('relative flex items-center gap-3 mb-7', compact ? 'justify-center' : 'px-1')}>
        <img src="/logo.png" alt="Oderinde Stephen logo" className="w-10 h-10 rounded-xl object-cover shrink-0 shadow-[0_6px_16px_-8px_rgb(25_37_58/45%)]" />
        {!compact && (
          <div className="flex flex-col min-w-0 text-left leading-tight">
            <span className="font-[family-name:var(--font-display)] font-semibold text-[0.9375rem] tracking-tight text-[var(--text)] truncate">
              Oderinde <span className="text-[var(--primary-link)]">Stephen</span>
            </span>
            <span className="text-[0.6875rem] font-medium text-[var(--muted-text)] mt-0.5">
              {isAdmin ? 'Admin console' : 'Client portal'}
            </span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 overflow-y-auto -mx-1 px-1 space-y-6" aria-label="Main Navigation">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!compact ? (
              <p className="px-3 mb-2 text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-[var(--muted-text)]/80">{group.label}</p>
            ) : (
              <div className="mx-auto mb-2 w-6 h-px bg-[var(--border)]" aria-hidden="true" />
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

      {/* Client help card, as the website's call to action */}
      {!isAdmin && !compact && (
        <Link
          to="/meetings?book=1"
          onClick={onItemClick}
          className="relative mt-4 block rounded-2xl p-4 text-left overflow-hidden border border-[var(--primary)]/15 bg-[linear-gradient(140deg,#f4f7ff,#ffffff_60%,#f6f2ff)] [[data-theme=dark]_&]:bg-[linear-gradient(140deg,#13213d,#111c31_60%,#1a1a3d)] portal-lift"
        >
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
            <CalendarClock className="w-4 h-4 text-[var(--primary-link)]" /> Need to talk it through?
          </span>
          <span className="block text-[0.6875rem] text-[var(--muted-text)] mt-1">Book a call with Stephen at a time that suits you.</span>
          <span className="mt-2 inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-[var(--primary-link)]">
            Book a call <ArrowRight className="w-3 h-3" />
          </span>
        </Link>
      )}

      {/* Signed-in user */}
      <div className={cn('relative mt-4 pt-4 border-t border-[var(--border)]', compact && 'w-full flex justify-center')}>
        {compact ? (
          <button
            onClick={() => signOutOfPortal(isAdmin)}
            className="w-11 h-11 flex items-center justify-center rounded-xl text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl p-2 hover:bg-[var(--surface-raised)] transition-colors">
            <Avatar name={userName} email={userEmail} size="sm" />
            <div className="flex-1 min-w-0 text-left">
              <p className="text-xs font-semibold text-[var(--text)] truncate">{userName || (isAdmin ? 'Admin' : 'Client')}</p>
              <p className="text-[0.6875rem] text-[var(--muted-text)] truncate">{userEmail || 'Signed in'}</p>
            </div>
            <button
              onClick={() => signOutOfPortal(isAdmin)}
              className="p-2 rounded-lg text-[var(--muted-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors"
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
