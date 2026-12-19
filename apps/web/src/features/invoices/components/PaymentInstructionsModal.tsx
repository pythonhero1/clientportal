import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { balanceDue, fetchPaymentSettings, formatMoney } from '../../../services/invoices-api';
import type { BankAccountDetails, InvoiceRecord, PaymentSettings } from '../../../services/invoices-api';
import { Check, Copy, Landmark, MessageSquare } from 'lucide-react';

interface PaymentInstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
  /** Opens the "I've made a payment" form. */
  onReportPayment?: () => void;
}

const FIELD_LABELS: Array<[keyof BankAccountDetails, string]> = [
  ['bankName', 'Bank'],
  ['accountName', 'Account name'],
  ['accountNumber', 'Account number'],
  ['sortCode', 'Sort code'],
  ['routingNumber', 'Routing number'],
  ['iban', 'IBAN'],
  ['swiftCode', 'SWIFT / BIC'],
];

/** Sorts accounts so the one in the invoice's currency comes first. */
export function orderAccounts(accounts: BankAccountDetails[], currency?: string): BankAccountDetails[] {
  if (!currency) return accounts;
  return [...accounts].sort((a, b) => Number(b.currency === currency) - Number(a.currency === currency));
}

const CopyRow: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the value is still visible to copy by hand */
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <span className="text-[11px] font-medium text-[var(--muted-text)] block">{label}</span>
        <span className={`text-sm text-[var(--text)] break-all ${strong ? 'font-semibold' : 'font-medium'}`}>{value}</span>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)] cursor-pointer"
      >
        {copied ? <Check className="w-3 h-3 text-[#2fb36f]" /> : <Copy className="w-3 h-3" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
};

export const PaymentInstructionsModal: React.FC<PaymentInstructionsModalProps> = ({ isOpen, onClose, invoice, onReportPayment }) => {
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    setError(null);
    fetchPaymentSettings()
      .then((s) => alive && setSettings(s))
      .catch((e) => alive && setError(e.message || 'Could not load payment details.'));
    return () => {
      alive = false;
    };
  }, [isOpen]);

  const accounts = orderAccounts(settings?.bankAccounts || [], invoice?.currency);
  const due = invoice ? balanceDue(invoice) : 0;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(o) => !o && onClose()}
      title="Pay by bank transfer"
      description="Transfer directly to Stephen’s account, then let him know so he can confirm it."
      className="w-[calc(100%-1.5rem)] max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
    >
      <div className="space-y-4 text-left">
        {invoice && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3">
              <span className="text-[11px] text-[var(--muted-text)] block">Amount due</span>
              <span className="text-lg font-semibold text-[var(--text)]">{formatMoney(due, invoice.currency)}</span>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3">
              <span className="text-[11px] text-[var(--muted-text)] block">Use this reference</span>
              <span className="text-lg font-semibold text-[var(--text)]">{invoice.invoiceNumber || '—'}</span>
            </div>
          </div>
        )}

        {error ? (
          <p className="text-sm text-[var(--danger-text)]">{error}</p>
        ) : !settings ? (
          <div className="py-10 flex justify-center">
            <Spinner size="md" />
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center space-y-3">
            <p className="text-sm text-[var(--text)] font-medium">Bank details aren’t available here yet.</p>
            <p className="text-xs text-[var(--muted-text)]">Message Stephen and he’ll send you the account to pay into.</p>
            <Link to="/messages" onClick={onClose} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-link)]">
              <MessageSquare className="w-3.5 h-3.5" /> Message Stephen
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {accounts.map((acc) => (
              <div key={acc.id} className="rounded-2xl border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary-link)] flex items-center justify-center">
                    <Landmark className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--text)]">{acc.label}</span>
                  <span className="ml-auto text-[11px] font-semibold rounded-full bg-[var(--surface-raised)] border border-[var(--border)] px-2 py-0.5">
                    {acc.currency}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {FIELD_LABELS.filter(([k]) => acc[k]).map(([k, label]) => (
                    <CopyRow key={k} label={label} value={String(acc[k])} strong={k === 'accountNumber'} />
                  ))}
                </div>
                {acc.notes && <p className="text-xs text-[var(--muted-text)] mt-2">{acc.notes}</p>}
              </div>
            ))}
            {settings.instructions && (
              <p className="text-xs text-[var(--muted-text)] leading-relaxed whitespace-pre-line">{settings.instructions}</p>
            )}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {onReportPayment && invoice && due > 0 && (
            <Button variant="primary" onClick={onReportPayment}>
              I’ve made the payment
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
};
