import React, { useEffect, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { balanceDue, formatMoney, submitPaymentEvidence } from '../../../services/invoices-api';
import type { InvoiceRecord } from '../../../services/invoices-api';
import { CheckCircle2 } from 'lucide-react';

interface SubmitPaymentProofModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
  onSubmitted: () => void;
}

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

const today = () => new Date().toISOString().slice(0, 10);

export const SubmitPaymentProofModal: React.FC<SubmitPaymentProofModalProps> = ({ isOpen, onClose, invoice, onSubmitted }) => {
  const due = invoice ? balanceDue(invoice) : 0;
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [reference, setReference] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAmount(due ? due.toFixed(2) : '');
      setPaidOn(today());
      setReference('');
      setProofUrl('');
      setNote('');
      setError(null);
      setDone(false);
    }
  }, [isOpen, due]);

  if (!invoice) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!reference.trim()) return setError('Enter the transfer reference or narration you used.');
    if (!value || value <= 0) return setError('Enter the amount you sent.');
    if (value > due + 0.001) return setError(`That’s more than the balance due (${formatMoney(due, invoice.currency)}).`);
    if (proofUrl && !/^https:\/\//i.test(proofUrl.trim())) return setError('The receipt link should start with https://');

    setSubmitting(true);
    setError(null);
    try {
      await submitPaymentEvidence(invoice.projectId, invoice.id, {
        reference: reference.trim(),
        amount: Math.round(value * 100) / 100,
        paidOn,
        proofUrl: proofUrl.trim() || undefined,
        evidenceNote: note.trim() || undefined,
      });
      setDone(true);
      onSubmitted();
    } catch (err: any) {
      setError(err.message || 'Could not send your payment details. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(o) => !o && onClose()}
      title="Tell Stephen you’ve paid"
      description={`${invoice.invoiceNumber || 'Invoice'} · balance ${formatMoney(due, invoice.currency)}`}
      className="w-[calc(100%-1.5rem)] max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
    >
      {done ? (
        <div className="text-center py-6 space-y-3">
          <CheckCircle2 className="w-12 h-12 text-[#2fb36f] mx-auto" />
          <h3 className="text-base font-semibold text-[var(--text)]">Thanks, payment details sent</h3>
          <p className="text-sm text-[var(--muted-text)]">
            Stephen will check his account and confirm. You’ll get a notification when it’s approved.
          </p>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5 text-left">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[var(--muted-text)]">Amount sent ({invoice.currency})</span>
              <input type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} mt-1`} required />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--muted-text)]">Date paid</span>
              <input type="date" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} className={`${inputClass} mt-1`} required />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Transfer reference / narration</span>
            <input value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} placeholder={invoice.invoiceNumber || 'e.g. TRX-12345'} className={`${inputClass} mt-1`} required />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Receipt link (optional)</span>
            <input type="url" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="https://drive.google.com/…" className={`${inputClass} mt-1`} />
            <span className="text-[11px] text-[var(--muted-text)]">Upload the receipt to Google Drive, Dropbox or OneDrive and paste a shareable link.</span>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Note (optional)</span>
            <textarea value={note} maxLength={1000} rows={2} onChange={(e) => setNote(e.target.value)} className={`${inputClass} mt-1 resize-none`} />
          </label>
          {error && <p className="text-xs text-[var(--danger-text)]">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Send to Stephen
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};
