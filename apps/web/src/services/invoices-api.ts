import { getAuthHeaders } from './projects-api.js';
import { API_BASE_URL } from './api-client.js';

export interface InvoiceItemRecord {
  id: string;
  description: string;
  quantity: string | number;
  unitPrice: string | number;
  amount: string | number;
  orderIndex: number;
}

export interface PaymentRecord {
  id: string;
  amount: string | number;
  currency: string;
  method: 'BANK_TRANSFER' | 'GATEWAY_ONLINE' | 'MANUAL_ADJUSTMENT';
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  reference?: string | null;
  evidenceNote?: string | null;
  /** Receipt link the client shared (Drive, Dropbox, ...). */
  proofUrl?: string | null;
  paidOn?: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  confirmedAt?: string | null;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string | null;
  projectId: string;
  clientId: string;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED';
  currency: string;
  subtotal: string | number;
  taxRate: string | number;
  taxAmount: string | number;
  totalAmount: string | number;
  amountPaid: string | number;
  dueDate: string;
  issuedAt?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  items: InvoiceItemRecord[];
  payments: PaymentRecord[];
  project?: { id: string; name: string };
  client?: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
}

export interface CreateInvoicePayload {
  projectId: string;
  clientId: string;
  currency?: string;
  dueDate: string;
  taxRate?: number;
  notes?: string;
  items: Array<{ description: string; quantity: number; unitPrice: number }>;
}

export interface BankAccountDetails {
  id: string;
  label: string;
  currency: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  swiftCode?: string;
  iban?: string;
  sortCode?: string;
  routingNumber?: string;
  notes?: string;
}

export interface PaymentSettings {
  bankAccounts: BankAccountDetails[];
  instructions?: string;
}

export interface PaymentReport {
  reference: string;
  amount?: number;
  paidOn?: string;
  proofUrl?: string;
  evidenceNote?: string;
}

export type PaymentDecision = 'FULL' | 'PARTIAL' | 'REJECT';

/** Reads the API's error message so users see why something failed. */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: { ...getAuthHeaders(), ...(init.headers || {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    const err = new Error(message || `Request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

async function downloadBlob(path: string): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error(`Could not download the PDF (${res.status}). Please try again.`);
  return res.blob();
}

/** Money amounts arrive as strings (Decimal); this keeps maths in one place. */
export function balanceDue(invoice: Pick<InvoiceRecord, 'totalAmount' | 'amountPaid'>): number {
  return Math.max(0, Math.round((Number(invoice.totalAmount) - Number(invoice.amountPaid)) * 100) / 100);
}

export function formatMoney(amount: string | number, currency: string): string {
  const value = Number(amount) || 0;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

// ---- Client ----

export async function fetchProjectInvoices(projectId: string): Promise<InvoiceRecord[]> {
  try {
    return await request<InvoiceRecord[]>(`/api/projects/${encodeURIComponent(projectId)}/invoices`);
  } catch (err: any) {
    // 404 means this member isn't the project's billing contact.
    if (err.status === 404) throw new Error('NOT_BILLING_CONTACT');
    throw err;
  }
}

export function fetchInvoiceDetail(projectId: string, invoiceId: string): Promise<InvoiceRecord> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/invoices/${encodeURIComponent(invoiceId)}`);
}

export async function downloadInvoicePdf(projectId: string, invoiceId: string, invoiceNumber?: string): Promise<void> {
  const blob = await downloadBlob(`/api/projects/${encodeURIComponent(projectId)}/invoices/${encodeURIComponent(invoiceId)}/pdf`);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber || 'INVOICE'}.pdf`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export function submitPaymentEvidence(projectId: string, invoiceId: string, report: PaymentReport): Promise<PaymentRecord> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/invoices/${encodeURIComponent(invoiceId)}/payment-evidence`, {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export function fetchPaymentSettings(): Promise<PaymentSettings> {
  return request('/api/settings/payment');
}

// ---- Owner ----

export function fetchOwnerLedger(filters?: { status?: string; projectId?: string; clientId?: string }): Promise<InvoiceRecord[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set('status', filters.status);
  if (filters?.projectId) params.set('projectId', filters.projectId);
  if (filters?.clientId) params.set('clientId', filters.clientId);
  const qs = params.toString();
  return request(`/api/admin/invoices${qs ? `?${qs}` : ''}`);
}

export function createDraftInvoice(payload: CreateInvoicePayload): Promise<InvoiceRecord> {
  return request('/api/admin/invoices', { method: 'POST', body: JSON.stringify(payload) });
}

export function issueInvoice(invoiceId: string, notes?: string): Promise<InvoiceRecord> {
  return request(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/issue`, {
    method: 'POST',
    body: JSON.stringify(notes ? { notes } : {}),
  });
}

export function recordOwnerPayment(
  invoiceId: string,
  payload: { amount: number; currency?: string; method?: string; reference?: string; evidenceNote?: string },
): Promise<InvoiceRecord> {
  return request(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/payments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function reviewOwnerPayment(
  invoiceId: string,
  paymentId: string,
  payload: { decision: PaymentDecision; amount?: number; note?: string },
): Promise<InvoiceRecord> {
  return request(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/payments/${encodeURIComponent(paymentId)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelInvoice(invoiceId: string, reason: string): Promise<InvoiceRecord> {
  return request(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function previewOwnerInvoicePdf(invoiceId: string): Promise<void> {
  const blob = await downloadBlob(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/pdf`);
  window.open(window.URL.createObjectURL(blob), '_blank', 'noopener');
}

export function fetchOwnerPaymentSettings(): Promise<PaymentSettings> {
  return request('/api/admin/settings/payment');
}

export function saveOwnerPaymentSettings(settings: PaymentSettings): Promise<PaymentSettings> {
  return request('/api/admin/settings/payment', { method: 'PUT', body: JSON.stringify(settings) });
}
