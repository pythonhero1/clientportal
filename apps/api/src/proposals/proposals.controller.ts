import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard.js';
import { AccountStatusGuard } from '../auth/guards/account-status.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { OwnerMfaGuard } from '../auth/guards/owner-mfa.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ProposalsService } from './proposals.service.js';
import { AcceptProposalDto, DeclineProposalDto, SaveProposalDto } from './dto/proposal.dto.js';

@Controller('proposals')
@UseGuards(ClerkAuthGuard, AccountStatusGuard)
export class ProposalsController {
  constructor(private readonly proposals: ProposalsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.proposals.listForClient(user);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.proposals.getForClient(id, user);
  }

  @Post(':id/accept')
  accept(@Param('id') id: string, @Body() dto: AcceptProposalDto, @CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return this.proposals.accept(id, user, dto, { ip: forwarded || req.ip, userAgent: String(req.headers['user-agent'] || '') });
  }

  @Post(':id/decline')
  decline(@Param('id') id: string, @Body() dto: DeclineProposalDto, @CurrentUser() user: AuthenticatedUser) {
    return this.proposals.decline(id, user, dto);
  }
}

@Controller('admin/projects/:projectId/proposals')
@UseGuards(ClerkAuthGuard, RolesGuard, OwnerMfaGuard)
@Roles('Owner')
export class OwnerProposalsController {
  constructor(private readonly proposals: ProposalsService) {}

  @Get()
  list(@Param('projectId') projectId: string) {
    return this.proposals.listForProject(projectId);
  }

  @Post()
  create(@Param('projectId') projectId: string, @Body() dto: SaveProposalDto, @CurrentUser() user: AuthenticatedUser) {
    return this.proposals.create(projectId, dto, user.id);
  }

  @Patch(':id')
  update(@Param('projectId') projectId: string, @Param('id') id: string, @Body() dto: SaveProposalDto) {
    return this.proposals.update(projectId, id, dto);
  }

  @Post(':id/send')
  send(@Param('projectId') projectId: string, @Param('id') id: string) {
    return this.proposals.send(projectId, id);
  }

  @Delete(':id')
  remove(@Param('projectId') projectId: string, @Param('id') id: string) {
    return this.proposals.remove(projectId, id);
  }
}
