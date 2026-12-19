import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { StatCard } from '../../../components/ui/StatCard';
import {
  FolderGit2,
  FileText,
  Globe,
  CheckCircle2,
  Circle,
  Clock,
  MessageSquare,
  Receipt,
  CalendarDays,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Megaphone,
  FileSignature,
} from 'lucide-react';
import { fetchClientOverview } from '../../../services/projects-api';
import { UpdateBody } from '../../../components/project/ProjectUpdates';
import { relativeDay } from '../../../services/updates-api';
import { fetchMyProposals, type Proposal } from '../../../services/proposals-api';
import { useCurrentUser } from '../../../services/session';
import { NoActiveProjectPage } from './NoActiveProjectPage';
import { cn } from '../../../utils/cn';

const label = (status?: string) => (status || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const QUICK_ACTIONS = [
  { to: '/messages', label: 'Message Stephen', hint: 'Ask a question or give feedback', icon: MessageSquare },
  { to: '/files', label: 'Review files', hint: 'Approve or comment on deliverables', icon: FileText },
  { to: '/meetings?book=1', label: 'Book a meeting', hint: 'Pick a time that suits you', icon: CalendarDays },
  { to: '/invoices', label: 'Invoices', hint: 'View and pay statements', icon: Receipt },
];

export const OverviewPage: React.FC = () => {
  const me = useCurrentUser();
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [pendingProposal, setPendingProposal] = useState<Proposal | null>(null);
  useEffect(() => {
    fetchMyProposals()
      .then((list) => setPendingProposal(list.find((p) => p.status === 'SENT') ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchClientOverview()
      .then(setOverview)
      .catch((err) => console.warn('Overview fetch error:', err))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && (!overview || !overview.hasActiveProject || !overview.activeProject)) {
    return <NoActiveProjectPage />;
  }

  const project = overview?.activeProject;
  const milestones: any[] = overview?.milestones || [];
  const websites: any[] = overview?.websites || [];
  const steps: any[] = overview?.onboarding?.steps || [];
  const current = overview?.currentMilestone;
  const latestUpdate = overview?.latestUpdate;

  const approved = milestones.filter((m) => m.status === 'APPROVED').length;
  const progress = milestones.length ? Math.round((approved / milestones.length) * 100) : 0;
  const awaitingReview = milestones.filter((m) => m.status === 'AWAITING_REVIEW').length;
  const stepsDone = steps.filter((s) => s.status === 'COMPLETED').length;
  const firstName = (me?.name || '').split(' ')[0];

  return (
    <div className="space-y-6 text-left portal-stagger">
      {/* Hero: the website's light feature card */}
      <section className="portal-hero p-6 md:p-9">
        <div className="relative z-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="portal-pill">
              {greeting()}
              {firstName ? `, ${firstName}` : ''}
            </p>
            <h1 className="mt-4 text-[1.875rem] md:text-[2.5rem] font-semibold leading-[1.05] tracking-tight text-[var(--text)]">
              {loading ? 'Loading your project…' : project?.name}
              {!loading && <span className="block text-gradient">is moving forward.</span>}
            </h1>
            {project?.description && <p className="mt-3 text-[0.9375rem] text-[var(--muted-text)] max-w-xl line-clamp-2">{project.description}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {project?.status && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-bg)] text-[var(--success-text)] px-3 py-1 text-xs font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {label(project.status)}
                </span>
              )}
              {current?.title && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3 py-1 text-xs text-[var(--text)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--primary-link)]" />
                  Now: {current.title}
                </span>
              )}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {project?.id && (
                <Link
                  to={`/projects/${project.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[image:var(--grad-btn)] text-white px-5 py-2.5 text-sm font-semibold shadow-[0_10px_24px_-12px_rgb(37_86_204/70%)] hover:-translate-y-px transition-transform"
                >
                  Open workspace <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              <Link
                to="/messages"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] px-5 py-2.5 text-sm font-semibold hover:bg-[var(--surface-raised)] transition-colors"
              >
                <MessageSquare className="w-4 h-4" /> Message Stephen
              </Link>
            </div>
          </div>

          {/* Progress ring */}
          <div className="flex items-center gap-5 lg:flex-col lg:gap-3 rounded-[22px] bg-[var(--surface)]/80 border border-[var(--border)] p-5 shadow-[var(--card-shadow)] backdrop-blur">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="60" cy="60" r="52" fill="none" stroke="var(--surface-raised)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#ring)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(progress / 100) * 326.7} 326.7`}
                  className="transition-[stroke-dasharray] duration-1000"
                />
                <defs>
                  <linearGradient id="ring" x1="0" x2="1">
                    <stop offset="0" stopColor="#2556cc" />
                    <stop offset="0.5" stopColor="#4a3fd0" />
                    <stop offset="1" stopColor="#0f7a5a" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--text)] tabular-nums">{progress}%</span>
                <span className="text-[0.625rem] uppercase tracking-[0.14em] text-[var(--muted-text)]">complete</span>
              </div>
            </div>
            <p className="text-xs text-[var(--muted-text)] lg:text-center max-w-[10rem]">
              {milestones.length ? `${approved} of ${milestones.length} milestones approved` : 'Milestones coming soon'}
            </p>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Milestones"
          value={`${approved}/${milestones.length}`}
          hint="Approved so far"
          icon={FolderGit2}
          tone="blue"
          to={project?.id ? `/projects/${project.id}` : '/projects'}
          loading={loading}
        />
        <StatCard
          label="Awaiting your review"
          value={awaitingReview}
          hint={awaitingReview ? 'Your approval is needed' : 'Nothing waiting'}
          icon={FileText}
          tone="amber"
          to="/files"
          loading={loading}
        />
        <StatCard
          label="Websites"
          value={websites.length}
          hint={websites.length ? 'Preview and live links' : 'Not published yet'}
          icon={Globe}
          tone="indigo"
          loading={loading}
        />
        <StatCard
          label="Onboarding"
          value={steps.length ? `${stepsDone}/${steps.length}` : '—'}
          hint={steps.length && stepsDone === steps.length ? 'All steps done' : 'Steps completed'}
          icon={Sparkles}
          tone="mint"
          to="/onboarding"
          loading={loading}
        />
      </div>

      {/* A proposal waiting for the client's answer */}
      {pendingProposal && (
        <Link
          to={`/proposals?id=${pendingProposal.id}`}
          className="flex items-center gap-4 rounded-[var(--radius-card)] border border-[var(--primary)]/30 bg-[var(--primary-soft)] p-4 hover:-translate-y-px transition-transform"
        >
          <span className="w-10 h-10 rounded-xl bg-[var(--surface)] text-[var(--primary-link)] flex items-center justify-center shrink-0">
            <FileSignature className="w-5 h-5" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-semibold text-[var(--text)]">Your proposal is ready: {pendingProposal.title}</span>
            <span className="block text-xs text-[var(--muted-text)]">Review what’s included and accept it to get started.</span>
          </span>
          <ArrowRight className="w-4 h-4 text-[var(--primary-link)] shrink-0" />
        </Link>
      )}

      {/* Latest progress update from Stephen */}
      {latestUpdate && (
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="w-4.5 h-4.5 text-[var(--primary-link)]" /> Latest update from Stephen
              </CardTitle>
              <CardDescription>
                {latestUpdate.title} · {relativeDay(latestUpdate.createdAt)}
              </CardDescription>
            </div>
            {project?.id && (
              <Link to={`/projects/${project.id}`} className="text-xs font-semibold text-[var(--primary-link)] hover:underline shrink-0">
                All updates
              </Link>
            )}
          </CardHeader>
          <CardContent>
            <UpdateBody update={latestUpdate} compact />
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Milestone timeline */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Project timeline</CardTitle>
              <CardDescription>Every milestone from kickoff to launch</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-14 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
                ))}
              </div>
            ) : milestones.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-[var(--border)] rounded-2xl">
                <p className="text-sm text-[var(--muted-text)]">Stephen will add your milestones once the scope is agreed.</p>
              </div>
            ) : (
              <ol className="relative">
                {milestones.map((ms, idx) => {
                  const done = ms.status === 'APPROVED';
                  const active = ms.status === 'AWAITING_REVIEW' || ms.status === 'IN_PROGRESS';
                  const last = idx === milestones.length - 1;
                  return (
                    <li key={ms.id || idx} className="relative flex gap-4 pb-5 last:pb-0">
                      {!last && (
                        <span
                          className={cn('absolute left-[11px] top-7 bottom-0 w-0.5 rounded-full', done ? 'bg-[var(--success-text)]/40' : 'bg-[var(--border)]')}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 mt-0.5 shrink-0">
                        {done ? (
                          <CheckCircle2 className="w-6 h-6 text-[var(--success-text)] bg-[var(--surface)] rounded-full" />
                        ) : active ? (
                          <span className="flex w-6 h-6 items-center justify-center rounded-full bg-[var(--primary-soft)] ring-4 ring-[var(--primary)]/10">
                            <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)] animate-pulse" />
                          </span>
                        ) : (
                          <Circle className="w-6 h-6 text-[var(--border-strong)] bg-[var(--surface)] rounded-full" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={cn('text-sm font-semibold', done ? 'text-[var(--muted-text)]' : 'text-[var(--text)]')}>{ms.title}</span>
                          <Badge variant={done ? 'success' : ms.status === 'AWAITING_REVIEW' ? 'warning' : active ? 'accent' : 'neutral'} size="sm">
                            {label(ms.status)}
                          </Badge>
                        </div>
                        {ms.description && <p className="text-xs text-[var(--muted-text)] mt-1">{ms.description}</p>}
                        {ms.dueDate && !done && (
                          <p className="text-[0.6875rem] text-[var(--muted-text)] mt-1">
                            Due {new Date(ms.dueDate).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Quick actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick actions</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2">
              {QUICK_ACTIONS.map(({ to, label: text, hint, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-center gap-3 rounded-2xl p-2.5 -mx-1 hover:bg-[var(--surface-raised)] transition-colors"
                >
                  <span className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary-link)] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-[var(--text)]">{text}</span>
                    <span className="block text-xs text-[var(--muted-text)] truncate">{hint}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-[var(--muted-text)] group-hover:translate-x-0.5 transition-transform" />
                </Link>
              ))}
            </CardContent>
          </Card>

          {/* Websites */}
          {websites.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Your websites</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {websites.map((site) => (
                  <a
                    key={site.id || site.url}
                    href={site.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] p-3 hover:border-[var(--border-strong)] transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-[var(--text)] truncate">{site.name}</span>
                      <span className="block text-xs text-[var(--muted-text)] truncate">{site.url}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {site.environment && <Badge size="sm">{label(site.environment)}</Badge>}
                      <ExternalLink className="w-4 h-4 text-[var(--muted-text)] group-hover:text-[var(--text)]" />
                    </span>
                  </a>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
