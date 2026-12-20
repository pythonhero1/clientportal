import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, Circle, Loader2, PartyPopper } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import {
  type OnboardingProgress,
  type OnboardingStep,
  fetchOnboarding,
  fetchProjects,
  markOnboardingStep,
} from '../../../services/projects-api';
import { WelcomeChecklist } from '../components/WelcomeChecklist';

const statusBadge = (step: OnboardingStep, isNext: boolean) => {
  if (step.status === 'COMPLETED') return <Badge variant="success" size="sm">Done</Badge>;
  if (step.status === 'AWAITING_REVIEW') return <Badge variant="warning" size="sm">With Stephen</Badge>;
  if (step.status === 'IN_PROGRESS') return <Badge variant="warning" size="sm">In progress</Badge>;
  if (isNext) return <Badge variant="accent" size="sm">Up next</Badge>;
  return <Badge variant="neutral" size="sm">To do</Badge>;
};

export const OnboardingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('projectId');
  const [projectId, setProjectId] = useState<string>(urlProjectId || '');
  const [data, setData] = useState<OnboardingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (urlProjectId) return;
    fetchProjects()
      .then((projs) => {
        if (Array.isArray(projs) && projs.length > 0) setProjectId(projs[0].id);
        else setLoading(false);
      })
      .catch(() => {
        setError('We couldn’t load your project. Please refresh the page.');
        setLoading(false);
      });
  }, [urlProjectId]);

  const load = useCallback(() => {
    if (!projectId) return;
    fetchOnboarding(projectId)
      .then((d) => {
        setData(d);
        setError('');
      })
      .catch(() => setError('We couldn’t load your onboarding steps. Please refresh the page.'))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(load, [load]);

  const toggleDone = async (step: OnboardingStep) => {
    setSaving(step.stepKey);
    try {
      await markOnboardingStep(projectId, step.stepKey, step.status !== 'COMPLETED');
      load();
    } catch {
      setError('That didn’t save. Please try again.');
    } finally {
      setSaving(null);
    }
  };

  const steps = data?.steps ?? [];
  const pct = data ? Math.round((data.completedCount / data.totalCount) * 100) : 0;

  return (
    <div className="space-y-6 text-left max-w-4xl mx-auto">
      <div>
        <p className="portal-pill mb-3">Getting started</p>
        <h1 className="text-[1.75rem] md:text-[2.125rem] font-semibold leading-[1.1] tracking-tight text-[var(--text)]">
          {!loading && !projectId ? 'Welcome! Here’s how we get started' : 'Let’s get your project started'}
        </h1>
        <p className="text-sm text-[var(--muted-text)] mt-1">
          {!loading && !projectId
            ? 'Four quick steps from sign-up to your proposal. Each one ticks itself off as you go.'
            : 'A few quick steps so Stephen has everything he needs. Steps tick themselves off as you go.'}
        </p>
      </div>

      {data && (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <p className="text-sm font-semibold text-[var(--text)]">
              {data.completedCount} of {data.totalCount} steps done
            </p>
            <span className="text-sm font-semibold text-[var(--primary-link)]">{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--surface-raised)] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[image:var(--grad-btn)] transition-all" style={{ width: `${pct}%` }} />
          </div>
          {data.isKickoffApproved && (
            <p className="mt-4 flex items-center gap-2 text-sm text-[var(--success-text)]">
              <PartyPopper className="w-4 h-4" /> Kickoff confirmed. Your project is underway.{' '}
              <Link to="/overview" className="underline font-semibold">Go to your overview</Link>
            </p>
          )}
        </Card>
      )}

      {error && <p className="text-sm text-[var(--danger-text)]" role="alert">{error}</p>}

      {loading ? (
        <div className="py-16 flex justify-center text-[var(--muted-text)]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : !projectId ? (
        <WelcomeChecklist />
      ) : (
        <ol className="space-y-3">
          {steps.map((step, i) => {
            const isNext = data?.nextStepKey === step.stepKey;
            const done = step.status === 'COMPLETED';
            return (
              <li key={step.stepKey}>
                <Card className={isNext ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]' : undefined}>
                  <div className="flex items-start gap-4">
                    <div className="shrink-0 mt-0.5">
                      {done ? (
                        <CheckCircle2 className="w-6 h-6 text-[var(--success-text)]" />
                      ) : isNext ? (
                        <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      ) : (
                        <Circle className="w-6 h-6 text-[var(--muted-text)] opacity-40" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className={`text-base font-semibold ${done ? 'text-[var(--muted-text)]' : 'text-[var(--text)]'}`}>{step.title}</h3>
                        {statusBadge(step, isNext)}
                      </div>
                      <p className="text-sm text-[var(--muted-text)]">{step.description}</p>
                      {(step.link || step.canMarkDone) && !data?.isKickoffApproved && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {step.link && !done && (
                            <Link to={step.link}>
                              <Button variant={isNext ? 'primary' : 'secondary'} size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                                {step.actionLabel || 'Continue'}
                              </Button>
                            </Link>
                          )}
                          {step.canMarkDone && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleDone(step)}
                              disabled={saving === step.stepKey}
                              leftIcon={saving === step.stepKey ? <Loader2 className="w-4 h-4 animate-spin" /> : done ? undefined : <Check className="w-4 h-4" />}
                            >
                              {done ? 'Mark as not done' : step.stepKey === 'ACCESS_CREDENTIALS' ? 'Done, or not needed' : 'Mark as done'}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
