import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy, Optional } from '@nestjs/common';
import { InvoiceStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../../notifications/services/notifications.service.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const UNPAID: InvoiceStatus[] = [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE];

export interface ReminderInvoice {
  issuedAt: Date | null;
  dueDate: Date;
  reminderSentAt: Date | null;
  overdueNoticeSentAt: Date | null;
}

/** Which notice, if any, an unpaid invoice needs right now. Each is sent once. */
export function reminderDue(inv: ReminderInvoice, now = new Date()): 'due-soon' | 'overdue' | 'stale' | null {
  const due = inv.dueDate.getTime();
  const t = now.getTime();
  if (due < t - HOUR) {
    if (inv.overdueNoticeSentAt) return null;
    // Long-overdue invoices (e.g. from before reminders existed) are marked quietly, not emailed.
    return due < t - 14 * DAY ? 'stale' : 'overdue';
  }
  const issuedLongEnoughAgo = !inv.issuedAt || t - inv.issuedAt.getTime() > DAY;
  if (due - t <= 3 * DAY && !inv.reminderSentAt && issuedLongEnoughAgo) return 'due-soon';
  return null;
}

const money = (currency: string, amount: number) => `${currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Emails clients a friendly reminder 3 days before an invoice is due, and a notice once it's
 * overdue (Stephen gets one too). Runs every 6 hours while the API is awake.
 */
@Injectable()
export class InvoiceRemindersService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InvoiceRemindersService.name);
  private timer?: NodeJS.Timeout;
  private first?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test' || !process.env.DATABASE_URL) return;
    this.first = setTimeout(() => void this.run(), 2 * 60 * 1000);
    this.timer = setInterval(() => void this.run(), 6 * HOUR);
    this.first.unref?.();
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  async run(now = new Date()) {
    if (!this.notifications) return;
    try {
      const invoices = await this.prisma.invoice.findMany({
        where: {
          status: { in: UNPAID },
          dueDate: { lte: new Date(now.getTime() + 3 * DAY) },
          OR: [{ reminderSentAt: null }, { overdueNoticeSentAt: null }],
        },
        include: { project: { select: { name: true } }, client: { select: { name: true, email: true } } },
        take: 200,
      });
      for (const inv of invoices as any[]) {
        const kind = reminderDue(inv, now);
        if (!kind) continue;
        if (kind === 'stale') {
          await this.prisma.invoice.update({ where: { id: inv.id }, data: { overdueNoticeSentAt: now, reminderSentAt: inv.reminderSentAt ?? now } });
          continue;
        }
        const balance = Number(inv.totalAmount) - Number(inv.amountPaid);
        if (balance <= 0) continue;
        const amount = money(inv.currency, balance);
        const dueText = new Date(inv.dueDate).toDateString();
        if (kind === 'due-soon') {
          await this.notifications.createNotification(inv.clientId, {
            type: NotificationType.INVOICE_ISSUED,
            title: `Reminder: invoice ${inv.invoiceNumber} is due ${dueText}`,
            message: `${amount} for ${inv.project?.name || 'your project'} is due soon. If you've already paid, tap "I've paid" on the invoice so Stephen can confirm it.`,
            link: '/invoices',
            data: { invoiceId: inv.id, ctaLabel: 'View invoice' },
          });
          await this.prisma.invoice.update({ where: { id: inv.id }, data: { reminderSentAt: now } });
        } else {
          await this.notifications.createNotification(inv.clientId, {
            type: NotificationType.INVOICE_ISSUED,
            title: `Invoice ${inv.invoiceNumber} is overdue`,
            message: `${amount} for ${inv.project?.name || 'your project'} was due ${dueText}. If you've already paid, tap "I've paid" on the invoice so Stephen can confirm it. Questions? Just message Stephen.`,
            link: '/invoices',
            data: { invoiceId: inv.id, ctaLabel: 'View invoice' },
          });
          await this.notifications.createNotificationForOwner({
            type: NotificationType.INVOICE_ISSUED,
            title: `Overdue: ${inv.invoiceNumber} (${inv.client?.name || inv.client?.email || 'client'})`,
            message: `${amount} for ${inv.project?.name || 'a project'} was due ${dueText}. The client has been reminded.`,
            link: '/admin/invoices',
            data: { invoiceId: inv.id },
          });
          // An overdue notice makes an earlier "due soon" reminder unnecessary.
          await this.prisma.invoice.update({ where: { id: inv.id }, data: { overdueNoticeSentAt: now, reminderSentAt: inv.reminderSentAt ?? now } });
        }
      }
    } catch (err: any) {
      this.logger.warn(`Invoice reminders skipped: ${err?.message || err}`);
    }
  }
}
