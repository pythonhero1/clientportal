import { getAuthHeaders } from './projects-api';
import { API_BASE_URL } from './api-client';

export type ProposalStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED';

export interface ProposalItem {
  description: string;
  amount: number;
}

export interface Proposal {
  id: string;
  projectId: string;
  project?: { id: string; name: string };
  status: ProposalStatus;
  title: string;
  summary?: string | null;
  scope?: string | null;
  timeline?: string | null;
  terms?: string | null;
  items: ProposalItem[];
  currency: string;
  total: string | number;
  depositPercent: number;
  validUntil?: string | null;
  sentAt?: string | null;
  respondedAt?: string | null;
  acceptedName?: string | null;
  declineReason?: string | null;
  depositInvoiceId?: string | null;
  createdAt: string;
}

export interface ProposalDraft {
  title: string;
  summary?: string;
  scope?: string;
  timeline?: string;
  terms?: string;
  items: ProposalItem[];
  currency?: string;
  depositPercent?: number;
  validUntil?: string;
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

const e = encodeURIComponent;

// Client
export const fetchMyProposals = () => call<Proposal[]>('/api/proposals');
export const fetchProposal = (id: string) => call<Proposal>(`/api/proposals/${e(id)}`);
export const acceptProposal = (id: string, fullName: string) =>
  call<Proposal>(`/api/proposals/${e(id)}/accept`, { method: 'POST', body: JSON.stringify({ fullName, agree: true }) });
export const declineProposal = (id: string, reason?: string) =>
  call<{ id: string }>(`/api/proposals/${e(id)}/decline`, { method: 'POST', body: JSON.stringify({ reason }) });

// Stephen
const admin = (projectId: string) => `/api/admin/projects/${e(projectId)}/proposals`;
export const fetchProjectProposals = (projectId: string) => call<Proposal[]>(admin(projectId));
export const createProposal = (projectId: string, d: ProposalDraft) => call<Proposal>(admin(projectId), { method: 'POST', body: JSON.stringify(d) });
export const updateProposal = (projectId: string, id: string, d: ProposalDraft) =>
  call<Proposal>(`${admin(projectId)}/${e(id)}`, { method: 'PATCH', body: JSON.stringify(d) });
export const sendProposal = (projectId: string, id: string) => call<Proposal>(`${admin(projectId)}/${e(id)}/send`, { method: 'POST' });
export const deleteProposal = (projectId: string, id: string) => call<{ deleted: boolean }>(`${admin(projectId)}/${e(id)}`, { method: 'DELETE' });

export const proposalStatusLabel: Record<ProposalStatus, string> = {
  DRAFT: 'Draft',
  SENT: 'Waiting for your answer',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
};

export function depositAmount(p: Pick<Proposal, 'total' | 'depositPercent'>) {
  return Math.round(Number(p.total) * p.depositPercent) / 100;
}
