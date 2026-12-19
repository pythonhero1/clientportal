import React from 'react';
import { Sun, Moon, ShieldCheck, MessageSquare, FolderGit2, Receipt, Lock, Users, Gauge } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import '../styles/tokens.css';

interface AuthLayoutProps {
  children: React.ReactNode;
  tag?: string;
  title?: string;
  subtitle?: string;
  /** The admin sign-in gets its own panel copy. */
  variant?: 'client' | 'admin';
}

const CLIENT_POINTS = [
  { icon: FolderGit2, title: 'Follow every milestone', text: 'See progress from kickoff to launch.' },
  { icon: MessageSquare, title: 'Talk in real time', text: 'Message Stephen directly, no email chains.' },
  { icon: Receipt, title: 'Files and invoices in one place', text: 'Review deliverables and pay securely.' },
];

const ADMIN_POINTS = [
  { icon: Users, title: 'Approve every sign-up', text: 'Nobody gets in without your say-so.' },
  { icon: Gauge, title: 'Run delivery', text: 'Projects, files, invoices and meetings.' },
  { icon: Lock, title: 'Single verified admin', text: 'Access is tied to one verified account.' },
];

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, tag, title, subtitle, variant = 'client' }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isAdmin = variant === 'admin';
  const points = isAdmin ? ADMIN_POINTS : CLIENT_POINTS;

  return (
    <div className="min-h-screen flex portal-canvas text-[var(--text)]">
      {/* Brand panel (large screens): the website's light hero with a grid and soft glows */}
      <aside className="auth-panel hidden lg:flex relative w-[46%] max-w-[680px] flex-col justify-between p-12 overflow-hidden border-r border-[var(--border-subtle)]">
        <div className="relative flex items-center gap-3">
          <img src="/logo.png" alt="Oderinde Stephen logo" className="w-11 h-11 rounded-xl object-cover shadow-[0_6px_16px_-8px_rgb(25_37_58/45%)]" />
          <div className="flex flex-col leading-tight">
            <span className="font-[family-name:var(--font-display)] font-semibold text-base tracking-tight text-[var(--text)]">
              Oderinde <span className="text-[var(--primary-link)]">Stephen</span>
            </span>
            <span className="text-xs font-medium text-[var(--muted-text)]">{isAdmin ? 'Admin console' : 'Client portal'}</span>
          </div>
        </div>

        <div className="relative">
          <p className="portal-pill">{isAdmin ? 'Admin only' : 'Client workspace'}</p>
          <h2 className="mt-5 text-[2.75rem] leading-[1.02] font-semibold tracking-tight text-[var(--text)]">
            {isAdmin ? (
              <>
                Your studio,
                <span className="block text-gradient">under control.</span>
              </>
            ) : (
              <>
                Your project,
                <span className="block text-gradient">always in view.</span>
              </>
            )}
          </h2>
          <ul className="mt-9 space-y-4">
            {points.map(({ icon: Icon, title: heading, text }) => (
              <li key={heading} className="flex gap-4">
                <span className="w-10 h-10 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--card-shadow)] flex items-center justify-center shrink-0">
                  <Icon className="w-[18px] h-[18px] text-[var(--primary-link)]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--text)]">{heading}</span>
                  <span className="block text-sm text-[var(--muted-text)]">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-[var(--muted-text)]">
          <ShieldCheck className="w-4 h-4 text-[var(--success-text)]" />
          Encrypted connection · Accounts approved by Stephen
        </p>
      </aside>

      {/* Form column */}
      <div className="relative flex-1 flex flex-col min-w-0">

        <header className="relative flex items-center justify-between px-6 md:px-10 py-6">
          <div className="flex items-center gap-3 lg:invisible">
            <img src="/logo.png" alt="" className="w-9 h-9 rounded-lg object-cover" />
            <div className="flex flex-col leading-tight">
              <span className="font-[family-name:var(--font-display)] font-semibold text-[0.9375rem] tracking-tight">
                Oderinde <span className="text-[var(--primary-link)]">Stephen</span>
              </span>
              <span className="text-[0.6875rem] font-medium text-[var(--muted-text)]">{isAdmin ? 'Admin console' : 'Client portal'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="auth-secure-badge inline-flex items-center gap-1.5 rounded-full border border-[var(--badge-border)] bg-[var(--badge-bg)] text-[var(--badge-text)] px-3 py-1.5 text-[0.6875rem] font-semibold">
              <Lock className="w-3 h-3" /> Secure access
            </span>
            <button
              onClick={toggleTheme}
              className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--muted-text)] hover:text-[var(--text)] hover:bg-[var(--surface-raised)] transition-colors"
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="relative flex-1 flex items-center justify-center px-5 py-8">
          <div className="w-full max-w-[26rem] portal-page-in text-left">
            {tag && <p className="portal-pill mb-4">{tag}</p>}
            {title && <h1 className="text-[1.875rem] font-semibold leading-[1.15] tracking-tight text-[var(--text)] mb-2">{title}</h1>}
            {subtitle && <p className="text-sm text-[var(--muted-text)] leading-relaxed mb-7">{subtitle}</p>}
            <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--float-shadow)]">
              {children}
            </div>
          </div>
        </main>

        <footer className="relative text-center px-6 py-6 text-xs text-[var(--muted-text)]">
          &copy; {new Date().getFullYear()} Oderinde Stephen. All rights reserved.
        </footer>
      </div>
    </div>
  );
};
