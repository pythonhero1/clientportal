import { getAuthHeaders } from './projects-api';
import { API_BASE_URL } from './api-client';

export interface ProjectUpdate {
  id: string;
  projectId: string;
  title: string;
  done?: string | null;
  next?: string | null;
  needsFromClient?: string | null;
  createdAt: string;
}

export interface NewProjectUpdate {
  title: string;
  done?: string;
  next?: string;
  needsFromClient?: string;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: { ...getAuthHeaders(), ...(init.headers || {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return res.json();
}

const id = encodeURIComponent;

export function fetchProjectUpdates(projectId: string): Promise<ProjectUpdate[]> {
  return call(`/api/projects/${id(projectId)}/updates`);
}

export function postProjectUpdate(projectId: string, update: NewProjectUpdate): Promise<ProjectUpdate> {
  return call(`/api/admin/projects/${id(projectId)}/updates`, { method: 'POST', body: JSON.stringify(update) });
}

export function deleteProjectUpdate(projectId: string, updateId: string): Promise<{ deleted: boolean }> {
  return call(`/api/admin/projects/${id(projectId)}/updates/${id(updateId)}`, { method: 'DELETE' });
}

/** "Today", "Yesterday", "3 days ago", or a date. */
export function relativeDay(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
