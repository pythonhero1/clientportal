import React, { useCallback, useEffect, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { balanceDue, fetchOwnerLedger, formatMoney, reviewOwnerPayment } from '../../../services/invoices-api';
import type { InvoiceRecord, PaymentDecision, PaymentRecord } from '../../../services/invoices-api';
import { BellRing, ExternalLink } from 'lucide-react';

interface PendingItem {
  invoice: InvoiceRecord;
  payment: PaymentRecord;
}

interface PaymentReviewQueueProps {
  /** Change to reload (e.g. after the ledger refreshes). */
  refreshKey?: number;
  /** Called after a payment is approved or rejected so the ledger can refresh. */
  onReviewed?: () => void;
}

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

export function collectPending(invoices: InvoiceRecord[]): PendingItem[] {
  return invoices
    .flatMap((invoice) => (invoice.payments || []).filter((p) => p.status === 'PENDING').map((payment) => ({ invoice, payment })))
    .sort((a, b) => new Date(a.payment.createdAt).getTime() - new Date(b.payment.createdAt).getTime());
}

const ReviewDialog: React.FC<{ item: PendingItem | null; onClose: () => void; onDone: () => void }> = ({ item, onClose, onDone }) => {
  const [decision, setDecision] = useState<PaymentDecision>('FULL');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setDecision('FULL');
      setAmount(Number(item.payment.amount).toFixed(2));
      setNote('');
      setError(null);
    }
  }, [item]);

  if (!item) return null;
  const { invoice, payment } = item;
  const due = balanceDue(invoice);
  const cur = invoice.currency;

  const submit = async () => {
    const value = Number(amount);
    if (decision === 'PARTIAL') {
      if (!value || value <= 0) return setError('Enter the amount you received.');
      if (value > due + 0.001) return setError(`That’s more than the balance due (${formatMoney(due, cur)}).`);
    }
    setBusy(true);
    setError(null);
    try {
      await reviewOwnerPayment(invoice.id, payment.id, {
        decision,
        amount: decision === 'PARTIAL' ? Math.round(value * 100) / 100 : undefined,
        note: note.trim() || undefined,
      });
      onDone();
    } catch (e: any) {
      setError(e.message || 'Could not save your decision.');
    } finally {
      setBusy(false);
    }
  };

  const options: Array<{ value: PaymentDecision; title: string; text: string }> = [
    { value: 'FULL', title: 'Received in full', text: `Marks ${invoice.invoiceNumber} as paid (${formatMoney(due, cur)} balance cleared).` },
    { value: 'PARTIAL', title: 'Received part of it', text: 'Confirm only the amount that arrived; the rest stays due.' },
    { value: 'REJECT', title: 'Not received', text: 'Decline this report. The client is told it couldn’t be matched.' },
  ];

  return (
    <Dialog
      open={!!item}
      onOpenChange={(o) => !o && onClose()}
      title={`Review payment · ${invoice.invoiceNumber || 'invoice'}`}
      description={`${invoice.client?.name || invoice.client?.email || 'Client'} · ${invoice.project?.name || ''}`}
      className="w-[calc(100%-1.5rem)] max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
    >
      <div className="space-y-4 text-left">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
            <dt className="text-[11px] text-[var(--muted-text)]">Client says they sent</dt>
            <dd className="font-semibold text-[var(--text)]">{formatMoney(payment.amount, cur)}</dd>
          </div>
          <div className="rounded-xl bg-[var(--surface-raised)] border border-[var(--border)] p-3">
            <dt className="text-[11px] text-[var(--muted-text)]">Balance due</dt>
            <dd className="font-semibold text-[var(--text)]">{formatMoney(due, cur)}</dd>
          </div>
          <div className="col-span-2 text-xs text-[var(--muted-text)] space-y-1">
            <p>
              Reference: <strong className="text-[var(--text)]">{payment.reference || '—'}</strong> · Paid on{' '}
              {new Date(payment.paidOn || payment.createdAt).toLocaleDateString()}
            </p>
            {payment.evidenceNote && <p>Note: {payment.evidenceNote}</p>}
            {payment.proofUrl && (
              <a href={payment.proofUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--primary-link)] font-medium">
                Open receipt <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </dl>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-[var(--muted-text)] mb-1">What arrived in your account?</legend>
          {options.map((o) => (
            <label
              key={o.value}
              className={`flex gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                decision === o.value ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)] hover:bg-[var(--surface-raised)]'
              }`}
            >
              <input type="radio" name="decision" value={o.value} checked={decision === o.value} onChange={() => setDecision(o.value)} className="mt-1" />
              <span>
                <span className="text-sm font-semibold text-[var(--text)] block">{o.title}</span>
                <span className="text-xs text-[var(--muted-text)]">{o.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {decision === 'PARTIAL' && (
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Amount received ({cur})</span>
            <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
        )}
        <label className="block">
          <span className="text-xs font-medium text-[var(--muted-text)]">Note to client (optional)</span>
          <textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} mt-1 resize-none`} />
        </label>

        {error && <p className="text-xs text-[var(--danger-text)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={decision === 'REJECT' ? 'danger' : 'primary'} isLoading={busy} onClick={submit}>
            {decision === 'REJECT' ? 'Reject payment' : 'Confirm payment'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

/** Admin list of payments clients reported, waiting for Stephen to approve. */
export const PaymentReviewQueue: React.FC<PaymentReviewQueueProps> = ({ refreshKey, onReviewed }) => {
  const [items, setItems] = useState<PendingItem[]>([]);
  const [active, setActive] = useState<PendingItem | null>(null);

  const load = useCallback(() => {
    fetchOwnerLedger()
      .then((all) => setItems(collectPending(all)))
      .catch(() => setItems([]));
  }, []);

  useEffect(load, [load, refreshKey]);

  if (items.length === 0) return null;

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-3">
        <BellRing className="w-4 h-4 text-[var(--primary-link)]" />
        <h2 className="text-sm font-semibold text-[var(--text)]">
          {items.length} payment{items.length > 1 ? 's' : ''} to review
        </h2>
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.payment.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--text)]">
                {formatMoney(it.payment.amount, it.invoice.currency)} · {it.invoice.invoiceNumber}
              </p>
              <p className="text-xs text-[var(--muted-text)] truncate">
                {it.invoice.client?.name || it.invoice.client?.email} · ref {it.payment.reference || '—'} · reported{' '}
                {new Date(it.payment.createdAt).toLocaleDateString()}
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => setActive(it)}>
              Review
            </Button>
          </li>
        ))}
      </ul>
      <ReviewDialog
        item={active}
        onClose={() => setActive(null)}
        onDone={() => {
          setActive(null);
          load();
          onReviewed?.();
        }}
      />
    </section>
  );
};
