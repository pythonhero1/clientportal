import React, { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { type ProjectBrief, PROJECT_TYPES, saveBrief } from '../../../services/getting-started-api';

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';
const labelClass = 'block text-xs font-semibold text-[var(--text)] mb-1.5';

interface Props {
  initial: ProjectBrief | null;
  onSaved: () => void;
  onCancel?: () => void;
}

/** The short brief a new client fills in so Stephen can prepare for the discovery call. */
export const ProjectBriefForm: React.FC<Props> = ({ initial, onSaved, onCancel }) => {
  const [projectType, setProjectType] = useState(initial?.projectType || '');
  const [goals, setGoals] = useState(initial?.goals || '');
  const [budget, setBudget] = useState(initial?.budget || '');
  const [timeline, setTimeline] = useState(initial?.timeline || '');
  const [currentWebsite, setCurrentWebsite] = useState(initial?.currentWebsite || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectType) return setError('Please choose what kind of project this is.');
    if (goals.trim().length < 20) return setError('Please tell Stephen a little more about what you need.');
    setSaving(true);
    setError('');
    try {
      await saveBrief({ projectType, goals, budget, timeline, currentWebsite });
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'That didn’t send. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <p className={labelClass}>What kind of project is it?</p>
        <div className="flex flex-wrap gap-2">
          {PROJECT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setProjectType(t)}
              aria-pressed={projectType === t}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                projectType === t
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="brief-goals" className={labelClass}>What do you need, and who is it for?</label>
        <textarea
          id="brief-goals"
          className={inputClass}
          rows={5}
          maxLength={3000}
          value={goals}
          onChange={(e) => setGoals(e.target.value)}
          placeholder="e.g. A website for my bakery so customers can see our menu and order cakes online. Our customers are mostly families in Lagos."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="brief-budget" className={labelClass}>Budget <span className="font-normal text-[var(--muted-text)]">(optional)</span></label>
          <input id="brief-budget" className={inputClass} maxLength={80} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. ₦800,000 or $1,500" />
        </div>
        <div>
          <label htmlFor="brief-timeline" className={labelClass}>When do you need it? <span className="font-normal text-[var(--muted-text)]">(optional)</span></label>
          <input id="brief-timeline" className={inputClass} maxLength={80} value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. By the end of March" />
        </div>
      </div>

      <div>
        <label htmlFor="brief-site" className={labelClass}>Current website <span className="font-normal text-[var(--muted-text)]">(optional)</span></label>
        <input id="brief-site" className={inputClass} maxLength={300} value={currentWebsite} onChange={(e) => setCurrentWebsite(e.target.value)} placeholder="e.g. mybusiness.com" />
      </div>

      {error && <p className="text-sm text-[var(--danger-text)]" role="alert">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving} leftIcon={saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}>
          {initial ? 'Update brief' : 'Send to Stephen'}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
};
