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
    <div className="min-h-screen flex bg-[var(--canvas)] text-[var(--text)]">
      {/* Brand panel (large screens) */}
      <aside className="portal-sidebar hidden lg:flex relative w-[44%] max-w-[640px] flex-col justify-between p-12 text-white overflow-hidden">
        <div className="auth-orb auth-orb-a" aria-hidden="true" />
        <div className="auth-orb auth-orb-b" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <img src="/logo.png" alt="Oderinde Stephen logo" className="w-11 h-11 rounded-xl object-cover ring-1 ring-white/10" />
          <div className="flex flex-col">
            <span className="font-[family-name:var(--font-display)] font-semibold text-sm tracking-[0.08em]">ODERINDE STEPHEN</span>
            <span className="text-[0.625rem] font-semibold tracking-[0.16em] uppercase text-[#61e3ba]">
              {isAdmin ? 'Admin console' : 'Client portal'}
            </span>
          </div>
        </div>

        <div className="relative">
          <h2 className="text-[2.5rem] leading-[1.05] font-semibold tracking-tight">
            {isAdmin ? (
              <>
                Your studio,
                <br />
                <span className="auth-gradient-text">under control.</span>
              </>
            ) : (
              <>
                Your project,
                <br />
                <span className="auth-gradient-text">always in view.</span>
              </>
            )}
          </h2>
          <ul className="mt-10 space-y-5">
            {points.map(({ icon: Icon, title: heading, text }) => (
              <li key={heading} className="flex gap-4">
                <span className="w-10 h-10 rounded-xl bg-white/[0.07] ring-1 ring-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-[18px] h-[18px] text-[#8fb0ff]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{heading}</span>
                  <span className="block text-sm text-[#a3b0c6]">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-[#7d8aa3]">
          <ShieldCheck className="w-4 h-4 text-[#61e3ba]" />
          Encrypted connection · Accounts approved by Stephen
        </p>
      </aside>

      {/* Form column */}
      <div className="relative flex-1 flex flex-col min-w-0">
        <div className="portal-aurora pointer-events-none absolute inset-x-0 top-0 h-96" aria-hidden="true" />

        <header className="relative flex items-center justify-between px-6 md:px-10 py-6">
          <div className="flex items-center gap-3 lg:invisible">
            <img src="/logo.png" alt="Oderinde Stephen logo" className="w-9 h-9 rounded-lg object-cover" />
            <div className="flex flex-col leading-tight">
              <span className="font-[family-name:var(--font-display)] font-semibold text-[0.8125rem] tracking-[0.06em]">ODERINDE STEPHEN</span>
              <span className="text-[0.625rem] font-semibold tracking-[0.14em] uppercase text-[var(--primary-link)]">
                {isAdmin ? 'Admin console' : 'Client portal'}
              </span>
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
            {tag && (
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-[var(--primary-link)] mb-2">{tag}</p>
            )}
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
