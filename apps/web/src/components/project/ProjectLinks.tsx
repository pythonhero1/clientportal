import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { useCurrentUser } from '../../services/session';
import { addProjectLink, categoryLabel, fetchProjectLinks, LINK_CATEGORIES, removeProjectLink } from '../../services/links-api';
import type { ProjectLink } from '../../services/links-api';
import { ArrowUpRight, FolderOpen, Link2, Plus, Trash2, X } from 'lucide-react';

interface ProjectLinksProps {
  projectId: string;
  /** Stephen's view: can remove any link and uses the admin routes. */
  admin?: boolean;
  title?: string;
  description?: string;
}

const inputClass =
  'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';

const PROVIDER_TINT: Record<string, string> = {
  'Google Drive': 'bg-[#e8f0fe] text-[#1a73e8]',
  Dropbox: 'bg-[#e5f0ff] text-[#0061fe]',
  OneDrive: 'bg-[#e6f2fb] text-[#0364b8]',
  WeTransfer: 'bg-[#eef3ff] text-[#409fff]',
  Figma: 'bg-[#f3eefe] text-[#7a4cff]',
};

/** Files shared as links: they stay on Google Drive, Dropbox, OneDrive, etc. */
export const ProjectLinks: React.FC<ProjectLinksProps> = ({
  projectId,
  admin = false,
  title = 'Project files & links',
  description = 'Share files from Google Drive, Dropbox, OneDrive, WeTransfer or any other drive. Paste a link that anyone with access can open.',
}) => {
  const me = useCurrentUser();
  const [links, setLinks] = useState<ProjectLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', driveUrl: '', category: 'CONTENT', sharedStatusNote: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    fetchProjectLinks(projectId)
      .then(setLinks)
      .catch((e) => {
        setLinks([]);
        setError(e.message);
      });
  }, [projectId]);

  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^https:\/\//i.test(form.driveUrl.trim())) return setFormError('Paste the full link, starting with https://');
    setSaving(true);
    setFormError(null);
    try {
      await addProjectLink(
        projectId,
        { ...form, title: form.title.trim(), driveUrl: form.driveUrl.trim(), sharedStatusNote: form.sharedStatusNote.trim() || undefined },
        admin,
      );
      setForm({ title: '', driveUrl: '', category: 'CONTENT', sharedStatusNote: '' });
      setAdding(false);
      load();
    } catch (err: any) {
      setFormError(err.message || 'Could not add the link.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (link: ProjectLink) => {
    if (!confirm(`Remove “${link.title}”? The file itself stays on ${link.provider || 'the drive'}.`)) return;
    try {
      await removeProjectLink(projectId, link.id, admin);
      load();
    } catch (err: any) {
      alert(err.message || 'Could not remove the link.');
    }
  };

  const canRemove = (link: ProjectLink) => admin || (!!me && link.createdById === me.id);

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)] text-left">
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
            <FolderOpen className="w-4.5 h-4.5 text-[var(--primary-link)]" /> {title}
          </h2>
          <p className="text-xs text-[var(--muted-text)] mt-1 max-w-xl">{description}</p>
        </div>
        {!adding && (
          <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAdding(true)}>
            Add a link
          </Button>
        )}
      </div>

      {adding && (
        <form onSubmit={submit} className="mb-4 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--text)]">Share a file or folder</span>
            <button type="button" onClick={() => setAdding(false)} aria-label="Cancel" className="p-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Link</span>
            <input
              type="url"
              required
              autoFocus
              value={form.driveUrl}
              onChange={(e) => setForm({ ...form, driveUrl: e.target.value })}
              placeholder="https://drive.google.com/drive/folders/…"
              className={`${inputClass} mt-1`}
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[var(--muted-text)]">Name</span>
              <input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Logo files" className={`${inputClass} mt-1`} />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--muted-text)]">Type</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`${inputClass} mt-1`}>
                {LINK_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-[var(--muted-text)]">Note (optional)</span>
            <input maxLength={500} value={form.sharedStatusNote} onChange={(e) => setForm({ ...form, sharedStatusNote: e.target.value })} placeholder="What’s inside, or what to look at" className={`${inputClass} mt-1`} />
          </label>
          <p className="text-[11px] text-[var(--muted-text)]">
            Tip: set sharing to “Anyone with the link can view”, or share it with stephenoderinde@gmail.com.
          </p>
          {formError && <p className="text-xs text-[var(--danger-text)]">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary" isLoading={saving}>
              Share link
            </Button>
          </div>
        </form>
      )}

      {links === null ? (
        <div className="py-8 flex justify-center">
          <Spinner size="md" />
        </div>
      ) : error ? (
        <p className="text-xs text-[var(--danger-text)]">{error}</p>
      ) : links.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center">
          <Link2 className="w-6 h-6 text-[var(--muted-text)] mx-auto mb-2" />
          <p className="text-sm text-[var(--text)] font-medium">No files shared yet</p>
          <p className="text-xs text-[var(--muted-text)] mt-1">Upload your files to a drive, then add the link here so everything stays in one place.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {links.map((link) => (
            <li key={link.id} className="group flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 hover:border-[var(--border-strong)] transition-colors">
              <span className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold ${PROVIDER_TINT[link.provider || ''] || 'bg-[var(--surface)] text-[var(--muted-text)] border border-[var(--border)]'}`}>
                {link.provider || 'Link'}
              </span>
              <a href={link.driveUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
                <span className="text-sm font-semibold text-[var(--text)] truncate block group-hover:text-[var(--primary-link)]">{link.title}</span>
                <span className="text-[11px] text-[var(--muted-text)] truncate block">
                  {categoryLabel(link.category)}
                  {link.addedBy ? ` · added by ${link.addedBy.role === 'Owner' ? 'Stephen' : link.addedBy.name || 'client'}` : ''} ·{' '}
                  {new Date(link.createdAt).toLocaleDateString()}
                  {link.sharedStatusNote ? ` · ${link.sharedStatusNote}` : ''}
                </span>
              </a>
              <a href={link.driveUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${link.title}`} className="p-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--text)]">
                <ArrowUpRight className="w-4 h-4" />
              </a>
              {canRemove(link) && (
                <button type="button" onClick={() => remove(link)} aria-label={`Remove ${link.title}`} className="p-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--danger-text)] cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
