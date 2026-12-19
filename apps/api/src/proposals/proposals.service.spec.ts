import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProposalsService, proposalTotals } from './proposals.service.js';

const client = { id: 'c1', role: 'Client' } as any;
const sent = {
  id: 'pr1', projectId: 'p1', createdById: 'owner', status: 'SENT', title: 'Site', currency: 'USD',
  total: 1500.5, depositPercent: 50, validUntil: null, project: { id: 'p1', name: 'Site' },
};

const makePrisma = (over: any = {}) => ({
  proposal: {
    findUnique: vi.fn().mockResolvedValue(sent),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    update: vi.fn(),
    ...over.proposal,
  },
  projectMembership: {
    findUnique: vi.fn().mockResolvedValue({ id: 'm1' }),
    findFirst: vi.fn().mockResolvedValue({ userId: 'billing' }),
    ...over.projectMembership,
  },
});

describe('proposals', () => {
  it('works out totals and deposits to the cent', () => {
    expect(proposalTotals([{ amount: 600 }, { amount: 900.5 }], 50)).toEqual({ total: 1500.5, deposit: 750.25 });
    expect(proposalTotals([{ amount: 0.1 }, { amount: 0.2 }], 100)).toEqual({ total: 0.3, deposit: 0.3 });
  });

  it('hides proposals from people outside the project', async () => {
    const prisma = makePrisma({ projectMembership: { findUnique: vi.fn().mockResolvedValue(null) } });
    await expect(new ProposalsService(prisma as any, {} as any).getForClient('pr1', client)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not let Stephen accept for the client', async () => {
    await expect(
      new ProposalsService(makePrisma() as any, {} as any).accept('pr1', { id: 'o', role: 'Owner' } as any, { fullName: 'Stephen', agree: true }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('needs a name and agreement', async () => {
    await expect(
      new ProposalsService(makePrisma() as any, {} as any).accept('pr1', client, { fullName: 'Ada Johnson', agree: false }, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts once and issues the deposit to the billing contact', async () => {
    const prisma = makePrisma();
    const invoices = { createDraft: vi.fn().mockResolvedValue({ id: 'inv1' }), issueInvoice: vi.fn() };
    await new ProposalsService(prisma as any, invoices as any).accept('pr1', client, { fullName: 'Ada Johnson', agree: true }, { ip: '1.2.3.4' });
    const draft = invoices.createDraft.mock.calls[0][1];
    expect(draft.clientId).toBe('billing');
    expect(draft.items[0]).toMatchObject({ quantity: 1, unitPrice: 750.25 });
    expect(invoices.issueInvoice).toHaveBeenCalledWith('inv1');
    expect(prisma.proposal.update).toHaveBeenCalledWith({ where: { id: 'pr1' }, data: { depositInvoiceId: 'inv1' } });
  });

  it('refuses a second acceptance', async () => {
    const prisma = makePrisma({ proposal: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) } });
    const invoices = { createDraft: vi.fn(), issueInvoice: vi.fn() };
    await expect(
      new ProposalsService(prisma as any, invoices as any).accept('pr1', client, { fullName: 'Ada Johnson', agree: true }, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(invoices.createDraft).not.toHaveBeenCalled();
  });
});
