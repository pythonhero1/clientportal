import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, MessageSquare, CalendarDays, ArrowRight } from 'lucide-react';
import { useCurrentUser } from '../../../services/session';

const NEXT_STEPS = [
  {
    to: '/onboarding?brief=1',
    icon: ClipboardList,
    title: 'Tell Stephen about your project',
    text: 'A 3-minute brief: what you need, your budget and timeline.',
  },
  { to: '/meetings?book=1', icon: CalendarDays, title: 'Book a discovery call', text: 'Talk through your brief together.' },
  { to: '/messages', icon: MessageSquare, title: 'Send a message', text: 'Ask anything before your project starts.' },
];

export const NoActiveProjectPage: React.FC = () => {
  const me = useCurrentUser();
  const firstName = (me?.name || '').split(' ')[0];

  return (
    <div className="space-y-6 text-left portal-stagger">
      <section className="portal-hero p-6 md:p-10">
        <div className="relative z-10 max-w-2xl">
          <p className="portal-pill">Your account is active</p>
          <h1 className="mt-4 text-[1.875rem] md:text-[2.5rem] font-semibold leading-[1.05] tracking-tight text-[var(--text)]">
            Welcome{firstName ? `, ${firstName}` : ''}.
            <span className="block text-gradient">Let’s get your project started.</span>
          </h1>
          <p className="mt-3 text-[0.9375rem] text-[var(--muted-text)]">
            Stephen will open your project workspace once the scope is agreed. Until then, these steps help things move quickly.
          </p>
          <Link to="/onboarding" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary-link)]">
            See your getting-started checklist <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {NEXT_STEPS.map(({ to, icon: Icon, title, text }, i) => (
          <Link
            key={to}
            to={to}
            className="portal-lift group flex flex-col rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--card-shadow)]"
          >
            <span className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-[var(--primary-soft)] text-[var(--primary-link)] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold text-[var(--muted-text)]">Step {i + 1}</span>
            </span>
            <span className="mt-5 text-base font-semibold text-[var(--text)]">{title}</span>
            <span className="mt-1 text-sm text-[var(--muted-text)] flex-1">{text}</span>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary-link)]">
              Start <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};
