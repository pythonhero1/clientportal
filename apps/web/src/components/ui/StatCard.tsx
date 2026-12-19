import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'blue' | 'mint' | 'amber' | 'indigo';
  to?: string;
  loading?: boolean;
}

const TONES = {
  blue: 'bg-[#2556cc]/10 text-[#2556cc] [[data-theme=dark]_&]:text-[#8fb0ff] [[data-theme=dark]_&]:bg-[#568aff]/15',
  mint: 'bg-[#0f7a5a]/10 text-[#0f7a5a] [[data-theme=dark]_&]:text-[#61e3ba] [[data-theme=dark]_&]:bg-[#61e3ba]/12',
  amber: 'bg-[#b45309]/10 text-[#b45309] [[data-theme=dark]_&]:text-[#ffc65c] [[data-theme=dark]_&]:bg-[#ffc65c]/12',
  indigo: 'bg-[#4a3fd0]/10 text-[#4a3fd0] [[data-theme=dark]_&]:text-[#a99fff] [[data-theme=dark]_&]:bg-[#a99fff]/12',
};

/** KPI tile: tinted icon, big number, short hint; the whole tile links when `to` is given. */
export const StatCard: React.FC<StatCardProps> = ({ label, value, hint, icon: Icon, tone = 'blue', to, loading }) => {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', TONES[tone])}>
          <Icon className="w-5 h-5" />
        </span>
        {to && (
          <ArrowUpRight className="w-4 h-4 text-[var(--muted-text)] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
        )}
      </div>
      <p className="mt-4 text-xs font-medium text-[var(--muted-text)]">{label}</p>
      {loading ? (
        <div className="mt-1.5 h-8 w-20 rounded-lg bg-[var(--surface-raised)] animate-pulse" />
      ) : (
        <p className="mt-0.5 font-[family-name:var(--font-display)] text-[1.75rem] font-semibold leading-tight tracking-tight text-[var(--text)] tabular-nums truncate">
          {value}
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-[var(--muted-text)] truncate">{hint}</p>}
    </>
  );

  const className =
    'group block text-left rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)]';

  return to ? (
    <Link to={to} className={cn(className, 'portal-lift')}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
};
