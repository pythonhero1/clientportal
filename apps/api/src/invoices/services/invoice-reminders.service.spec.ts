import { describe, expect, it, vi } from 'vitest';
import { InvoiceRemindersService, reminderDue } from './invoice-reminders.service.js';

const now = new Date('2026-12-20T12:00:00Z');
const days = (n: number) => new Date(now.getTime() + n * 86400000);
const base = { issuedAt: days(-10), reminderSentAt: null, overdueNoticeSentAt: null };

describe('reminderDue', () => {
  it('reminds once, within 3 days of the due date', () => {
    expect(reminderDue({ ...base, dueDate: days(5) }, now)).toBeNull();
    expect(reminderDue({ ...base, dueDate: days(2) }, now)).toBe('due-soon');
    expect(reminderDue({ ...base, dueDate: days(2), reminderSentAt: days(-1) }, now)).toBeNull();
  });

  it('does not remind about an invoice issued in the last day', () => {
    expect(reminderDue({ ...base, issuedAt: days(-0.5), dueDate: days(2) }, now)).toBeNull();
  });

  it('sends one overdue notice, and quietly skips long-overdue invoices', () => {
    expect(reminderDue({ ...base, dueDate: days(-2) }, now)).toBe('overdue');
    expect(reminderDue({ ...base, dueDate: days(-2), overdueNoticeSentAt: days(-1) }, now)).toBeNull();
    expect(reminderDue({ ...base, dueDate: days(-30) }, now)).toBe('stale');
  });
});

describe('InvoiceRemindersService.run', () => {
  it('emails the client and Stephen for an overdue invoice and records it', async () => {
    const inv = {
      id: 'inv1', invoiceNumber: 'INV-2026-0003', clientId: 'c1', currency: 'NGN', totalAmount: 1000, amountPaid: 400,
      dueDate: days(-2), issuedAt: days(-10), reminderSentAt: null, overdueNoticeSentAt: null,
      project: { name: 'Bakery site' }, client: { name: 'Tolu', email: 't@example.com' },
    };
    const prisma: any = { invoice: { findMany: vi.fn().mockResolvedValue([inv]), update: vi.fn().mockResolvedValue({}) } };
    const notifications: any = { createNotification: vi.fn().mockResolvedValue({}), createNotificationForOwner: vi.fn().mockResolvedValue({}) };
    process.env.DATABASE_URL ||= 'postgres://test';
    await new InvoiceRemindersService(prisma, notifications).run(now);
    expect(notifications.createNotification).toHaveBeenCalledWith('c1', expect.objectContaining({ title: 'Invoice INV-2026-0003 is overdue', message: expect.stringContaining('NGN 600.00') }));
    expect(notifications.createNotificationForOwner).toHaveBeenCalled();
    expect(prisma.invoice.update).toHaveBeenCalledWith({ where: { id: 'inv1' }, data: expect.objectContaining({ overdueNoticeSentAt: now }) });
  });

  it('marks long-overdue invoices without emailing anyone', async () => {
    const inv = { id: 'old', clientId: 'c1', currency: 'USD', totalAmount: 10, amountPaid: 0, dueDate: days(-60), issuedAt: days(-90), reminderSentAt: null, overdueNoticeSentAt: null };
    const prisma: any = { invoice: { findMany: vi.fn().mockResolvedValue([inv]), update: vi.fn().mockResolvedValue({}) } };
    const notifications: any = { createNotification: vi.fn(), createNotificationForOwner: vi.fn() };
    await new InvoiceRemindersService(prisma, notifications).run(now);
    expect(notifications.createNotification).not.toHaveBeenCalled();
    expect(prisma.invoice.update).toHaveBeenCalled();
  });
});
