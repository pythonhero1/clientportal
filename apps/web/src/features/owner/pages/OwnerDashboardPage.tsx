import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { StatCard } from '../../../components/ui/StatCard';
import { Avatar } from '../../../components/ui/Avatar';
import {
  Users,
  FolderKanban,
  FileCheck2,
  CreditCard,
  ArrowRight,
  UserPlus,
  FolderPlus,
  ReceiptText,
  MessageSquarePlus,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { API_BASE_URL } from '../../../services/api-client';
import { getFreshAuthHeaders } from '../../../services/projects-api';
import { messagesApi, type ConversationDto } from '../../../services/messages-api';
import { useCurrentUser } from '../../../services/session';
import { RevenueOverview } from '../components/RevenueOverview';
import { conversationTitle, counterpart, shortTime } from '../../messages/utils/conversation';

interface PendingUser {
  id: string;
  name: string | null;
  email: string;
  date?: string;
}

const ACTIONS = [
  { to: '/admin/clients', label: 'Approve or invite clients', icon: UserPlus },
  { to: '/admin/projects', label: 'Create a project', icon: FolderPlus },
  { to: '/admin/invoices', label: 'Issue an invoice', icon: ReceiptText },
  { to: '/admin/messages', label: 'Message a client', icon: MessageSquarePlus },
];

export const OwnerDashboardPage: React.FC = () => {
  const me = useCurrentUser();
  const [pending, setPending] = useState<PendingUser[]>([]);
  const [projectsCount, setProjectsCount] = useState(0);
  const [filesCount, setFilesCount] = useState(0);
  const [invoiceStats, setInvoiceStats] = useState({ total: 0, open: 0 });
  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const headers = await getFreshAuthHeaders();
        const get = (path: string) => fetch(`${API_BASE_URL}${path}`, { headers }).then((r) => (r.ok ? r.json() : null));
        const [users, projects, files, invoices, convs] = await Promise.allSettled([
          get('/api/admin/users/pending'),
          get('/api/admin/projects'),
          get('/api/admin/files/lifecycle'),
          get('/api/admin/invoices'),
          messagesApi.listConversations(),
        ]);
        const list = (r: PromiseSettledResult<any>) => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []);

        setPending(list(users));
        setProjectsCount(list(projects).length);
        setFilesCount(list(files).length);
        const inv = list(invoices);
        setInvoiceStats({
          total: inv.length,
          open: inv.filter((i: any) => i.status && !['PAID', 'VOID', 'CANCELLED', 'DRAFT'].includes(i.status)).length,
        });
        setConversations(
          list(convs)
            .sort((a: ConversationDto, b: ConversationDto) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''))
            .slice(0, 5),
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const firstName = (me?.name || 'Stephen').split(' ')[0];

  return (
    <div className="space-y-6 text-left portal-stagger">
      {/* Hero: the website's light feature card */}
      <section className="portal-hero p-6 md:p-9">
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="portal-pill">{today}</p>
            <h1 className="mt-4 text-[1.875rem] md:text-[2.5rem] font-semibold leading-[1.05] tracking-tight text-[var(--text)]">
              Welcome back, {firstName}.
              <span className="block text-gradient">Here’s your studio today.</span>
            </h1>
            <p className="mt-3 text-[0.9375rem] text-[var(--muted-text)] max-w-lg">
              {loading
                ? 'Gathering today’s numbers…'
                : pending.length > 0
                  ? `${pending.length} ${pending.length === 1 ? 'person is' : 'people are'} waiting for your approval.`
                  : 'No sign-ups are waiting. Everything is up to date.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/clients"
              className="inline-flex items-center gap-2 rounded-full bg-[image:var(--grad-btn)] text-white px-5 py-2.5 text-sm font-semibold shadow-[0_10px_24px_-12px_rgb(37_86_204/70%)] hover:-translate-y-px transition-transform"
            >
              Review sign-ups <ArrowRight className="w-4 h-4" />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--success-text)]" /> Admin access verified
            </span>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending approvals"
          value={pending.length}
          hint={pending.length ? 'Waiting for you' : 'All clear'}
          icon={Users}
          tone="amber"
          to="/admin/clients"
          loading={loading}
        />
        <StatCard label="Projects" value={projectsCount} hint="Across all clients" icon={FolderKanban} tone="blue" to="/admin/projects" loading={loading} />
        <StatCard label="Deliverables" value={filesCount} hint="Files in the lifecycle" icon={FileCheck2} tone="indigo" to="/admin/files" loading={loading} />
        <StatCard
          label="Invoices"
          value={invoiceStats.total}
          hint={invoiceStats.open ? `${invoiceStats.open} awaiting payment` : 'None outstanding'}
          icon={CreditCard}
          tone="mint"
          to="/admin/invoices"
          loading={loading}
        />
      </div>

      <RevenueOverview />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Approvals queue */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Approval queue</CardTitle>
              <CardDescription>New sign-ups can’t see anything until you approve them</CardDescription>
            </div>
            <Link to="/admin/clients" className="text-xs font-semibold text-[var(--primary-link)] hover:underline shrink-0">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-14 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
                ))}
              </div>
            ) : pending.length === 0 ? (
              <div className="flex flex-col items-center text-center py-10">
                <span className="w-12 h-12 rounded-2xl bg-[var(--success-bg)] text-[var(--success-text)] flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </span>
                <p className="text-sm font-semibold text-[var(--text)]">You’re all caught up</p>
                <p className="text-xs text-[var(--muted-text)] mt-1">New sign-ups will appear here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {pending.slice(0, 5).map((user) => (
                  <li key={user.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <Avatar name={user.name} email={user.email} seed={user.id} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{user.name || user.email}</p>
                      <p className="text-xs text-[var(--muted-text)] truncate">
                        {user.email}
                        {user.date ? ` · signed up ${user.date}` : ''}
                      </p>
                    </div>
                    <Link
                      to="/admin/clients"
                      className="text-xs font-semibold rounded-full px-3 py-1.5 bg-[var(--primary-soft)] text-[var(--primary-link)] hover:bg-[var(--primary)] hover:text-white transition-colors shrink-0"
                    >
                      Review
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Recent conversations */}
          <Card>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <CardTitle>Recent messages</CardTitle>
              <Link to="/admin/messages" className="text-xs font-semibold text-[var(--primary-link)] hover:underline">
                Open inbox
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-24 rounded-2xl bg-[var(--surface-raised)] animate-pulse" />
              ) : conversations.length === 0 ? (
                <p className="text-sm text-[var(--muted-text)] py-4">No conversations yet.</p>
              ) : (
                <ul className="space-y-1">
                  {conversations.map((conv) => {
                    const other = counterpart(conv, 'admin');
                    const title = conversationTitle(conv, 'admin');
                    return (
                      <li key={conv.id}>
                        <Link to="/admin/messages" className="flex items-center gap-3 rounded-2xl p-2 -mx-2 hover:bg-[var(--surface-raised)] transition-colors">
                          <Avatar name={title} email={other?.email} seed={other?.id || conv.id} size="sm" />
                          <span className="flex-1 min-w-0">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-medium text-[var(--text)] truncate">{title}</span>
                              <span className="text-[0.625rem] text-[var(--muted-text)] shrink-0">{shortTime(conv.lastMessageAt)}</span>
                            </span>
                            <span className="block text-xs text-[var(--muted-text)] truncate">{conv.messages?.[0]?.content || 'No messages yet'}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Shortcuts */}
          <Card>
            <CardHeader>
              <CardTitle>Shortcuts</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {ACTIONS.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="portal-lift flex flex-col gap-3 rounded-2xl border border-[var(--border)] p-3.5 text-left"
                >
                  <span className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary-link)] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-semibold text-[var(--text)] leading-snug">{label}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
