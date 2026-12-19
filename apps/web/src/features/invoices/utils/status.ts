import type { InvoiceRecord, PaymentRecord } from '../../../services/invoices-api';

type Variant = 'success' | 'warning' | 'danger' | 'neutral' | 'accent';

export function hasPendingPayment(inv: Pick<InvoiceRecord, 'payments'>): boolean {
  return (inv.payments || []).some((p) => p.status === 'PENDING');
}

/** Human status for an invoice, e.g. "Payment under review" while Stephen checks a transfer. */
export function invoiceStatus(inv: InvoiceRecord): { label: string; variant: Variant } {
  const overdue = inv.status !== 'PAID' && inv.status !== 'CANCELLED' && inv.status !== 'DRAFT' && new Date(inv.dueDate).getTime() < Date.now();
  if (inv.status === 'PAID') return { label: 'Paid', variant: 'success' };
  if (inv.status === 'CANCELLED') return { label: 'Cancelled', variant: 'neutral' };
  if (inv.status === 'DRAFT') return { label: 'Draft', variant: 'neutral' };
  if (hasPendingPayment(inv)) return { label: 'Payment under review', variant: 'accent' };
  if (inv.status === 'PARTIALLY_PAID') return { label: overdue ? 'Part paid · overdue' : 'Part paid', variant: 'warning' };
  if (overdue || inv.status === 'OVERDUE') return { label: 'Overdue', variant: 'danger' };
  return { label: 'Awaiting payment', variant: 'neutral' };
}

export function paymentStatus(p: PaymentRecord): { label: string; variant: Variant } {
  if (p.status === 'CONFIRMED') return { label: 'Confirmed', variant: 'success' };
  if (p.status === 'REJECTED') return { label: 'Not confirmed', variant: 'danger' };
  return { label: 'Under review', variant: 'accent' };
}
