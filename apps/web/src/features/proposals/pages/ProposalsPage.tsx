import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileSignature, Loader2, XCircle } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { formatMoney } from '../../../services/invoices-api';
import {
  type Proposal,
  acceptProposal,
  declineProposal,
  depositAmount,
  fetchMyProposals,
  proposalStatusLabel,
} from '../../../services/proposals-api';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

const statusVariant = (s: Proposal['status']) => (s === 'ACCEPTED' ? 'success' : s === 'DECLINED' ? 'neutral' : 'warning');
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

const Section: React.FC<{ title: string; text?: string | null }> = ({ title, text }) =>
  text ? (
    <section>
      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-text)] mb-1.5">{title}</h3>
      <p className="text-sm leading-relaxed text-[var(--text)] whitespace-pre-wrap">{text}</p>
    </section>
  ) : null;

/** A single proposal, laid out like a document, with accept / decline for the client. */
export const ProposalDocument: React.FC<{ proposal: Proposal; onChange?: (p: Proposal) => void; readOnly?: boolean }> = ({
  proposal: p,
  onChange,
  readOnly,
}) => {
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = !!p.validUntil && new Date(p.validUntil).getTime() < Date.now();
  const deposit = depositAmount(p);

  const accept = async () => {
    if (name.trim().length < 3 || !agree) return setError('Type your full name and tick the box to accept.');
    setBusy(true);
    setError(null);
    try {
      onChange?.(await acceptProposal(p.id, name.trim()));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    setError(null);
    try {
      await declineProposal(p.id, reason.trim() || undefined);
      onChange?.({ ...p, status: 'DECLINED', declineReason: reason.trim() || null, respondedAt: new Date().toISOString() });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-6 md:p-8 border-b border-[var(--border)] bg-[var(--surface-raised)]/50">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge variant={statusVariant(p.status)} size="sm">{proposalStatusLabel[p.status]}</Badge>
          {p.project?.name && <span className="text-xs text-[var(--muted-text)]">{p.project.name}</span>}
        </div>
        <h2 className="text-[1.5rem] md:text-[1.75rem] font-semibold leading-tight tracking-tight text-[var(--text)]">{p.title}</h2>
        <p className="text-xs text-[var(--muted-text)] mt-2">
          {p.sentAt && <>Sent {fmtDate(p.sentAt)}</>}
          {p.validUntil && p.status === 'SENT' && <> · {expired ? 'Expired' : 'Valid until'} {fmtDate(p.validUntil)}</>}
        </p>
      </div>

      <div className="p-6 md:p-8 space-y-6">
        <Section title="Overview" text={p.summary} />
        <Section title="What’s included" text={p.scope} />
        <Section title="Timeline" text={p.timeline} />

        <section>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">Investment</h3>
          <div className="rounded-2xl border border-[var(--border)] overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-[var(--border)]">
                {p.items.map((item, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3 text-[var(--text)]">{item.description}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--text)] whitespace-nowrap">{formatMoney(item.amount, p.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--surface-raised)]">
                <tr>
                  <td className="px-4 py-3 font-semibold text-[var(--text)]">Total</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[var(--text)]">{formatMoney(p.total, p.currency)}</td>
                </tr>
                {p.depositPercent > 0 && (
                  <tr>
                    <td className="px-4 pb-3 text-xs text-[var(--muted-text)]">{p.depositPercent >= 100 ? 'Due on acceptance' : `Deposit to start (${p.depositPercent}%)`}</td>
                    <td className="px-4 pb-3 text-right text-xs tabular-nums text-[var(--muted-text)]">{formatMoney(deposit, p.currency)}</td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        </section>

        <Section title="Terms" text={p.terms} />

        {p.status === 'ACCEPTED' && (
          <div className="rounded-2xl bg-[var(--success-bg)] p-4 flex gap-3">
            <CheckCircle2 className="w-5 h-5 text-[var(--success-text)] shrink-0 mt-0.5" />
            <div className="text-sm text-[var(--text)]">
              <p className="font-semibold">Accepted by {p.acceptedName} on {fmtDate(p.respondedAt)}</p>
              {p.depositInvoiceId ? (
                <p className="mt-1 text-[var(--muted-text)]">
                  Your deposit invoice is ready. <Link to="/invoices" className="font-semibold text-[var(--primary-link)] underline">Pay the deposit</Link> and work begins.
                </p>
              ) : (
                <p className="mt-1 text-[var(--muted-text)]">Stephen will send your deposit invoice shortly.</p>
              )}
            </div>
          </div>
        )}

        {p.status === 'DECLINED' && (
          <div className="rounded-2xl bg-[var(--surface-raised)] p-4 flex gap-3">
            <XCircle className="w-5 h-5 text-[var(--muted-text)] shrink-0 mt-0.5" />
            <div className="text-sm text-[var(--text)]">
              <p className="font-semibold">Declined on {fmtDate(p.respondedAt)}</p>
              {p.declineReason && <p className="mt-1 text-[var(--muted-text)]">“{p.declineReason}”</p>}
            </div>
          </div>
        )}

        {p.status === 'SENT' && !readOnly && (
          expired ? (
            <p className="rounded-2xl bg-[var(--warning-bg)] p-4 text-sm text-[var(--text)]">
              This proposal has expired. <Link to="/messages" className="font-semibold underline">Message Stephen</Link> for an updated one.
            </p>
          ) : (
            <div className="rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-5 space-y-4">
              {!declining ? (
                <>
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                      <FileSignature className="w-4.5 h-4.5 text-[var(--primary-link)]" /> Accept this proposal
                    </h3>
                    <p className="text-xs text-[var(--muted-text)] mt-1">
                      Typing your name works as your signature.{p.depositPercent > 0 && ` Your ${p.depositPercent >= 100 ? 'invoice' : 'deposit invoice'} (${formatMoney(deposit, p.currency)}) is sent straight away.`}
                    </p>
                  </div>
                  <label className="block">
                    <span className="text-xs font-semibold text-[var(--text)]">Your full name</span>
                    <input className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ada Johnson" maxLength={120} autoComplete="name" />
                  </label>
                  <label className="flex items-start gap-2.5 text-sm text-[var(--text)] cursor-pointer">
                    <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[var(--primary)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                    <span>I agree to this proposal, its price and its terms.</span>
                  </label>
                  {error && <p className="text-xs text-[var(--danger-text)]" role="alert">{error}</p>}
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" onClick={accept} disabled={busy} leftIcon={busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}>
                      Accept proposal
                    </Button>
                    <button type="button" onClick={() => setDeclining(true)} className="text-sm text-[var(--muted-text)] hover:text-[var(--text)] underline cursor-pointer">
                      Decline
                    </button>
                    <Link to="/messages" className="text-sm text-[var(--muted-text)] hover:text-[var(--text)] underline">Ask a question first</Link>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-base font-semibold text-[var(--text)]">Decline this proposal?</h3>
                  <textarea className={inputClass} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} placeholder="Optional: let Stephen know why, or what you’d change" />
                  {error && <p className="text-xs text-[var(--danger-text)]" role="alert">{error}</p>}
                  <div className="flex gap-2">
                    <Button variant="danger" onClick={decline} disabled={busy}>Decline proposal</Button>
                    <Button variant="ghost" onClick={() => setDeclining(false)}>Go back</Button>
                  </div>
                </>
              )}
            </div>
          )
        )}
      </div>
    </Card>
  );
};

export const ProposalsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selectedId = params.get('id');

  useEffect(() => {
    fetchMyProposals()
      .then(setProposals)
      .catch((e) => {
        setProposals([]);
        setError(e.message);
      });
  }, []);

  const selected = proposals?.find((p) => p.id === selectedId) ?? proposals?.[0];
  const replace = (p: Proposal) => setProposals((list) => (list ? list.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : list));

  return (
    <div className="space-y-6 text-left max-w-5xl mx-auto">
      <div>
        <p className="portal-pill mb-3">Proposals</p>
        <h1 className="text-[1.75rem] md:text-[2.125rem] font-semibold leading-[1.1] tracking-tight text-[var(--text)]">Your proposals</h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">Review what’s included, then accept when you’re ready to start.</p>
      </div>

      {proposals === null ? (
        <div className="py-16 flex justify-center text-[var(--muted-text)]"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : error ? (
        <p className="text-sm text-[var(--danger-text)]">{error}</p>
      ) : proposals.length === 0 ? (
        <Card className="p-10 text-center">
          <FileSignature className="w-8 h-8 mx-auto text-[var(--muted-text)] opacity-60" />
          <p className="font-semibold text-[var(--text)] mt-3">No proposals yet</p>
          <p className="text-sm text-[var(--muted-text)] mt-1">When Stephen sends you a proposal, it will appear here and you’ll get an email.</p>
        </Card>
      ) : (
        <div className={proposals.length > 1 ? 'grid gap-6 lg:grid-cols-[260px_1fr]' : ''}>
          {proposals.length > 1 && (
            <nav className="space-y-2" aria-label="Proposals">
              {proposals.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setParams({ id: p.id })}
                  className={`w-full text-left rounded-2xl border p-3 transition-colors cursor-pointer ${
                    selected?.id === p.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-raised)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--text)] line-clamp-2">{p.title}</p>
                  <p className="text-xs text-[var(--muted-text)] mt-1">
                    {proposalStatusLabel[p.status]} · {formatMoney(p.total, p.currency)}
                  </p>
                </button>
              ))}
            </nav>
          )}
          {selected && <ProposalDocument key={selected.id} proposal={selected} onChange={replace} />}
        </div>
      )}
    </div>
  );
};
