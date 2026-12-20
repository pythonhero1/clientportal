import { Module } from '@nestjs/common';
import { InvoicesController } from './invoices.controller.js';
import { OwnerInvoicesController } from './controllers/owner-invoices.controller.js';
import { InvoicesService } from './services/invoices.service.js';
import { PdfService } from './services/pdf.service.js';
import { InvoiceRemindersService } from './services/invoice-reminders.service.js';
import { DesignatedBillingContactGuard } from './guards/designated-billing-contact.guard.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SettingsModule } from '../settings/settings.module.js';

@Module({
  imports: [NotificationsModule, SettingsModule],
  controllers: [InvoicesController, OwnerInvoicesController],
  providers: [InvoicesService, PdfService, InvoiceRemindersService, DesignatedBillingContactGuard],
  exports: [InvoicesService, PdfService],
})
export class InvoicesModule {}
