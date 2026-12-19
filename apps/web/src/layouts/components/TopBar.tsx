import React from 'react';
import { Menu, Bell, Sun, Moon, MessageSquare } from 'lucide-react';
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

  const getPageTitle = (pathname: string): string => {
    switch (pathname) {
      case '/overview':
        return 'Dashboard Overview';
      case '/onboarding':
        return 'Client Onboarding';
      case '/projects':
        return 'Projects & Websites';
      case '/files':
        return 'Files & Deliverables';
      case '/invoices':
        return 'Invoices & Billing';
      case '/onboarding/questionnaire':
        return 'Project Brief Questionnaire';
      case '/messages':
        return 'Messages';
      case '/meetings':
        return 'Meetings & Project Calendar';
      case '/notifications':
        return 'Notifications Center';
      case '/settings':
        return 'Account & Security Settings';
      case '/support':
        return 'Help Center & Ticket Support';
      case '/no-project':
        return 'Overview (No Active Project)';
      case '/admin':
      case '/owner':
        return 'Admin Command Overview';
      case '/admin/clients':
      case '/owner/clients':
        return 'Client Approvals & Invitations';
      case '/admin/projects':
      case '/owner/projects':
        return 'Project Creation & Assignment';
      case '/admin/files':
      case '/owner/files':
        return 'File Review & 90-Day Lifecycle';
      case '/admin/invoices':
      case '/owner/invoices':
        return 'Billing & Invoices';
      case '/admin/settings/payments':
        return 'Payment details';
      case '/admin/support':
      case '/owner/support':
        return 'Client Ticket Support Queue';
      case '/admin/meetings':
      case '/owner/meetings':
        return 'Meetings & Schedule';
      case '/admin/messages':
      case '/owner/messages':
        return 'Messages';
      case '/admin/notifications':
      case '/owner/notifications':
        return 'Admin Notification Center';
      default:
        if (pathname.startsWith('/projects/')) {
          return 'Project Workspace';
        }
        return 'Client Portal';
    }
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
