import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/services/notifications.service.js';
import { InvoicesService } from '../invoices/services/invoices.service.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { AcceptProposalDto, DeclineProposalDto, SaveProposalDto } from './dto/proposal.dto.js';

const clean = (v?: string | null) => {
  const t = (v ?? '').trim();
  return t ? t : null;
};

/** Rounds to cents without floating-point drift. */
const cents = (n: number) => Math.round(n * 100) / 100;

export function proposalTotals(items: Array<{ amount: number }>, depositPercent: number) {
  const total = cents(items.reduce((sum, i) => sum + Number(i.amount || 0), 0));
  const deposit = cents((total * depositPercent) / 100);
  return { total, deposit };
}

@Injectable()
export class ProposalsService {
  private readonly logger = new Logger(ProposalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoicesService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  // ── Stephen ────────────────────────────────────────────────

  listForProject(projectId: string) {
    return this.prisma.proposal.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' } });
  }

  async create(projectId: string, dto: SaveProposalDto, ownerId: string) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) throw new NotFoundException('Project not found.');
    return this.prisma.proposal.create({ data: { projectId, createdById: ownerId, ...this.fields(dto) } });
  }

  async update(projectId: string, id: string, dto: SaveProposalDto) {
    const p = await this.findInProject(projectId, id);
    if (p.status !== 'DRAFT') throw new BadRequestException('Only drafts can be edited. Create a new proposal instead.');
    return this.prisma.proposal.update({ where: { id }, data: this.fields(dto) });
  }

  async send(projectId: string, id: string) {
    const p = await this.findInProject(projectId, id);
    if (p.status !== 'DRAFT' && p.status !== 'SENT') throw new BadRequestException('This proposal has already been answered.');
    const sent = await this.prisma.proposal.update({ where: { id }, data: { status: 'SENT', sentAt: new Date() } });
    const members = await this.prisma.projectMembership.findMany({ where: { projectId }, select: { userId: true } });
    for (const m of members) {
      await this.notifications
        ?.createNotification(m.userId, {
          type: NotificationType.SYSTEM_ALERT,
          title: `Proposal ready: ${p.title}`,
          message: `Stephen has sent you a proposal (${p.currency} ${Number(p.total).toLocaleString('en-US', { minimumFractionDigits: 2 })}). Review it and accept when you’re ready.`,
          link: `/proposals?id=${id}`,
          data: { proposalId: id, projectId },
        })
        .catch(() => {});
    }
    return sent;
  }

  async remove(projectId: string, id: string) {
    const p = await this.findInProject(projectId, id);
    if (p.status === 'ACCEPTED') throw new BadRequestException('An accepted proposal can’t be deleted.');
    await this.prisma.proposal.delete({ where: { id } });
    return { id, deleted: true };
  }

  // ── Client ─────────────────────────────────────────────────

  /** Proposals the client can see: sent or answered, on projects they belong to. */
  async listForClient(user: AuthenticatedUser) {
    const where: Prisma.ProposalWhereInput =
      user.role === 'Owner'
        ? { status: { not: 'DRAFT' } }
        : { status: { not: 'DRAFT' }, project: { memberships: { some: { userId: user.id } } } };
    return this.prisma.proposal.findMany({
      where,
      orderBy: { sentAt: 'desc' },
      include: { project: { select: { id: true, name: true } } },
    });
  }

  async getForClient(id: string, user: AuthenticatedUser) {
    const p = await this.prisma.proposal.findUnique({ where: { id }, include: { project: { select: { id: true, name: true } } } });
    if (!p || p.status === 'DRAFT') throw new NotFoundException('Proposal not found.');
    await this.assertMember(p.projectId, user);
    return p;
  }

  async accept(id: string, user: AuthenticatedUser, dto: AcceptProposalDto, meta: { ip?: string; userAgent?: string }) {
    if (user.role === 'Owner') throw new ForbiddenException('Only the client can accept a proposal.');
    const p = await this.getForClient(id, user);
    if (p.status !== 'SENT') throw new BadRequestException('This proposal has already been answered.');
    if (p.validUntil && p.validUntil.getTime() < Date.now()) {
      throw new BadRequestException('This proposal has expired. Message Stephen for an updated one.');
    }
    const fullName = clean(dto.fullName);
    if (!dto.agree || !fullName || fullName.length < 3) {
      throw new BadRequestException('Type your full name and tick the box to accept.');
    }

    // Only one acceptance can win, even if the button is pressed twice.
    const claimed = await this.prisma.proposal.updateMany({
      where: { id, status: 'SENT' },
      data: {
        status: 'ACCEPTED',
        respondedAt: new Date(),
        respondedById: user.id,
        acceptedName: fullName,
        acceptedIp: meta.ip?.slice(0, 100),
        acceptedUserAgent: meta.userAgent?.slice(0, 300),
      },
    });
    if (claimed.count === 0) throw new BadRequestException('This proposal has already been answered.');

    const depositInvoiceId = await this.issueDeposit(p, user.id).catch((err) => {
      this.logger.error(`Deposit invoice for proposal ${id} failed: ${err?.message || err}`);
      return null;
    });
    if (depositInvoiceId) {
      await this.prisma.proposal.update({ where: { id }, data: { depositInvoiceId } });
    }

    await this.notifications
      ?.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: `Proposal accepted: ${p.title}`,
        message: `${fullName} accepted the proposal for ${p.project.name}.${depositInvoiceId ? ' The deposit invoice has been sent.' : ' Create the deposit invoice from Billing.'}`,
        link: `/admin/projects/${p.projectId}`,
        data: { proposalId: id },
      })
      .catch(() => {});

    return this.prisma.proposal.findUnique({ where: { id }, include: { project: { select: { id: true, name: true } } } });
  }

  async decline(id: string, user: AuthenticatedUser, dto: DeclineProposalDto) {
    if (user.role === 'Owner') throw new ForbiddenException('Only the client can decline a proposal.');
    const p = await this.getForClient(id, user);
    const reason = clean(dto.reason);
    const claimed = await this.prisma.proposal.updateMany({
      where: { id, status: 'SENT' },
      data: { status: 'DECLINED', respondedAt: new Date(), respondedById: user.id, declineReason: reason },
    });
    if (claimed.count === 0) throw new BadRequestException('This proposal has already been answered.');
    await this.notifications
      ?.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: `Proposal declined: ${p.title}`,
        message: reason ? `Reason: ${reason}` : 'No reason given.',
        link: `/admin/projects/${p.projectId}`,
        data: { proposalId: id },
      })
      .catch(() => {});
    return { id, status: 'DECLINED' };
  }

  // ── Helpers ────────────────────────────────────────────────

  private fields(dto: SaveProposalDto) {
    const title = clean(dto.title);
    if (!title) throw new BadRequestException('Give the proposal a title.');
    const items = dto.items
      .map((i) => ({ description: (i.description || '').trim(), amount: cents(Number(i.amount)) }))
      .filter((i) => i.description);
    if (!items.length) throw new BadRequestException('Add at least one priced item.');
    const depositPercent = dto.depositPercent ?? 50;
    const { total } = proposalTotals(items, depositPercent);
    if (total <= 0) throw new BadRequestException('The total must be more than zero.');
    return {
      title,
      summary: clean(dto.summary),
      scope: clean(dto.scope),
      timeline: clean(dto.timeline),
      terms: clean(dto.terms),
      items,
      currency: (dto.currency || 'USD').toUpperCase(),
      total: new Prisma.Decimal(total.toFixed(2)),
      depositPercent,
      validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
    };
  }

  private async findInProject(projectId: string, id: string) {
    const p = await this.prisma.proposal.findFirst({ where: { id, projectId } });
    if (!p) throw new NotFoundException('Proposal not found.');
    return p;
  }

  private async assertMember(projectId: string, user: AuthenticatedUser) {
    if (user.role === 'Owner') return;
    const m = await this.prisma.projectMembership.findUnique({
      where: { projectId_userId: { projectId, userId: user.id } },
      select: { id: true },
    });
    if (!m) throw new NotFoundException('Proposal not found.');
  }

  /** Creates and issues the deposit invoice, billed to the project's billing contact (or whoever accepted). */
  private async issueDeposit(p: { id: string; projectId: string; createdById: string; title: string; currency: string; total: Prisma.Decimal; depositPercent: number }, acceptedById: string) {
    if (p.depositPercent <= 0) return null;
    const { deposit } = proposalTotals([{ amount: Number(p.total) }], p.depositPercent);
    if (deposit <= 0) return null;
    const billing = await this.prisma.projectMembership.findFirst({
      where: { projectId: p.projectId, isDesignatedBillingContact: true },
      select: { userId: true },
    });
    const due = new Date(Date.now() + 7 * 86400000);
    const draft: any = await this.invoices.createDraft(p.createdById, {
      projectId: p.projectId,
      clientId: billing?.userId || acceptedById,
      currency: p.currency,
      dueDate: due.toISOString(),
      notes: `Deposit to start work, as agreed in the proposal “${p.title}”.`,
      items: [{ description: `${p.depositPercent}% deposit: ${p.title}`, quantity: 1, unitPrice: deposit }],
    } as any);
    await this.invoices.issueInvoice(draft.id);
    return draft.id as string;
  }
}
