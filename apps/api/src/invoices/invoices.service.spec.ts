import { describe, it, expect, beforeEach } from 'vitest';
import { InvoicesService } from './services/invoices.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InvoiceStatus, PaymentMethod, PaymentRecordStatus } from '@prisma/client';

describe('InvoicesService (Unit)', () => {
  let service: InvoicesService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {};
    service = new InvoicesService(prismaMock as PrismaService);
  });

  describe('Decimal Calculations & Draft Creation', () => {
    it('computes exact subtotal, 7.5% tax, and total without floating point drift', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        currency: 'USD',
        dueDate: '2026-11-15T00:00:00.000Z',
        taxRate: 7.5,
        items: [
          { description: 'Initial Milestone: System Architecture', quantity: 1, unitPrice: 1500.0 },
          { description: 'Consulting & Design Tokens', quantity: 2, unitPrice: 250.0 },
        ],
      });

      // 1500 + 500 = 2000.00
      expect(draft.subtotal).toBe('2000.00');
      // 2000 * 7.5% = 150.00
      expect(draft.taxAmount).toBe('150.00');
      // 2000 + 150 = 2150.00
      expect(draft.totalAmount).toBe('2150.00');
      expect(draft.status).toBe(InvoiceStatus.DRAFT);
      expect(draft.invoiceNumber).toBeNull();
      expect(draft.items.length).toBe(2);
    });
  });

  describe('Invoice Issuance & Sequential Numbering', () => {
    it('issues a draft invoice and allocates a sequential unique serial number', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Feature Milestone', quantity: 1, unitPrice: 1000.0 }],
      });

      const issued = await service.issueInvoice(draft.id);
      expect(issued.status).toBe(InvoiceStatus.ISSUED);
      expect(issued.issuedAt).toBeDefined();
      expect(issued.invoiceNumber).toMatch(/^INV-\d{4}-\d{4}$/);
    });

    it('rejects issuing an invoice that is already issued', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Item 1', quantity: 1, unitPrice: 500.0 }],
      });

      await service.issueInvoice(draft.id);
      await expect(service.issueInvoice(draft.id)).rejects.toThrow('Only DRAFT invoices can be issued.');
    });
  });

  describe('Payment Settlement & Status Progression', () => {
    it('records partial payment and updates status to PARTIALLY_PAID', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Project Phase', quantity: 1, unitPrice: 2000.0 }],
      });
      const issued = await service.issueInvoice(draft.id);

      const updated = await service.recordPayment(issued.id, 'owner_1', {
        amount: 800.0,
        method: PaymentMethod.BANK_TRANSFER,
        reference: 'WIRE-889922',
      });

      expect(updated.status).toBe(InvoiceStatus.PARTIALLY_PAID);
      expect(updated.amountPaid).toBe('800.00');
      expect(updated.paidAt).toBeNull();
      expect(updated.payments.length).toBe(1);
      expect(updated.payments[0].status).toBe(PaymentRecordStatus.CONFIRMED);
    });

    it('transitions to PAID and stamps paidAt when settled in full', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Project Phase', quantity: 1, unitPrice: 1000.0 }],
      });
      const issued = await service.issueInvoice(draft.id);

      const settled = await service.recordPayment(issued.id, 'owner_1', {
        amount: 1000.0,
        method: PaymentMethod.BANK_TRANSFER,
        reference: 'WIRE-1000-FULL',
      });

      expect(settled.status).toBe(InvoiceStatus.PAID);
      expect(settled.amountPaid).toBe('1000.00');
      expect(settled.paidAt).toBeDefined();
    });
  });

  describe('Client Payment Evidence & Anti-Enumeration Scoping', () => {
    it('allows client to submit payment reference, creating PENDING record', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_1',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Design Sprint', quantity: 1, unitPrice: 1200.0 }],
      });
      const issued = await service.issueInvoice(draft.id);

      const evidence = await service.submitPaymentEvidence(issued.id, 'client_1', {
        reference: 'TXN-CLIENT-999',
        evidenceNote: 'Transfer sent from Access Bank checking account',
      });

      expect(evidence.status).toBe(PaymentRecordStatus.PENDING);
      expect(evidence.reference).toBe('TXN-CLIENT-999');
    });

    it('hides DRAFT invoices from Client project queries', async () => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_secret',
        clientId: 'client_1',
        dueDate: '2026-11-01T00:00:00.000Z',
        items: [{ description: 'Private Draft', quantity: 1, unitPrice: 5000.0 }],
      });

      // Query as Client
      const clientView = await service.getInvoicesForProject('proj_secret', true);
      expect(clientView.find((i) => i.id === draft.id)).toBeUndefined();

      // Query as Owner
      const ownerView = await service.getInvoicesForProject('proj_secret', false);
      expect(ownerView.find((i) => i.id === draft.id)).toBeDefined();
    });
  });

  describe('Direct payment review', () => {
    const issue = async (total = 1000) => {
      const draft = await service.createDraft('owner_1', {
        projectId: 'proj_pay',
        clientId: 'client_1',
        dueDate: '2027-01-15T00:00:00.000Z',
        items: [{ description: 'Website build', quantity: 1, unitPrice: total }],
      });
      return service.issueInvoice(draft.id);
    };

    it("refuses a payment report for another project's invoice", async () => {
      const inv = await issue();
      await expect(
        service.submitPaymentEvidence(inv.id, 'client_1', { reference: 'TRX1' }, 'proj_other'),
      ).rejects.toThrow('Invoice not found');
    });

    it('refuses a reported amount above the balance due', async () => {
      const inv = await issue(500);
      await expect(
        service.submitPaymentEvidence(inv.id, 'client_1', { reference: 'TRX1', amount: 600 }, 'proj_pay'),
      ).rejects.toThrow('more than the balance due');
    });

    it('approves a report as partial, then the rest as full', async () => {
      const inv = await issue(1000);
      const first = await service.submitPaymentEvidence(inv.id, 'client_1', { reference: 'TRX1', amount: 400, proofUrl: 'https://drive.google.com/file/d/abc' }, 'proj_pay');
      expect(first.proofUrl).toBe('https://drive.google.com/file/d/abc');

      const afterPartial: any = await service.reviewPayment(inv.id, first.id, 'owner_1', { decision: 'PARTIAL', amount: 300, note: 'Received 300 so far' });
      expect(afterPartial.status).toBe(InvoiceStatus.PARTIALLY_PAID);
      expect(afterPartial.amountPaid).toBe('300.00');

      const second = await service.submitPaymentEvidence(inv.id, 'client_1', { reference: 'TRX2' }, 'proj_pay');
      expect(second.amount).toBe('700.00');
      const afterFull: any = await service.reviewPayment(inv.id, second.id, 'owner_1', { decision: 'FULL' });
      expect(afterFull.status).toBe(InvoiceStatus.PAID);
      expect(afterFull.amountPaid).toBe('1000.00');

      await expect(service.reviewPayment(inv.id, second.id, 'owner_1', { decision: 'FULL' })).rejects.toThrow('already been reviewed');
    });

    it('rejects a report without changing the balance, and needs an amount for partial', async () => {
      const inv = await issue(800);
      const rep = await service.submitPaymentEvidence(inv.id, 'client_1', { reference: 'TRX9' }, 'proj_pay');
      await expect(service.reviewPayment(inv.id, rep.id, 'owner_1', { decision: 'PARTIAL' })).rejects.toThrow('Enter the amount');
      const after: any = await service.reviewPayment(inv.id, rep.id, 'owner_1', { decision: 'REJECT', note: 'Not received' });
      expect(after.status).toBe(InvoiceStatus.ISSUED);
      expect(after.payments.find((p: any) => p.id === rep.id).status).toBe(PaymentRecordStatus.REJECTED);
    });
  });
});
