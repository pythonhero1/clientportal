import { getAuthHeaders } from './projects-api';
import { API_BASE_URL } from './api-client';

export type GettingStartedStepKey = 'ACCOUNT_APPROVED' | 'PROFILE' | 'PROJECT_BRIEF' | 'DISCOVERY_CALL' | 'PROPOSAL';

export interface GettingStartedStep {
  key: GettingStartedStepKey;
  title: string;
  description: string;
  done: boolean;
  link?: string;
  actionLabel?: string;
}

export interface ProjectBrief {
  projectType: string;
  goals: string;
  budget: string | null;
  timeline: string | null;
  currentWebsite: string | null;
  submittedAt: string;
  updatedAt: string;
}

export interface GettingStarted {
  steps: GettingStartedStep[];
  completedCount: number;
  totalCount: number;
  nextStepKey: GettingStartedStepKey | null;
  hasProject: boolean;
  brief: ProjectBrief | null;
}

export interface BriefInput {
  projectType: string;
  goals: string;
  budget?: string;
  timeline?: string;
  currentWebsite?: string;
}

export const PROJECT_TYPES = [
  'New website',
  'Website redesign',
  'Online store',
  'Landing page',
  'Web app or portal',
  'Website care and updates',
  'Something else',
];

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return res.json();
}

export const fetchGettingStarted = () => call<GettingStarted>('/api/me/getting-started');
export const saveBrief = (brief: BriefInput) =>
  call<ProjectBrief>('/api/me/brief', { method: 'PUT', body: JSON.stringify(brief) });
export const fetchAllBriefs = () => call<Array<ProjectBrief & { userId: string }>>('/api/admin/briefs');
