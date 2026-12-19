import { getAuthHeaders } from './projects-api';
import { API_BASE_URL } from './api-client';

export interface WebsiteHealth {
  website: { id: string; name: string; url: string; environment: string; status: string; projectId: string; project?: { id: string; name: string } };
  latest: {
    isUp: boolean;
    statusCode?: number | null;
    responseMs?: number | null;
    sslExpiresAt?: string | null;
    sslIssuer?: string | null;
    error?: string | null;
    checkedAt: string;
  } | null;
  uptime30d: number | null;
  checks30d: number;
  sslDaysLeft: number | null;
  speed: { performance: number | null; seo: number | null; accessibility: number | null; checkedAt: string } | null;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: { ...getAuthHeaders(), ...(init.headers || {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error((Array.isArray(body?.message) ? body.message.join(' ') : body?.message) || `Request failed (${res.status})`);
  }
  return res.json();
}

export const fetchProjectWebsiteHealth = (projectId: string) => call<WebsiteHealth[]>(`/api/projects/${encodeURIComponent(projectId)}/websites/health`);
export const fetchAllWebsiteHealth = () => call<WebsiteHealth[]>('/api/admin/projects/websites/health');
export const checkWebsiteNow = (projectId: string, websiteId: string) =>
  call<WebsiteHealth>(`/api/admin/projects/${encodeURIComponent(projectId)}/websites/${encodeURIComponent(websiteId)}/check`, { method: 'POST' });

export type HealthTone = 'good' | 'warn' | 'bad' | 'unknown';

/** One overall verdict for a site. */
export function healthTone(h: WebsiteHealth): HealthTone {
  if (!h.latest) return 'unknown';
  if (!h.latest.isUp) return 'bad';
  if (h.sslDaysLeft !== null && h.sslDaysLeft <= 14) return 'warn';
  if (h.speed?.performance != null && h.speed.performance < 50) return 'warn';
  return 'good';
}

export const scoreTone = (n: number | null | undefined): HealthTone => (n == null ? 'unknown' : n >= 90 ? 'good' : n >= 50 ? 'warn' : 'bad');
