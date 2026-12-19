import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface BankAccountDetails {
  id: string;
  /** e.g. "Naira account" or "USD account". */
  label: string;
  currency: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  /** Optional international routing details. */
  swiftCode?: string;
  iban?: string;
  sortCode?: string;
  routingNumber?: string;
  notes?: string;
}

export interface PaymentSettings {
  bankAccounts: BankAccountDetails[];
  /** Extra guidance shown to clients under the bank details. */
  instructions?: string;
}

const PAYMENT_KEY = 'payment';
const EMPTY: PaymentSettings = { bankAccounts: [] };
const TEXT_FIELDS = ['label', 'currency', 'bankName', 'accountName', 'accountNumber', 'swiftCode', 'iban', 'sortCode', 'routingNumber', 'notes'] as const;
const REQUIRED = ['label', 'currency', 'bankName', 'accountName', 'accountNumber'] as const;

function clean(value: unknown, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new BadRequestException('Payment details must be text.');
  const trimmed = value.trim();
  if (trimmed.length > max) throw new BadRequestException(`A payment detail is longer than ${max} characters.`);
  return trimmed || undefined;
}

/** Validates and normalises payment settings sent by the admin. */
export function normalisePaymentSettings(input: any): PaymentSettings {
  if (!input || typeof input !== 'object') throw new BadRequestException('Invalid payment settings.');
  const accounts = Array.isArray(input.bankAccounts) ? input.bankAccounts : [];
  if (accounts.length > 6) throw new BadRequestException('Add at most 6 bank accounts.');

  const bankAccounts = accounts.map((raw: any, i: number) => {
    if (!raw || typeof raw !== 'object') throw new BadRequestException('Invalid bank account.');
    const acc: any = { id: clean(raw.id, 40) || `acct_${i + 1}` };
    for (const f of TEXT_FIELDS) {
      const v = clean(raw[f], f === 'notes' ? 500 : 120);
      if (v) acc[f] = v;
    }
    for (const f of REQUIRED) {
      if (!acc[f]) throw new BadRequestException(`Bank account ${i + 1} is missing ${f}.`);
    }
    acc.currency = String(acc.currency).toUpperCase();
    return acc as BankAccountDetails;
  });

  return { bankAccounts, instructions: clean(input.instructions, 1000) };
}

export interface SavedReply {
  title: string;
  body: string;
}

const REPLIES_KEY = 'savedReplies';

/** Starting suggestions, shown until Stephen saves his own list. */
export const DEFAULT_SAVED_REPLIES: SavedReply[] = [
  { title: 'Thanks, on it', body: 'Thanks for sending this over! I’m on it and will update you by end of day tomorrow.' },
  { title: 'Ready for review', body: 'The latest version is ready for your review. Have a look when you can and let me know what you’d like changed, or approve it if you’re happy.' },
  { title: 'Need content', body: 'To keep things moving, could you share the remaining content (text and images)? A Google Drive or Dropbox link added under Files works perfectly.' },
  { title: 'Payment received', body: 'Thank you, your payment has arrived and I’ve confirmed it on the invoice.' },
  { title: 'Book a call', body: 'This might be quicker to talk through. Feel free to book a call at a time that suits you from the Meetings page.' },
];

export function normaliseSavedReplies(input: unknown): SavedReply[] {
  const list = Array.isArray((input as any)?.replies) ? (input as any).replies : Array.isArray(input) ? input : null;
  if (!list) throw new BadRequestException('Send a list of saved replies.');
  if (list.length > 40) throw new BadRequestException('You can keep up to 40 saved replies.');
  return list.map((r: any, i: number) => {
    const title = String(r?.title ?? '').trim();
    const body = String(r?.body ?? '').trim();
    if (!title || !body) throw new BadRequestException(`Reply ${i + 1} needs a title and some text.`);
    if (title.length > 80) throw new BadRequestException(`Reply ${i + 1}: keep the title under 80 characters.`);
    if (body.length > 2000) throw new BadRequestException(`Reply ${i + 1}: keep the text under 2,000 characters.`);
    return { title, body };
  });
}

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async getPaymentSettings(): Promise<PaymentSettings> {
    if (!process.env.DATABASE_URL) return EMPTY;
    const row = await this.prisma.portalSetting.findUnique({ where: { key: PAYMENT_KEY } });
    return row ? normalisePaymentSettings(row.value) : EMPTY;
  }

  async updatePaymentSettings(input: unknown, userId: string): Promise<PaymentSettings> {
    const value = normalisePaymentSettings(input);
    if (!process.env.DATABASE_URL) return value;
    await this.prisma.portalSetting.upsert({
      where: { key: PAYMENT_KEY },
      create: { key: PAYMENT_KEY, value: value as any, updatedById: userId },
      update: { value: value as any, updatedById: userId },
    });
    return value;
  }

  async getSavedReplies(): Promise<SavedReply[]> {
    if (!process.env.DATABASE_URL) return DEFAULT_SAVED_REPLIES;
    const row = await this.prisma.portalSetting.findUnique({ where: { key: REPLIES_KEY } });
    return row ? normaliseSavedReplies(row.value) : DEFAULT_SAVED_REPLIES;
  }

  async updateSavedReplies(input: unknown, userId: string): Promise<SavedReply[]> {
    const replies = normaliseSavedReplies(input);
    if (!process.env.DATABASE_URL) return replies;
    await this.prisma.portalSetting.upsert({
      where: { key: REPLIES_KEY },
      create: { key: REPLIES_KEY, value: replies as any, updatedById: userId },
      update: { value: replies as any, updatedById: userId },
    });
    return replies;
  }
}
