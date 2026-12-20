import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Mail, Send } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { type EmailStatus, fetchEmailStatus, sendTestEmail } from '../../../services/settings-api';

/** Shows whether portal emails are switched on and lets the admin send themselves a test. */
export const EmailDeliveryCard: React.FC = () => {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; error?: string } | null>(null);

  useEffect(() => {
    fetchEmailStatus()
      .then(setStatus)
      .catch(() => setLoadError('Couldn’t check the email setup.'));
  }, []);

  const test = async () => {
    setSending(true);
    setResult(null);
    try {
      setResult(await sendTestEmail());
    } catch (err: any) {
      setResult({ ok: false, error: err?.message || 'The test didn’t run. Please try again.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 text-[var(--primary-link)] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[var(--text)]">Email delivery</h2>
            <p className="text-sm text-[var(--muted-text)]">
              Sign-up alerts, account approvals, messages and invoices are emailed through Resend.
            </p>
          </div>
        </div>
        {status && (
          <Badge variant={status.configured ? 'success' : 'warning'} size="sm">
            {status.configured ? 'On' : 'Off'}
          </Badge>
        )}
      </div>

      {loadError && <p className="text-sm text-[var(--danger-text)]">{loadError}</p>}
      {status && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs font-semibold text-[var(--muted-text)]">Sent from</dt>
            <dd className="text-[var(--text)] break-all">{status.from || 'Not set (EMAIL_FROM)'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[var(--muted-text)]">Replies go to</dt>
            <dd className="text-[var(--text)] break-all">{status.replyTo || 'The sending address'}</dd>
          </div>
        </dl>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={test} isLoading={sending} leftIcon={<Send className="w-4 h-4" />}>
          Send me a test email
        </Button>
        {result?.ok && (
          <span className="inline-flex items-center gap-1.5 text-sm text-[var(--success-text)]" role="status">
            <CheckCircle2 className="w-4 h-4" /> Sent. Check your inbox (and spam) in a minute.
          </span>
        )}
      </div>
      {result && !result.ok && (
        <p className="flex items-start gap-2 text-sm text-[var(--danger-text)] break-words" role="alert">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {result.error}
        </p>
      )}
    </Card>
  );
};
