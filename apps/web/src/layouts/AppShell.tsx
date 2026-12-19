import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MobileDrawer } from './components/MobileDrawer';
import { getAuthToken, apiUrl } from '../services/api-client';
import { getAuthHeaders } from '../services/projects-api';
import { loadClerk } from '../services/clerk-client';
import { setCurrentUser, useCurrentUser } from '../services/session';
import { startUnreadTracking, refreshUnread, useUnreadMessages } from '../services/unread';
import { NewMessagePopup } from '../features/messages/components/NewMessagePopup';

export interface AppShellProps {
  role?: 'Admin' | 'Owner' | 'Client';
  userName?: string;
  userEmail?: string;
  children?: React.ReactNode;
}

const isLocalhost = () => typeof window !== 'undefined' && window.location.hostname === 'localhost';
const isAdminPath = (pathname: string) => pathname.startsWith('/admin') || pathname.startsWith('/owner');

export const AppShell: React.FC<AppShellProps> = ({ role = 'Client', userName = '', userEmail = '', children }) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [clerkProfile, setClerkProfile] = useState({ name: userName, email: userEmail });
  const me = useCurrentUser();
  const { total: unreadMessages } = useUnreadMessages();
  const location = useLocation();
  const navigate = useNavigate();

  // Establish the session once: Clerk first, then the portal's own record of the user.
  useEffect(() => {
    let isMounted = true;
    const toSignIn = () => navigate(isAdminPath(location.pathname) ? '/admin' : '/sign-in', { replace: true });

    // Never wait on Clerk forever: if its script is slow or blocked, carry on with the saved token.
    const clerkReady = Promise.race([
      loadClerk().catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), isLocalhost() ? 4000 : 15000)),
    ]);

    clerkReady.then(async (clerk: any) => {
        if (!isMounted) return;

        if (clerk?.user) {
          const email = clerk.user.primaryEmailAddress?.emailAddress || clerk.user.emailAddresses?.[0]?.emailAddress || '';
          const name =
            clerk.user.fullName ||
            (clerk.user.firstName ? `${clerk.user.firstName} ${clerk.user.lastName || ''}`.trim() : '');
          setClerkProfile({ name, email });
        }

        const signedIn = !!clerk?.user || !!getAuthToken();
        if (!signedIn && !isLocalhost()) {
          toSignIn();
          return;
        }

        // The fetch wrapper (services/session.ts) attaches a fresh Clerk token. On localhost
        // without Clerk, getAuthHeaders adds the dev persona, which only a NODE_ENV=test API accepts.
        try {
          const res = await fetch(apiUrl('/api/auth/me'), { headers: getAuthHeaders() });
          if (!isMounted) return;
          if (res.status === 403) {
            navigate('/pending-approval', { replace: true });
            return;
          }
          if (res.status === 401 && !isLocalhost()) {
            toSignIn();
            return;
          }
          if (!res.ok) return;
          const data = await res.json();
          if (!isMounted) return;
          setCurrentUser({
            id: data.id,
            email: data.email,
            name: data.name ?? null,
            role: data.role === 'Owner' || data.role === 'Admin' ? 'Admin' : 'Client',
            status: data.status,
          });
        } catch {
          // Network trouble: screens show their own errors.
        }
      });

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Unread messages: live badges and pop-ups start once we know who is signed in.
  useEffect(() => {
    if (!me || me.status !== 'ACTIVE') return;
    startUnreadTracking();
    refreshUnread();
  }, [me]);

  // Show the unread count in the browser tab title, e.g. "(2) Oderinde Stephen Client Portal".
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '');
    document.title = unreadMessages > 0 ? `(${unreadMessages > 99 ? '99+' : unreadMessages}) ${base}` : base;
  }, [unreadMessages, location.pathname]);

  // Route guard on the verified record. The API enforces access; this only keeps people on their side.
  useEffect(() => {
    if (!me) return;
    if (me.status === 'PENDING_APPROVAL') {
      navigate('/pending-approval', { replace: true });
      return;
    }
    if (me.status === 'SUSPENDED' || me.status === 'REJECTED') {
      navigate('/access-denied', { replace: true });
      return;
    }
    const adminRoute = isAdminPath(location.pathname);
    if (me.role !== 'Admin' && adminRoute) navigate('/access-denied', { replace: true });
    else if (me.role === 'Admin' && !adminRoute) navigate('/admin', { replace: true });
  }, [location.pathname, me, navigate]);

  const activeRole: 'Admin' | 'Client' =
    me?.role === 'Admin' || isAdminPath(location.pathname) || role === 'Admin' || role === 'Owner' ? 'Admin' : 'Client';
  const displayName = me?.name || clerkProfile.name || '';
  const displayEmail = me?.email || clerkProfile.email || '';

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--text)] flex flex-col font-sans antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--primary)] focus:text-white focus:rounded-lg focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="flex flex-1 h-screen overflow-hidden">
        <div className="hidden lg:flex shrink-0">
          <Sidebar role={activeRole} compact={false} userName={displayName} userEmail={displayEmail} />
        </div>
        <div className="hidden md:flex lg:hidden shrink-0">
          <Sidebar role={activeRole} compact={true} userName={displayName} userEmail={displayEmail} />
        </div>

        <MobileDrawer
          open={mobileNavOpen}
          onOpenChange={setMobileNavOpen}
          role={activeRole}
          userName={displayName}
          userEmail={displayEmail}
        />

        <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Soft aurora wash behind the top of every page */}
          <div className="portal-aurora pointer-events-none absolute inset-x-0 top-0 h-80" aria-hidden="true" />

          <TopBar
            onOpenMobileNav={() => setMobileNavOpen(true)}
            role={activeRole}
            userName={displayName}
            userEmail={displayEmail}
          />

          <main id="main-content" tabIndex={-1} className="relative flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8 outline-none">
            <div key={location.pathname} className="max-w-7xl mx-auto w-full portal-page-in">
              {children || <Outlet />}
            </div>
          </main>

          <footer className="relative px-4 md:px-8 py-3 border-t border-[var(--border)] text-[var(--muted-text)] text-[0.6875rem] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 shrink-0 select-none">
            <span>&copy; {new Date().getFullYear()} Oderinde Stephen</span>
            <span className="flex items-center gap-4">
              <span>Africa/Lagos</span>
              <a href="https://oderindestephen.com/" className="font-medium text-[var(--primary-link)] hover:underline">
                oderindestephen.com
              </a>
            </span>
          </footer>
        </div>
      </div>

      {me && <NewMessagePopup isAdmin={me.role === 'Admin'} />}
    </div>
  );
};
