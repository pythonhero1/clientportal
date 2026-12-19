import { CommandPalette } from '../../components/CommandPalette';
import React, { useEffect, useState } from 'react';
import { Menu, Bell, Sun, Moon, MessageSquare, Search } from 'lucide-react';
import { useUnreadMessages } from '../../services/unread';
import { UserMenu } from './UserMenu';
import { useTheme } from '../../hooks/useTheme';
import { useNotifications } from '../../features/notifications/hooks/useNotifications';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../utils/cn';

export interface TopBarProps {
  onOpenMobileNav: () => void;
  role?: 'Admin' | 'Owner' | 'Client';
  userName?: string;
  userEmail?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenMobileNav,
  role = 'Client',
  userName = '',
  userEmail = '',
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { unreadCount } = useNotifications();
  const { total: unreadMessages } = useUnreadMessages();
  const location = useLocation();
  const isAdmin = role === 'Admin' || role === 'Owner';
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const getPageTitle = (rawPath: string): string => {
    const pathname = rawPath.replace(/\/+$/, '') || '/';
    const titles: Record<string, string> = {
      '/overview': 'Overview',
      '/projects': 'Projects',
      '/files': 'Files & feedback',
      '/invoices': 'Invoices',
      '/proposals': 'Proposals',
      '/onboarding': 'Getting started',
      '/onboarding/questionnaire': 'Project questionnaire',
      '/messages': 'Messages',
      '/meetings': 'Meetings',
      '/notifications': 'Notifications',
      '/settings': 'Profile & security',
      '/support': 'Help & support',
      '/no-project': 'Overview',
      '/admin': 'Overview',
      '/admin/clients': 'Clients',
      '/admin/projects': 'Projects',
      '/admin/files': 'Deliverables',
      '/admin/invoices': 'Billing & Invoices',
      '/admin/settings/payments': 'Payment details',
      '/admin/websites': 'Website care',
      '/admin/support': 'Support queue',
      '/admin/meetings': 'Meetings',
      '/admin/messages': 'Messages',
      '/admin/notifications': 'Notifications',
    };
    const key = pathname.replace(/^\/owner(?=\/|$)/, '/admin');
    if (titles[key]) return titles[key];
    if (key.startsWith('/admin/projects/')) return 'Project';
    if (pathname.startsWith('/projects/')) return 'Project workspace';
    return isAdmin ? 'Admin console' : 'Client portal';
  };

  const title = getPageTitle(location.pathname);

  return (
    <header className="relative h-16 px-4 md:px-8 border-b border-[var(--border)] bg-[var(--surface)]/70 backdrop-blur-xl flex items-center justify-between gap-4 sticky top-0 z-30 select-none">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileNav}
          className="md:hidden p-2 -ml-2 rounded-xl text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0 text-left">
          <p className="hidden sm:block text-[0.625rem] font-semibold uppercase tracking-[0.16em] text-[var(--muted-text)]">
            {isAdmin ? 'Admin console' : 'Client portal'}
          </p>
          <p className="font-[family-name:var(--font-display)] font-semibold text-[0.9375rem] text-[var(--text)] truncate">{title}</p>
        </div>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        <button
          onClick={() => setPaletteOpen(true)}
          className="hidden md:inline-flex items-center gap-2 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] pl-3 pr-2 text-xs text-[var(--muted-text)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors"
          aria-label="Search the portal"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="mr-3">Search…</span>
          <kbd className="rounded-md bg-[var(--surface-raised)] px-1.5 py-0.5 text-[0.625rem] font-semibold">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <button
          onClick={() => setPaletteOpen(true)}
          className="md:hidden w-9 h-9 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)]"
          aria-label="Search the portal"
        >
          <Search className="w-4 h-4" />
        </button>
        <CommandPalette isAdmin={isAdmin} open={paletteOpen} onOpenChange={setPaletteOpen} />
        <button
          onClick={toggleTheme}
          className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)] transition-colors"
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <Link
          to={isAdmin ? '/admin/messages' : '/messages'}
          className="relative w-9 h-9 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)] transition-colors"
          aria-label={unreadMessages > 0 ? `Messages (${unreadMessages} unread)` : 'Messages'}
          title="Messages"
        >
          <MessageSquare className="w-4 h-4" />
          {unreadMessages > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#0f7a5a] text-white text-[0.5625rem] font-bold flex items-center justify-center ring-2 ring-[var(--surface)]">
              {unreadMessages > 9 ? '9+' : unreadMessages}
            </span>
          )}
        </Link>

        <Link
          to={isAdmin ? '/admin/notifications' : '/notifications'}
          className={cn(
            'relative w-9 h-9 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)] transition-colors',
          )}
          aria-label={unreadCount > 0 ? `View notifications (${unreadCount} unread)` : 'View notifications'}
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[image:var(--grad-btn)] text-white text-[0.5625rem] font-bold flex items-center justify-center ring-2 ring-[var(--surface)]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="pl-2 ml-1 border-l border-[var(--border)]">
          <UserMenu name={userName} email={userEmail} role={isAdmin ? 'Admin' : 'Client'} />
        </div>
      </div>
    </header>
  );
};
