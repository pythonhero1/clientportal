import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Pencil, Plus, Trash2 } from 'lucide-react';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { type SavedReply, fetchSavedReplies, saveSavedReplies } from '../../../services/settings-api';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

/** Stephen's canned replies: pick one to drop it into the message box. */
export const SavedReplies: React.FC<{ onInsert: (text: string) => void }> = ({ onInsert }) => {
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<SavedReply[] | null>(null);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState<SavedReply[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && replies === null) fetchSavedReplies().then(setReplies).catch(() => setReplies([]));
  }, [open, replies]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const startManaging = () => {
    setDraft(replies?.length ? replies.map((r) => ({ ...r })) : [{ title: '', body: '' }]);
    setError(null);
    setOpen(false);
    setManaging(true);
  };

  const save = async () => {
    const cleaned = draft.filter((r) => r.title.trim() || r.body.trim());
    setSaving(true);
    setError(null);
    try {
      setReplies(await saveSavedReplies(cleaned));
      setManaging(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-10 h-10 shrink-0 flex items-center justify-center text-[var(--muted-text)] hover:text-[var(--primary)] hover:bg-[var(--primary-soft)] rounded-full transition-colors cursor-pointer"
        aria-label="Saved replies"
        aria-expanded={open}
        title="Saved replies"
      >
        <MessageSquareText className="w-4.5 h-4.5" />
      </button>

      {open && (
        <div className="absolute bottom-12 left-0 z-40 w-80 max-w-[85vw] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl">
          <p className="px-2 pt-1 pb-2 text-[0.625rem] font-bold uppercase tracking-[0.14em] text-[var(--muted-text)]">Saved replies</p>
          <div className="max-h-72 overflow-y-auto">
            {replies === null ? (
              <p className="px-2 py-3 text-xs text-[var(--muted-text)]">Loading…</p>
            ) : replies.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[var(--muted-text)]">No saved replies yet.</p>
            ) : (
              replies.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    onInsert(r.body);
                    setOpen(false);
                  }}
                  className="w-full text-left rounded-xl px-2 py-2 hover:bg-[var(--surface-raised)] cursor-pointer"
                >
                  <span className="block text-sm font-medium text-[var(--text)]">{r.title}</span>
                  <span className="block text-xs text-[var(--muted-text)] line-clamp-2">{r.body}</span>
                </button>
              ))
            )}
          </div>
          <button type="button" onClick={startManaging} className="mt-1 w-full flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold text-[var(--primary-link)] hover:bg-[var(--surface-raised)] cursor-pointer">
            <Pencil className="w-3.5 h-3.5" /> Manage saved replies
          </button>
        </div>
      )}

      <Dialog open={managing} onOpenChange={setManaging} title="Saved replies" description="Short answers you send often. Pick one from the message box to insert it, then edit before sending." className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="space-y-3">
          {draft.map((r, i) => (
            <div key={i} className="rounded-2xl border border-[var(--border)] p-3 space-y-2">
              <div className="flex gap-2">
                <input className={inputClass} placeholder="Title, e.g. Ready for review" maxLength={80} value={r.title} onChange={(e) => setDraft(draft.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <button type="button" aria-label={`Delete ${r.title || 'reply'}`} onClick={() => setDraft(draft.filter((_, j) => j !== i))} className="p-2 text-[var(--muted-text)] hover:text-[var(--danger-text)] cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea className={inputClass} rows={3} maxLength={2000} placeholder="The message" value={r.body} onChange={(e) => setDraft(draft.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
            </div>
          ))}
          {draft.length < 40 && (
            <button type="button" onClick={() => setDraft([...draft, { title: '', body: '' }])} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-link)] hover:underline cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add a reply
            </button>
          )}
          {error && <p className="text-xs text-[var(--danger-text)]">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setManaging(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save replies'}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
