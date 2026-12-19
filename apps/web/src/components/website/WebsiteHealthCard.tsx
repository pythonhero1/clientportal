import React from 'react';
import { ArrowUpRight, Gauge, Loader2, RefreshCw, ShieldCheck, Timer, Activity } from 'lucide-react';
import { type HealthTone, type WebsiteHealth, healthTone, scoreTone } from '../../services/website-health-api';
import { relativeDay } from '../../services/updates-api';

const TONE: Record<HealthTone, { dot: string; text: string; bg: string }> = {
  good: { dot: 'bg-[var(--success-text)]', text: 'text-[var(--success-text)]', bg: 'bg-[var(--success-bg)]' },
  warn: { dot: 'bg-[var(--warning-text)]', text: 'text-[var(--warning-text)]', bg: 'bg-[var(--warning-bg)]' },
  bad: { dot: 'bg-[var(--danger-text)]', text: 'text-[var(--danger-text)]', bg: 'bg-[var(--danger-bg,rgb(185_28_28/8%))]' },
  unknown: { dot: 'bg-[var(--muted-text)]', text: 'text-[var(--muted-text)]', bg: 'bg-[var(--surface-raised)]' },
};

const VERDICT: Record<HealthTone, string> = { good: 'Healthy', warn: 'Needs attention', bad: 'Down', unknown: 'Not checked yet' };

const Metric: React.FC<{ icon: React.ElementType; label: string; value: string; tone?: HealthTone }> = ({ icon: Icon, label, value, tone = 'unknown' }) => (
  <div className="rounded-xl bg-[var(--surface-raised)]/70 p-3">
    <p className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-[var(--muted-text)]">
      <Icon className="w-3.5 h-3.5" /> {label}
    </p>
    <p className={`mt-1 text-base font-semibold tabular-nums ${tone === 'unknown' ? 'text-[var(--text)]' : TONE[tone].text}`}>{value}</p>
  </div>
);

export const WebsiteHealthCard: React.FC<{ health: WebsiteHealth; onCheck?: () => void; checking?: boolean; showProject?: boolean }> = ({
  health: h,
  onCheck,
  checking,
  showProject,
}) => {
  const tone = healthTone(h);
  const ssl = h.sslDaysLeft;
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[tone].bg} ${TONE[tone].text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${TONE[tone].dot}`} /> {VERDICT[tone]}
            </span>
            <span className="text-xs text-[var(--muted-text)]">{h.website.environment === 'PRODUCTION' ? 'Live site' : 'Staging'}</span>
            {showProject && h.website.project && <span className="text-xs text-[var(--muted-text)]">· {h.website.project.name}</span>}
          </div>
          <h3 className="mt-1.5 text-sm font-semibold text-[var(--text)]">{h.website.name}</h3>
          <a href={h.website.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--primary-link)] hover:underline break-all">
            {h.website.url} <ArrowUpRight className="w-3 h-3 shrink-0" />
          </a>
        </div>
        {onCheck && (
          <button
            onClick={onCheck}
            disabled={checking}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-raised)] disabled:opacity-60 cursor-pointer"
          >
            {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {checking ? 'Checking…' : 'Check now'}
          </button>
        )}
      </div>

      {h.latest?.error && !h.latest.isUp && <p className="mt-3 text-xs text-[var(--danger-text)]">{h.latest.error}</p>}

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Metric icon={Activity} label="Uptime" value={h.uptime30d == null ? '—' : `${h.uptime30d}%`} tone={h.uptime30d == null ? 'unknown' : h.uptime30d >= 99 ? 'good' : h.uptime30d >= 95 ? 'warn' : 'bad'} />
        <Metric icon={Timer} label="Response" value={h.latest?.responseMs != null && h.latest.isUp ? `${(h.latest.responseMs / 1000).toFixed(2)}s` : '—'} tone={h.latest?.responseMs == null || !h.latest.isUp ? 'unknown' : h.latest.responseMs < 1000 ? 'good' : h.latest.responseMs < 3000 ? 'warn' : 'bad'} />
        <Metric icon={ShieldCheck} label="SSL" value={ssl == null ? '—' : ssl < 0 ? 'Expired' : `${ssl} days left`} tone={ssl == null ? 'unknown' : ssl > 14 ? 'good' : ssl >= 0 ? 'warn' : 'bad'} />
        <Metric icon={Gauge} label="Speed" value={h.speed?.performance == null ? '—' : `${h.speed.performance}/100`} tone={scoreTone(h.speed?.performance)} />
      </div>
      <p className="mt-2 text-[0.6875rem] text-[var(--muted-text)]">Uptime over the last 30 days. 
        {h.latest ? `Last checked ${relativeDay(h.latest.checkedAt).toLowerCase()} at ${new Date(h.latest.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Checks run automatically every few hours.'}
        {h.speed && (h.speed.seo != null || h.speed.accessibility != null) && ` · SEO ${h.speed.seo ?? '—'} · Accessibility ${h.speed.accessibility ?? '—'}`}
      </p>
    </div>
  );
};
