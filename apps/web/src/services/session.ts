/**
 * Session plumbing shared by every screen.
 *
 * 1. Fresh tokens. Clerk session tokens expire about a minute after they are issued, but screens
 *    read the saved token synchronously. installAuthFetch() wraps window.fetch so every request
 *    to the portal API gets a current token from Clerk (which caches it and renews it shortly
 *    before expiry) just before it is sent.
 * 2. The signed-in user. AppShell loads /api/auth/me once; screens read it with useCurrentUser()
 *    instead of guessing identity.
 */
import { useEffect, useState } from 'react';
import { API_BASE_URL, getAuthToken, setAuthToken } from './api-client';

/** Returns a current Clerk session token, renewing it if needed. */
export async function getFreshToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const clerk = (window as any).Clerk;
  if (clerk?.session) {
    try {
      const token: string | null = await clerk.session.getToken();
      if (token) {
        setAuthToken(token);
        return token;
      }
    } catch {
      // fall back to the saved token
    }
  }
  return getAuthToken();
}

function isApiRequest(url: string): boolean {
  if (API_BASE_URL) return url.startsWith(`${API_BASE_URL}/api`);
  // Local development: the dev server proxies relative /api requests.
  return url.startsWith('/api') || url.startsWith(`${window.location.origin}/api`);
}

// Headers the API no longer trusts; dropping them avoids needless CORS preflight checks.
const UNTRUSTED_HEADERS = ['x-user-email', 'x-user-name'];

export function installAuthFetch(): void {
  if (typeof window === 'undefined') return;
  const win = window as any;
  if (win.__portalAuthFetchInstalled) return;
  win.__portalAuthFetchInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isApiRequest(url)) return originalFetch(input, init);

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    UNTRUSTED_HEADERS.forEach((h) => headers.delete(h));

    // Only refresh when the request is meant to be authenticated (it carries a token, or a
    // session exists); public calls such as health checks are left alone.
    if (headers.has('Authorization') || win.Clerk?.session || getAuthToken()) {
      const token = await getFreshToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    }

    if (input instanceof Request) {
      return originalFetch(new Request(input, { ...init, headers }));
    }
    return originalFetch(input, { ...init, headers });
  };
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  role: 'Admin' | 'Client' | string;
  status: string;
}

let currentUser: CurrentUser | null = null;
const listeners = new Set<(user: CurrentUser | null) => void>();

export function setCurrentUser(user: CurrentUser | null): void {
  currentUser = user;
  listeners.forEach((listener) => listener(user));
}

export function getCurrentUser(): CurrentUser | null {
  return currentUser;
}

/** The signed-in user as loaded by AppShell from /api/auth/me (null until loaded). */
export function useCurrentUser(): CurrentUser | null {
  const [user, setUser] = useState<CurrentUser | null>(currentUser);
  useEffect(() => {
    listeners.add(setUser);
    setUser(currentUser);
    return () => {
      listeners.delete(setUser);
    };
  }, []);
  return user;
}

/** Signs out of Clerk, clears the saved token and returns to the right sign-in page. */
export async function signOutOfPortal(isAdmin: boolean): Promise<void> {
  try {
    const { loadClerk } = await import('./clerk-client');
    const clerk = await loadClerk();
    if (clerk) await clerk.signOut();
  } catch {
    // continue signing out locally
  }
  setAuthToken(null);
  setCurrentUser(null);
  window.location.href = isAdmin ? '/admin' : '/sign-in';
}
