import { describe, it, expect } from 'vitest';
import { normalisePaymentSettings } from './settings.service.js';

describe('normalisePaymentSettings', () => {
  const account = { label: 'Naira account', currency: 'ngn', bankName: 'Bank', accountName: 'Oderinde Stephen', accountNumber: '0000000000' };

  it('trims values, upper-cases the currency and drops unknown fields', () => {
    const out = normalisePaymentSettings({ bankAccounts: [{ ...account, bankName: '  Bank  ', evil: '<script>' }], instructions: ' Use the invoice number ' });
    expect(out.bankAccounts[0]).toEqual({ id: 'acct_1', label: 'Naira account', currency: 'NGN', bankName: 'Bank', accountName: 'Oderinde Stephen', accountNumber: '0000000000' });
    expect(out.instructions).toBe('Use the invoice number');
  });

  it('requires the core bank fields', () => {
    expect(() => normalisePaymentSettings({ bankAccounts: [{ ...account, accountNumber: '' }] })).toThrow('missing accountNumber');
  });

  it('rejects non-text values and oversized input', () => {
    expect(() => normalisePaymentSettings({ bankAccounts: [{ ...account, bankName: { $ne: 1 } }] })).toThrow('must be text');
    expect(() => normalisePaymentSettings({ bankAccounts: Array(7).fill(account) })).toThrow('at most 6');
  });
});

describe('saved replies', () => {
  it('keeps valid replies and trims them', async () => {
    const { normaliseSavedReplies } = await import('./settings.service.js');
    expect(normaliseSavedReplies({ replies: [{ title: ' Hi ', body: ' Hello there ' }] })).toEqual([{ title: 'Hi', body: 'Hello there' }]);
  });

  it('rejects empty or oversized replies', async () => {
    const { normaliseSavedReplies } = await import('./settings.service.js');
    expect(() => normaliseSavedReplies({ replies: [{ title: '', body: 'x' }] })).toThrow();
    expect(() => normaliseSavedReplies({ replies: [{ title: 'x', body: 'y'.repeat(2001) }] })).toThrow();
    expect(() => normaliseSavedReplies({ replies: Array.from({ length: 41 }, () => ({ title: 'a', body: 'b' })) })).toThrow();
    expect(() => normaliseSavedReplies('nope')).toThrow();
  });
});
