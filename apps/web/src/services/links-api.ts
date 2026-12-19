import { getAuthHeaders } from './projects-api';
import { API_BASE_URL } from './api-client';

export interface ProjectLink {
  id: string;
  projectId: string;
  title: string;
  driveUrl: string;
  category: string;
  sharedStatusNote?: string | null;
  provider?: string;
  createdById?: string | null;
  addedBy?: { id: string; name: string | null; role: string } | null;
  createdAt: string;
}

export interface NewProjectLink {
  title: string;
  driveUrl: string;
  category?: string;
  sharedStatusNote?: string;
}

export const LINK_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'CONTENT', label: 'Content & copy' },
  { value: 'BRAND_GUIDELINES', label: 'Brand assets' },
  { value: 'MEDIA', label: 'Photos & media' },
  { value: 'DESIGN', label: 'Design files' },
  { value: 'BRIEF', label: 'Brief' },
  { value: 'SPECIFICATION', label: 'Specification' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'DELIVERABLE', label: 'Deliverable' },
  { value: 'OTHER', label: 'Other' },
];

export const categoryLabel = (v: string) => LINK_CATEGORIES.find((c) => c.value === v)?.label || 'Other';

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: { ...getAuthHeaders(), ...(init.headers || {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return res.json();
}

/** `admin` uses Stephen's routes; otherwise the client's project routes. */
export function fetchProjectLinks(projectId: string): Promise<ProjectLink[]> {
  return call(`/api/projects/${encodeURIComponent(projectId)}/documents`);
}

export function addProjectLink(projectId: string, link: NewProjectLink, admin = false): Promise<ProjectLink> {
  const base = admin ? '/api/admin/projects' : '/api/projects';
  return call(`${base}/${encodeURIComponent(projectId)}/documents`, { method: 'POST', body: JSON.stringify(link) });
}

export function removeProjectLink(projectId: string, linkId: string, admin = false): Promise<{ success: boolean }> {
  const base = admin ? '/api/admin/projects' : '/api/projects';
  return call(`${base}/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(linkId)}`, { method: 'DELETE' });
}
