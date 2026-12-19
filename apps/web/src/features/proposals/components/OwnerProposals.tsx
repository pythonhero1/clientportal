import React, { useCallback, useEffect, useState } from 'react';
import { Eye, FileSignature, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Spinner } from '../../../components/ui/Spinner';
import { Dialog } from '../../../components/ui/Dialog';
import { formatMoney } from '../../../services/invoices-api';
import {
  type Proposal,
  type ProposalDraft,
  createProposal,
  deleteProposal,
  fetchProjectProposals,
  sendProposal,
  updateProposal,
} from '../../../services/proposals-api';
import { ProposalDocument } from '../pages/ProposalsPage';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

const STATUS: Record<Proposal['status'], { label: string; variant: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  DRAFT: { label: 'Draft', variant: 'neutral' },
  SENT: { label: 'Sent, waiting', variant: 'warning' },
  ACCEPTED: { label: 'Accepted', variant: 'success' },
  DECLINED: { label: 'Declined', variant: 'danger' },
};

type FormState = {
  title: string;
  summary: string;
  scope: string;
  timeline: string;
  terms: string;
  currency: string;
  depositPercent: string;
  validUntil: string;
  items: Array<{ description: string; amount: string }>;
};

const emptyForm = (): FormState => ({
  title: '',
  summary: '',
  scope: '',
  timeline: '',
  terms: 'A deposit is due to book your project in. The balance is due on completion, before launch.',
  currency: 'USD',
  depositPercent: '50',
  validUntil: '',
  items: [{ description: '', amount: '' }],
});

const toForm = (p: Proposal): FormState => ({
  title: p.title,
  summary: p.summary || '',
  scope: p.scope || '',
  timeline: p.timeline || '',
  terms: p.terms || '',
  currency: p.currency,
  depositPercent: String(p.depositPercent),
  validUntil: p.validUntil ? p.validUntil.slice(0, 10) : '',
  items: p.items.map((i) => ({ description: i.description, amount: String(i.amount) })),
});

export const OwnerProposals: React.FC<{ projectId: string }> = ({ projectId }) => {
  const [list, setList] = useState<Proposal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; form: FormState } | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Proposal | null>(null);

  const load = useCallback(() => {
    fetchProjectProposals(projectId)
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e) => {
        setList([]);
        setError(e.message);
      });
  }, [projectId]);

  useEffect(load, [load]);

  const total = editing ? editing.form.items.reduce((s, i) => s + (Number(i.amount) || 0), 0) : 0;
  const set = (patch: Partial<FormState>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const f = editing.form;
    const items = f.items.filter((i) => i.description.trim()).map((i) => ({ description: i.description.trim(), amount: Number(i.amount) || 0 }));
    if (!f.title.trim()) return setFormError('Add a title.');
    if (!items.length || items.reduce((s, i) => s + i.amount, 0) <= 0) return setFormError('Add at least one priced item.');
    const draft: ProposalDraft = {
      title: f.title.trim(),
      summary: f.summary,
      scope: f.scope,
      timeline: f.timeline,
      terms: f.terms,
      items,
      currency: f.currency.trim().toUpperCase() || 'USD',
      depositPercent: Math.min(100, Math.max(0, Math.round(Number(f.depositPercent) || 0))),
      validUntil: f.validUntil ? new Date(`${f.validUntil}T23:59:59`).toISOString() : undefined,
    };
    setSaving(true);
    setFormError(null);
    try {
      if (editing.id) await updateProposal(projectId, editing.id, draft);
      else await createProposal(projectId, draft);
      setEditing(null);
      load();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const send = async (p: Proposal) => {
    if (!window.confirm(`Send “${p.title}” to the client? They’ll get an email and can accept it in the portal.`)) return;
    try {
      await sendProposal(projectId, p.id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const remove = async (p: Proposal) => {
    if (!window.confirm(`Delete “${p.title}”?${p.status === 'SENT' ? ' The client will no longer see it.' : ''}`)) return;
    try {
      await deleteProposal(projectId, p.id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)] text-left">
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
            <FileSignature className="w-4.5 h-4.5 text-[var(--primary-link)]" /> Proposals
          </h2>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-xl">
            The client accepts by typing their name. Accepting issues the deposit invoice automatically.
          </p>
        </div>
        {!editing && (
          <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setEditing({ form: emptyForm() })}>
            New proposal
          </Button>
        )}
      </div>

      {editing && (
        <form onSubmit={save} className="mb-4 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--text)]">{editing.id ? 'Edit draft' : 'New proposal'}</span>
            <button type="button" onClick={() => setEditing(null)} aria-label="Cancel" className="p-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <input className={inputClass} placeholder="Title, e.g. Business website redesign" maxLength={160} value={editing.form.title} onChange={(e) => set({ title: e.target.value })} />
          <textarea className={inputClass} rows={2} placeholder="Overview: the goal in a sentence or two" maxLength={4000} value={editing.form.summary} onChange={(e) => set({ summary: e.target.value })} />
          <textarea className={inputClass} rows={4} placeholder={'What’s included (one per line)\nHome, About, Services and Contact pages\nMobile-friendly design\nBasic SEO setup'} maxLength={8000} value={editing.form.scope} onChange={(e) => set({ scope: e.target.value })} />
          <textarea className={inputClass} rows={2} placeholder="Timeline, e.g. About 4–5 weeks from kickoff" maxLength={4000} value={editing.form.timeline} onChange={(e) => set({ timeline: e.target.value })} />

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--text)]">Price</p>
            {editing.form.items.map((item, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Item, e.g. Design"
                  maxLength={300}
                  value={item.description}
                  onChange={(e) => set({ items: editing.form.items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })}
                />
                <input
                  className={`${inputClass} !w-36 shrink-0 text-right`}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={item.amount}
                  onChange={(e) => set({ items: editing.form.items.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) })}
                />
                {editing.form.items.length > 1 && (
                  <button type="button" aria-label="Remove item" onClick={() => set({ items: editing.form.items.filter((_, j) => j !== i) })} className="p-2 text-[var(--muted-text)] hover:text-[var(--danger-text)] cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => set({ items: [...editing.form.items, { description: '', amount: '' }] })} className="text-xs font-semibold text-[var(--primary-link)] hover:underline cursor-pointer">
              + Add item
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-semibold text-[var(--text)]">Currency</span>
              <input className={`${inputClass} mt-1 uppercase`} maxLength={3} value={editing.form.currency} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[var(--text)]">Deposit (%)</span>
              <input className={`${inputClass} mt-1`} type="number" min="0" max="100" value={editing.form.depositPercent} onChange={(e) => set({ depositPercent: e.target.value })} />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[var(--text)]">Valid until (optional)</span>
              <input className={`${inputClass} mt-1`} type="date" value={editing.form.validUntil} onChange={(e) => set({ validUntil: e.target.value })} />
            </label>
          </div>
          <textarea className={inputClass} rows={2} placeholder="Terms" maxLength={4000} value={editing.form.terms} onChange={(e) => set({ terms: e.target.value })} />

          <p className="text-sm text-[var(--text)]">
            Total <strong>{formatMoney(total, editing.form.currency || 'USD')}</strong>
            {Number(editing.form.depositPercent) > 0 && (
              <span className="text-[var(--muted-text)]"> · deposit {formatMoney(Math.round(total * Number(editing.form.depositPercent)) / 100, editing.form.currency || 'USD')}</span>
            )}
          </p>
          {formError && <p className="text-xs text-[var(--danger-text)]">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" size="sm" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save draft'}</Button>
          </div>
        </form>
      )}

      {list === null ? (
        <div className="py-6 flex justify-center"><Spinner /></div>
      ) : error && !list.length ? (
        <p className="text-sm text-[var(--danger-text)]">{error}</p>
      ) : list.length === 0 ? (
        !editing && <p className="text-sm text-[var(--muted-text)] py-2">No proposals yet.</p>
      ) : (
        <ul className="space-y-2">
          {error && <li className="text-sm text-[var(--danger-text)]">{error}</li>}
          {list.map((p) => (
            <li key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)]/50 p-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--text)]">{p.title}</span>
                  <Badge variant={STATUS[p.status].variant} size="sm">{STATUS[p.status].label}</Badge>
                </div>
                <p className="text-xs text-[var(--muted-text)] mt-0.5">
                  {formatMoney(p.total, p.currency)}
                  {p.depositPercent > 0 && ` · ${p.depositPercent}% deposit`}
                  {p.status === 'ACCEPTED' && p.acceptedName && ` · accepted by ${p.acceptedName}`}
                  {p.status === 'ACCEPTED' && !p.depositInvoiceId && p.depositPercent > 0 && ' · create the deposit invoice in Billing'}
                  {p.status === 'DECLINED' && p.declineReason && ` · “${p.declineReason}”`}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button size="sm" variant="ghost" leftIcon={<Eye className="w-4 h-4" />} onClick={() => setPreview(p)}>View</Button>
                {p.status === 'DRAFT' && (
                  <Button size="sm" variant="ghost" leftIcon={<Pencil className="w-4 h-4" />} onClick={() => setEditing({ id: p.id, form: toForm(p) })}>Edit</Button>
                )}
                {(p.status === 'DRAFT' || p.status === 'SENT') && (
                  <Button size="sm" variant={p.status === 'DRAFT' ? 'primary' : 'ghost'} leftIcon={<Send className="w-4 h-4" />} onClick={() => send(p)}>
                    {p.status === 'DRAFT' ? 'Send' : 'Resend'}
                  </Button>
                )}
                {p.status !== 'ACCEPTED' && (
                  <button onClick={() => remove(p)} aria-label={`Delete ${p.title}`} className="p-2 rounded-lg text-[var(--muted-text)] hover:text-[var(--danger-text)] hover:bg-[var(--surface-raised)] cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)} title="Proposal preview" description="This is what the client sees." className="max-w-3xl max-h-[90vh] overflow-y-auto">
        {preview && <ProposalDocument proposal={preview} readOnly />}
      </Dialog>
    </section>
  );
};
