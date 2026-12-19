import { describe, it, expect } from 'vitest';
import { invoiceStatus } from './status';
import { balanceDue } from '../../../services/invoices-api';

const base: any = { status: 'ISSUED', dueDate: '2999-01-01', totalAmount: '1000.00', amountPaid: '0.00', payments: [] };

describe('invoice status', () => {
  it('describes each state in plain words', () => {
    expect(invoiceStatus(base).label).toBe('Awaiting payment');
    expect(invoiceStatus({ ...base, dueDate: '2000-01-01' }).label).toBe('Overdue');
    expect(invoiceStatus({ ...base, payments: [{ status: 'PENDING' }] }).label).toBe('Payment under review');
    expect(invoiceStatus({ ...base, status: 'PARTIALLY_PAID' }).label).toBe('Part paid');
    expect(invoiceStatus({ ...base, status: 'PAID' }).label).toBe('Paid');
  });

  it('computes the balance without floating point drift', () => {
    expect(balanceDue({ totalAmount: '1000.10', amountPaid: '300.05' })).toBe(700.05);
    expect(balanceDue({ totalAmount: '100', amountPaid: '150' })).toBe(0);
  });
});
