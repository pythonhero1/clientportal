import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, FolderKanban, Search, Zap, FileText } from 'lucide-react';
import { fetchOwnerProjects, fetchProjects } from '../services/projects-api';

export interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  to: string;
  group: 'Go to' | 'Actions' | 'Projects';
  keywords?: string;
}

const CLIENT_PAGES: PaletteItem[] = [
  { id: 'p-overview', label: 'Overview', to: '/overview', group: 'Go to', keywords: 'home dashboard' },
  { id: 'p-projects', label: 'Projects', to: '/projects', group: 'Go to' },
  { id: 'p-files', label: 'Files & feedback', to: '/files', group: 'Go to', keywords: 'links drive dropbox upload' },
  { id: 'p-proposals', label: 'Proposals', to: '/proposals', group: 'Go to', keywords: 'quote accept sign' },
  { id: 'p-invoices', label: 'Invoices', to: '/invoices', group: 'Go to', keywords: 'pay billing bank transfer' },
  { id: 'p-messages', label: 'Messages', to: '/messages', group: 'Go to', keywords: 'chat' },
  { id: 'p-meetings', label: 'Meetings', to: '/meetings', group: 'Go to', keywords: 'calls calendar' },
  { id: 'p-notifications', label: 'Notifications', to: '/notifications', group: 'Go to' },
  { id: 'p-onboarding', label: 'Getting started', to: '/onboarding', group: 'Go to', keywords: 'onboarding steps questionnaire' },
  { id: 'p-settings', label: 'Profile & security', to: '/settings', group: 'Go to', keywords: 'account password email preferences' },
  { id: 'p-support', label: 'Help & support', to: '/support', group: 'Go to', keywords: 'faq articles ticket' },
  { id: 'a-book', label: 'Book a call', to: '/meetings?book=1', group: 'Actions', keywords: 'meeting schedule' },
  { id: 'a-message', label: 'Message Stephen', to: '/messages', group: 'Actions', keywords: 'chat ask' },
  { id: 'a-link', label: 'Share a file link', to: '/files', group: 'Actions', keywords: 'google drive dropbox upload' },
];

const ADMIN_PAGES: PaletteItem[] = [
  { id: 'p-admin', label: 'Overview', to: '/admin', group: 'Go to', keywords: 'home dashboard revenue' },
  { id: 'p-clients', label: 'Clients', to: '/admin/clients', group: 'Go to', keywords: 'approve sign-ups users' },
  { id: 'p-projects', label: 'Projects', to: '/admin/projects', group: 'Go to' },
  { id: 'p-files', label: 'Deliverables', to: '/admin/files', group: 'Go to', keywords: 'files' },
  { id: 'p-messages', label: 'Messages', to: '/admin/messages', group: 'Go to', keywords: 'chat' },
  { id: 'p-meetings', label: 'Meetings', to: '/admin/meetings', group: 'Go to', keywords: 'calls' },
  { id: 'p-websites', label: 'Website care', to: '/admin/websites', group: 'Go to', keywords: 'uptime ssl speed monitoring' },
  { id: 'p-invoices', label: 'Invoices', to: '/admin/invoices', group: 'Go to', keywords: 'billing payments' },
  { id: 'p-payments', label: 'Settings', to: '/admin/settings/payments', group: 'Go to', keywords: 'payment details bank account email test' },
  { id: 'p-support', label: 'Support queue', to: '/admin/support', group: 'Go to', keywords: 'tickets help articles' },
  { id: 'p-notifications', label: 'Notifications', to: '/admin/notifications', group: 'Go to' },
  { id: 'a-invoice', label: 'Create an invoice', to: '/admin/invoices', group: 'Actions', keywords: 'bill' },
  { id: 'a-review', label: 'Review payments', to: '/admin/invoices', group: 'Actions', keywords: 'confirm transfer' },
  { id: 'a-approve', label: 'Approve sign-ups', to: '/admin/clients', group: 'Actions', keywords: 'pending' },
];

/** Case-insensitive match on every word typed, against label, hint and keywords. */
export function filterItems(items: PaletteItem[], query: string): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((i) => {
    const hay = `${i.label} ${i.hint ?? ''} ${i.keywords ?? ''}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const ICON = { 'Go to': ArrowRight, Actions: Zap, Projects: FolderKanban } as const;

export const CommandPalette: React.FC<{ isAdmin: boolean; open: boolean; onOpenChange: (open: boolean) => void }> = ({ isAdmin, open, onOpenChange }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [projects, setProjects] = useState<PaletteItem[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || projects.length) return;
    (isAdmin ? fetchOwnerProjects() : fetchProjects())
      .then((list: any[]) =>
        setProjects(
          (Array.isArray(list) ? list : []).map((p) => ({
            id: `proj-${p.id}`,
            label: p.name,
            hint: isAdmin ? p.client?.name || p.memberships?.[0]?.user?.name || undefined : undefined,
            to: isAdmin ? `/admin/projects/${p.id}` : `/projects/${p.id}`,
            group: 'Projects' as const,
          })),
        ),
      )
      .catch(() => {});
  }, [open, isAdmin, projects.length]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = useMemo(() => filterItems([...(isAdmin ? ADMIN_PAGES : CLIENT_PAGES), ...projects], query).slice(0, 30), [isAdmin, projects, query]);
  useEffect(() => setActive(0), [query]);

  const go = (item?: PaletteItem) => {
    if (!item) return;
    onOpenChange(false);
    navigate(item.to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[active]);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  let lastGroup = '';
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
        <RadixDialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl"
        >
          <RadixDialog.Title className="sr-only">Search the portal</RadixDialog.Title>
          <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
            <Search className="w-4 h-4 text-[var(--muted-text)] shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={isAdmin ? 'Search pages, projects and actions…' : 'Where do you want to go?'}
              className="h-14 w-full bg-transparent text-[0.9375rem] outline-none placeholder:text-[var(--muted-text)]"
              role="combobox"
              aria-expanded
              aria-controls="palette-results"
              aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            />
            <kbd className="hidden sm:inline rounded-md border border-[var(--border)] px-1.5 py-0.5 text-[0.625rem] text-[var(--muted-text)]">Esc</kbd>
          </div>
          <div ref={listRef} id="palette-results" role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
            {results.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-[var(--muted-text)]">No matches for “{query}”.</p>
            ) : (
              results.map((item, i) => {
                const header = item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                const Icon = item.group === 'Go to' && !isAdmin && item.to === '/files' ? FileText : ICON[item.group];
                return (
                  <React.Fragment key={item.id}>
                    {header && <p className="px-3 pt-3 pb-1 text-[0.625rem] font-bold uppercase tracking-[0.14em] text-[var(--muted-text)]">{header}</p>}
                    <button
                      id={`palette-${item.id}`}
                      data-index={i}
                      role="option"
                      aria-selected={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm cursor-pointer ${i === active ? 'bg-[var(--primary-soft)] text-[var(--text)]' : 'text-[var(--text)]'}`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${i === active ? 'text-[var(--primary-link)]' : 'text-[var(--muted-text)]'}`} />
                      <span className="flex-1 min-w-0 truncate">
                        {item.label}
                        {item.hint && <span className="text-[var(--muted-text)]"> · {item.hint}</span>}
                      </span>
                      {i === active && <CornerDownLeft className="w-3.5 h-3.5 text-[var(--muted-text)]" />}
                    </button>
                  </React.Fragment>
                );
              })
            )}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
};
