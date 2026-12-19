import { describe, expect, it } from 'vitest';
import { computeRevenue } from './RevenueOverview';

const inv = (o: any) => ({ status: 'ISSUED', currency: 'USD', totalAmount: '100', amountPaid: '0', dueDate: '2027-01-30', payments: [], ...o });

describe('computeRevenue', () => {
  const now = new Date('2026-12-20T12:00:00');
  it('adds up per currency and spots overdue invoices', () => {
    const r = computeRevenue(
      [
        inv({ totalAmount: '500', amountPaid: '200', payments: [{ status: 'CONFIRMED', amount: '200', reviewedAt: '2026-12-05', createdAt: '2026-12-04' }] }),
        inv({ totalAmount: '300', dueDate: '2026-12-01' }),
        inv({ currency: 'NGN', totalAmount: '50000', payments: [{ status: 'PENDING', amount: '50000', createdAt: '2026-12-19' }] }),
        inv({ status: 'DRAFT', totalAmount: '999' }),
        inv({ status: 'PAID', totalAmount: '80', amountPaid: '80', payments: [{ status: 'CONFIRMED', amount: '80', reviewedAt: '2026-11-28', createdAt: '2026-11-28' }] }),
      ] as any,
      now,
    );
    const usd = r.totals.find((t) => t.currency === 'USD')!;
    expect(usd).toMatchObject({ receivedThisMonth: 200, outstanding: 600, overdue: 300, overdueCount: 1 });
    expect(r.totals.find((t) => t.currency === 'NGN')).toMatchObject({ outstanding: 50000 });
    expect(r.toReview).toBe(1);
  });
});
