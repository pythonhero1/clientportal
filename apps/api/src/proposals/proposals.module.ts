import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { ProposalsService } from './proposals.service.js';
import { OwnerProposalsController, ProposalsController } from './proposals.controller.js';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule, InvoicesModule],
  controllers: [ProposalsController, OwnerProposalsController],
  providers: [ProposalsService],
})
export class ProposalsModule {}
