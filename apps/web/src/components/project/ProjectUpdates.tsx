import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ArrowRightCircle, HandHelping, Megaphone, Plus, Trash2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import {
  type ProjectUpdate,
  deleteProjectUpdate,
  fetchProjectUpdates,
  postProjectUpdate,
  relativeDay,
} from '../../services/updates-api';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

export const UpdateBody: React.FC<{ update: ProjectUpdate; compact?: boolean }> = ({ update, compact }) => (
  <div className={compact ? 'space-y-2' : 'space-y-3'}>
    {update.done && (
      <div className="flex gap-2.5">
        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[var(--success-text)]" />
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--muted-text)]">Done</p>
          <p className={`text-sm text-[var(--text)] whitespace-pre-wrap ${compact ? 'line-clamp-3' : ''}`}>{update.done}</p>
        </div>
      </div>
    )}
    {update.next && (
      <div className="flex gap-2.5">
        <ArrowRightCircle className="w-4 h-4 mt-0.5 shrink-0 text-[var(--primary-link)]" />
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--muted-text)]">Next</p>
          <p className={`text-sm text-[var(--text)] whitespace-pre-wrap ${compact ? 'line-clamp-3' : ''}`}>{update.next}</p>
        </div>
      </div>
    )}
    {update.needsFromClient && (
      <div className="flex gap-2.5 rounded-xl bg-[var(--warning-bg)] p-3">
        <HandHelping className="w-4 h-4 mt-0.5 shrink-0 text-[var(--warning-text)]" />
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--warning-text)]">Needed from you</p>
          <p className="text-sm text-[var(--text)] whitespace-pre-wrap">{update.needsFromClient}</p>
        </div>
      </div>
    )}
  </div>
);

interface ProjectUpdatesProps {
  projectId: string;
  /** Stephen's view: can post and delete updates. */
  admin?: boolean;
}

/** A project's progress updates, newest first. */
export const ProjectUpdates: React.FC<ProjectUpdatesProps> = ({ projectId, admin = false }) => {
  const [updates, setUpdates] = useState<ProjectUpdate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [form, setForm] = useState({ title: '', done: '', next: '', needsFromClient: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchProjectUpdates(projectId)
      .then((u) => {
        setUpdates(u);
        setError(null);
      })
      .catch((e) => {
        setUpdates([]);
        setError(e.message);
      });
  }, [projectId]);

  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return setFormError('Add a short title, like “Week 3: homepage design”.');
    if (!form.done.trim() && !form.next.trim() && !form.needsFromClient.trim()) {
      return setFormError('Fill in at least one of Done, Next or Needed from the client.');
    }
    setSaving(true);
    setFormError(null);
    try {
      await postProjectUpdate(projectId, form);
      setForm({ title: '', done: '', next: '', needsFromClient: '' });
      setWriting(false);
      load();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: ProjectUpdate) => {
    if (!window.confirm(`Delete the update “${u.title}”? The client will no longer see it.`)) return;
    try {
      await deleteProjectUpdate(projectId, u.id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const lastPosted = updates?.[0]?.createdAt;
  const daysSince = lastPosted ? Math.floor((Date.now() - new Date(lastPosted).getTime()) / 86400000) : null;

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)] text-left">
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
            <Megaphone className="w-4.5 h-4.5 text-[var(--primary-link)]" /> Progress updates
          </h2>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-xl">
            {admin
              ? daysSince === null
                ? 'No updates yet. A short weekly update keeps the client confident and saves back-and-forth.'
                : `Last update ${relativeDay(lastPosted!).toLowerCase()}.${daysSince >= 7 ? ' Time for a new one.' : ''} The client gets an email for each update.`
              : 'What Stephen has done, what’s next, and anything he needs from you.'}
          </p>
        </div>
        {admin && !writing && (
          <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setWriting(true)}>
            Post an update
          </Button>
        )}
      </div>

      {admin && writing && (
        <form onSubmit={submit} className="mb-4 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--text)]">New update</span>
            <button type="button" onClick={() => setWriting(false)} aria-label="Cancel" className="p-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <input className={inputClass} placeholder="Title, e.g. Week 3: homepage design" maxLength={140} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <textarea className={inputClass} rows={3} placeholder="Done: what you finished since the last update" maxLength={4000} value={form.done} onChange={(e) => setForm({ ...form, done: e.target.value })} />
          <textarea className={inputClass} rows={2} placeholder="Next: what you’re working on next" maxLength={4000} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
          <textarea className={inputClass} rows={2} placeholder="Needed from the client (optional): content, feedback, access…" maxLength={2000} value={form.needsFromClient} onChange={(e) => setForm({ ...form, needsFromClient: e.target.value })} />
          {formError && <p className="text-xs text-[var(--danger-text)]">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setWriting(false)}>Cancel</Button>
            <Button type="submit" size="sm" variant="primary" disabled={saving}>{saving ? 'Posting…' : 'Post and email client'}</Button>
          </div>
        </form>
      )}

      {updates === null ? (
        <div className="py-8 flex justify-center"><Spinner /></div>
      ) : error ? (
        <p className="text-sm text-[var(--danger-text)]">{error}</p>
      ) : updates.length === 0 ? (
        <p className="text-sm text-[var(--muted-text)] py-4">
          {admin ? 'Post the first update when you have progress to share.' : 'Stephen’s updates will appear here as work progresses.'}
        </p>
      ) : (
        <ol className="relative space-y-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[var(--border)]">
          {updates.map((u, i) => (
            <li key={u.id} className="relative pl-6">
              <span className={`absolute left-0 top-1.5 w-[11px] h-[11px] rounded-full border-2 border-[var(--surface)] ${i === 0 ? 'bg-[var(--primary)]' : 'bg-[var(--border-strong)]'}`} />
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">{u.title}</h3>
                  <p className="text-xs text-[var(--muted-text)]">{relativeDay(u.createdAt)}</p>
                </div>
                {admin && (
                  <button onClick={() => remove(u)} aria-label={`Delete update ${u.title}`} className="p-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--danger-text)] hover:bg-[var(--surface-raised)] cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <UpdateBody update={u} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};
