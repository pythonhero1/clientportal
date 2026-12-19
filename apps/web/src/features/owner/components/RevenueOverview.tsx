import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Banknote, Clock, Inbox } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { type InvoiceRecord, fetchOwnerLedger, formatMoney } from '../../../services/invoices-api';

export interface CurrencyTotals {
  currency: string;
  receivedThisMonth: number;
  outstanding: number;
  overdue: number;
  overdueCount: number;
}

/** Money in and money owed, per currency (amounts in different currencies are never added together). */
export function computeRevenue(invoices: InvoiceRecord[], now = new Date()) {
  const byCurrency = new Map<string, CurrencyTotals>();
  const get = (c: string) => {
    if (!byCurrency.has(c)) byCurrency.set(c, { currency: c, receivedThisMonth: 0, outstanding: 0, overdue: 0, overdueCount: 0 });
    return byCurrency.get(c)!;
  };
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  let toReview = 0;

  for (const inv of invoices) {
    if (inv.status === 'DRAFT' || inv.status === 'CANCELLED') continue;
    const t = get(inv.currency);
    for (const p of inv.payments ?? []) {
      if (p.status === 'PENDING') toReview++;
      if (p.status !== 'CONFIRMED') continue;
      const when = new Date(p.reviewedAt || p.paidOn || p.createdAt).getTime();
      if (when >= monthStart) t.receivedThisMonth += Number(p.amount) || 0;
    }
    const balance = Math.max(0, (Number(inv.totalAmount) || 0) - (Number(inv.amountPaid) || 0));
    if (balance > 0 && inv.status !== 'PAID') {
      t.outstanding += balance;
      if (new Date(inv.dueDate).getTime() < now.getTime()) {
        t.overdue += balance;
        t.overdueCount++;
      }
    }
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  const totals = [...byCurrency.values()]
    .map((t) => ({ ...t, receivedThisMonth: round(t.receivedThisMonth), outstanding: round(t.outstanding), overdue: round(t.overdue) }))
    .filter((t) => t.receivedThisMonth || t.outstanding);
  return { totals, toReview };
}

const list = (totals: CurrencyTotals[], key: 'receivedThisMonth' | 'outstanding' | 'overdue') => {
  const parts = totals.filter((t) => t[key] > 0).map((t) => formatMoney(t[key], t.currency));
  return parts.length ? parts.join(' + ') : '—';
};

export const RevenueOverview: React.FC = () => {
  const [data, setData] = useState<ReturnType<typeof computeRevenue> | null>(null);

  useEffect(() => {
    fetchOwnerLedger().then((inv) => setData(computeRevenue(inv))).catch(() => setData(null));
  }, []);

  if (!data) return null;
  const overdueCount = data.totals.reduce((n, t) => n + t.overdueCount, 0);
  const month = new Date().toLocaleDateString(undefined, { month: 'long' });

  const tiles = [
    { icon: Banknote, label: `Received in ${month}`, value: list(data.totals, 'receivedThisMonth'), tone: 'text-[var(--success-text)]' },
    { icon: Clock, label: 'Still to be paid', value: list(data.totals, 'outstanding'), tone: 'text-[var(--text)]' },
    {
      icon: AlertTriangle,
      label: overdueCount ? `Overdue (${overdueCount} invoice${overdueCount > 1 ? 's' : ''})` : 'Overdue',
      value: list(data.totals, 'overdue'),
      tone: overdueCount ? 'text-[var(--danger-text)]' : 'text-[var(--text)]',
    },
    { icon: Inbox, label: 'Payments to confirm', value: String(data.toReview), tone: data.toReview ? 'text-[var(--warning-text)]' : 'text-[var(--text)]' },
  ];

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0 gap-3">
        <div>
          <CardTitle>Money</CardTitle>
          <CardDescription>From your invoices and the payments you’ve confirmed</CardDescription>
        </div>
        <Link to="/admin/invoices" className="text-xs font-semibold text-[var(--primary-link)] hover:underline shrink-0">Open billing</Link>
      </CardHeader>
      <CardContent className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="rounded-2xl bg-[var(--surface-raised)]/70 p-4">
            <p className="flex items-center gap-1.5 text-xs text-[var(--muted-text)]"><Icon className="w-3.5 h-3.5" /> {label}</p>
            <p className={`mt-1.5 text-lg font-semibold tabular-nums break-words ${tone}`}>{value}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};
