import React, { useEffect, useState } from 'react';
import { PageHeader } from '../../../components/ui/PageHeader';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { fetchOwnerPaymentSettings, saveOwnerPaymentSettings } from '../../../services/invoices-api';
import type { BankAccountDetails, PaymentSettings } from '../../../services/invoices-api';
import { EmailDeliveryCard } from '../components/EmailDeliveryCard';
import { CheckCircle2, CreditCard, Landmark, Plus, Trash2 } from 'lucide-react';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

const blankAccount = (n: number): BankAccountDetails => ({
  id: `acct_${Date.now()}_${n}`,
  label: n === 0 ? 'Naira account' : 'USD account',
  currency: n === 0 ? 'NGN' : 'USD',
  bankName: '',
  accountName: 'Oderinde Stephen',
  accountNumber: '',
});

const FIELDS: Array<{ key: keyof BankAccountDetails; label: string; placeholder?: string; required?: boolean; wide?: boolean }> = [
  { key: 'label', label: 'Label', placeholder: 'Naira account', required: true },
  { key: 'currency', label: 'Currency', placeholder: 'NGN', required: true },
  { key: 'bankName', label: 'Bank name', required: true },
  { key: 'accountName', label: 'Account name', required: true },
  { key: 'accountNumber', label: 'Account number', required: true },
  { key: 'swiftCode', label: 'SWIFT / BIC (international)' },
  { key: 'iban', label: 'IBAN' },
  { key: 'sortCode', label: 'Sort code' },
  { key: 'routingNumber', label: 'Routing number' },
  { key: 'notes', label: 'Note for this account', placeholder: 'e.g. For transfers from outside Nigeria', wide: true },
];

export const OwnerPaymentSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchOwnerPaymentSettings()
      .then(setSettings)
      .catch((e) => setError(e.message || 'Could not load payment settings.'));
  }, []);

  const update = (i: number, key: keyof BankAccountDetails, value: string) => {
    setSaved(false);
    setSettings((s) => s && { ...s, bankAccounts: s.bankAccounts.map((a, idx) => (idx === i ? { ...a, [key]: value } : a)) });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      setSettings(await saveOwnerPaymentSettings(settings));
      setSaved(true);
    } catch (err: any) {
      setError(err.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-left max-w-4xl">
      <PageHeader
        eyebrow="Business"
        title="Portal"
        highlight="settings"
        description="Your bank details for direct transfers, and the emails the portal sends."
      />

      {!settings && !error ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <form onSubmit={save} className="space-y-5">
          {(settings?.bankAccounts || []).map((acc, i) => (
            <Card key={acc.id} className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary-link)] flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-semibold text-[var(--text)]">{acc.label || `Account ${i + 1}`}</h2>
                <button
                  type="button"
                  onClick={() => setSettings((s) => s && { ...s, bankAccounts: s.bankAccounts.filter((_, idx) => idx !== i) })}
                  className="ml-auto inline-flex items-center gap-1 text-xs text-[var(--muted-text)] hover:text-[var(--danger-text)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FIELDS.map((f) => (
                  <label key={f.key} className={`block ${f.wide ? 'sm:col-span-2' : ''}`}>
                    <span className="text-xs font-medium text-[var(--muted-text)]">
                      {f.label}
                      {f.required && ' *'}
                    </span>
                    <input
                      value={(acc[f.key] as string) || ''}
                      onChange={(e) => update(i, f.key, e.target.value)}
                      placeholder={f.placeholder}
                      required={f.required}
                      maxLength={f.key === 'notes' ? 500 : 120}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                ))}
              </div>
            </Card>
          ))}

          {(settings?.bankAccounts.length || 0) < 6 && (
            <Button
              type="button"
              variant="outline"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setSettings((s) => s && { ...s, bankAccounts: [...s.bankAccounts, blankAccount(s.bankAccounts.length)] })}
            >
              Add bank account
            </Button>
          )}

          <Card className="p-5 space-y-2">
            <label className="block">
              <span className="text-xs font-medium text-[var(--muted-text)]">Instructions shown to clients (optional)</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={settings?.instructions || ''}
                onChange={(e) => {
                  setSaved(false);
                  setSettings((s) => s && { ...s, instructions: e.target.value });
                }}
                placeholder="Please use the invoice number as your transfer reference."
                className={`${inputClass} mt-1 resize-none`}
              />
            </label>
          </Card>

          <Card className="p-5 flex items-start gap-3 bg-[var(--surface-raised)]">
            <CreditCard className="w-5 h-5 text-[var(--muted-text)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--muted-text)]">
              Card payments (Stripe) can be added later. Direct transfer will stay available as an option alongside it.
            </p>
          </Card>

          {error && <p className="text-sm text-[var(--danger-text)]">{error}</p>}
          <div className="flex items-center gap-3">
            <Button type="submit" variant="primary" isLoading={saving}>
              Save payment details
            </Button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs text-[#2fb36f]">
                <CheckCircle2 className="w-4 h-4" /> Saved — clients will see these details
              </span>
            )}
          </div>
        </form>
      )}
      <EmailDeliveryCard />
    </div>
  );
};
