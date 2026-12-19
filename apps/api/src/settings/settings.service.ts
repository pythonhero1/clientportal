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
}
