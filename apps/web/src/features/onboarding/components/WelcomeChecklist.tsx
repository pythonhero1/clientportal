import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Clock, Loader2, MessageSquare } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { type GettingStarted, type GettingStartedStep, fetchGettingStarted } from '../../../services/getting-started-api';
import { ProjectBriefForm } from './ProjectBriefForm';

/** Welcome steps for an approved client whose first project isn't set up yet. */
export const WelcomeChecklist: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<GettingStarted | null>(null);
  const [error, setError] = useState('');
  const [justSent, setJustSent] = useState(false);
  const showBrief = searchParams.get('brief') === '1';

  const load = useCallback(() => {
    fetchGettingStarted()
      .then((d) => {
        setData(d);
        setError('');
      })
      .catch(() => setError('We couldn’t load your welcome steps. Please refresh the page.'));
  }, []);

  useEffect(load, [load]);

  const closeBrief = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('brief');
    setSearchParams(next, { replace: true });
  };

  if (error) return <p className="text-sm text-[var(--danger-text)]" role="alert">{error}</p>;
  if (!data) {
    return (
      <div className="py-16 flex justify-center text-[var(--muted-text)]">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  const pct = Math.round((data.completedCount / data.totalCount) * 100);
  const allActionsDone = data.steps.every((s) => s.done || !s.link);

  return (
    <div className="space-y-4">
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
        {allActionsDone && (
          <p className="mt-4 flex items-start gap-2 text-sm text-[var(--muted-text)]">
            <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[var(--primary-link)]" />
            You’ve done everything for now. Stephen will set up your project and send your proposal. You’ll get an email when it’s ready.
          </p>
        )}
      </Card>

      {justSent && !showBrief && (
        <p className="text-sm text-[var(--success-text)] flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4" /> Thanks! Stephen has your brief. Next, book a call to talk it through.
        </p>
      )}

      <ol className="space-y-3">
        {data.steps.map((step, i) => (
          <li key={step.key}>
            <StepCard
              step={step}
              index={i}
              isNext={data.nextStepKey === step.key}
              expanded={step.key === 'PROJECT_BRIEF' && showBrief}
            >
              {step.key === 'PROJECT_BRIEF' && showBrief && (
                <div className="mt-4 pt-4 border-t border-[var(--border)]">
                  <ProjectBriefForm
                    initial={data.brief}
                    onCancel={closeBrief}
                    onSaved={() => {
                      setJustSent(true);
                      closeBrief();
                      load();
                    }}
                  />
                </div>
              )}
            </StepCard>
          </li>
        ))}
      </ol>

      <Card className="p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex items-start gap-3">
          <MessageSquare className="w-5 h-5 mt-0.5 text-[var(--primary-link)] shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Have a question first?</p>
            <p className="text-sm text-[var(--muted-text)]">Send Stephen a message. He usually replies within a working day.</p>
          </div>
        </div>
        <Link to="/messages" className="shrink-0">
          <Button variant="secondary" size="sm">Message Stephen</Button>
        </Link>
      </Card>
    </div>
  );
};

const StepCard: React.FC<{
  step: GettingStartedStep;
  index: number;
  isNext: boolean;
  expanded: boolean;
  children?: React.ReactNode;
}> = ({ step, index, isNext, expanded, children }) => {
  const waiting = step.key === 'PROPOSAL' && !step.done;
  return (
    <Card className={isNext ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]' : undefined}>
      <div className="flex items-start gap-4">
        <div className="shrink-0 mt-0.5">
          {step.done ? (
            <CheckCircle2 className="w-6 h-6 text-[var(--success-text)]" />
          ) : isNext ? (
            <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center">{index + 1}</span>
          ) : (
            <Circle className="w-6 h-6 text-[var(--muted-text)] opacity-40" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className={`text-base font-semibold ${step.done && step.key !== 'PROJECT_BRIEF' ? 'text-[var(--muted-text)]' : 'text-[var(--text)]'}`}>{step.title}</h3>
            {step.done ? (
              <Badge variant="success" size="sm">Done</Badge>
            ) : waiting ? (
              <Badge variant="warning" size="sm">With Stephen</Badge>
            ) : isNext ? (
              <Badge variant="accent" size="sm">Up next</Badge>
            ) : (
              <Badge variant="neutral" size="sm">To do</Badge>
            )}
          </div>
          <p className="text-sm text-[var(--muted-text)]">{step.description}</p>
          {step.link && !expanded && (!step.done || step.key === 'PROJECT_BRIEF') && (
            <div className="mt-3">
              <Link to={step.link}>
                <Button variant={isNext ? 'primary' : step.done ? 'ghost' : 'secondary'} size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  {step.actionLabel || 'Continue'}
                </Button>
              </Link>
            </div>
          )}
          {children}
        </div>
      </div>
    </Card>
  );
};
