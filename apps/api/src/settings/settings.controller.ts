import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put, UseGuards } from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard.js';
import { AccountStatusGuard } from '../auth/guards/account-status.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { OwnerMfaGuard } from '../auth/guards/owner-mfa.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { SettingsService } from './settings.service.js';
import { EmailService } from '../notifications/services/email.service.js';

/** Payment details clients need to pay by direct transfer. Signed-in, approved accounts only. */
@Controller('settings')
@UseGuards(ClerkAuthGuard, AccountStatusGuard)
export class SettingsController {
  constructor(private settings: SettingsService) {}

  @Get('payment')
  getPayment() {
    return this.settings.getPaymentSettings();
  }
}

@Controller('admin/settings')
@UseGuards(ClerkAuthGuard, RolesGuard, OwnerMfaGuard)
@Roles('Owner')
export class OwnerSettingsController {
  constructor(
    private settings: SettingsService,
    private email: EmailService,
  ) {}

  @Get('email')
  getEmailStatus() {
    return this.email.status();
  }

  /** Sends a test email to the admin's own address and reports exactly what happened. */
  @Post('email/test')
  @HttpCode(HttpStatus.OK)
  sendTestEmail(@CurrentUser() user: AuthenticatedUser) {
    return this.email.sendDetailed({
      to: user.email,
      subject: 'Test email from your client portal',
      title: 'Email is working',
      message: 'This is a test from your client portal. Sign-up alerts, approvals, messages and invoices will be emailed like this.',
      link: '/admin',
      ctaLabel: 'Open your dashboard',
    });
  }

  @Get('payment')
  getPayment() {
    return this.settings.getPaymentSettings();
  }

  @Put('payment')
  updatePayment(@Body() body: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.settings.updatePaymentSettings(body, user.id);
  }

  @Get('saved-replies')
  getSavedReplies() {
    return this.settings.getSavedReplies();
  }

  @Put('saved-replies')
  updateSavedReplies(@Body() body: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.settings.updateSavedReplies(body, user.id);
  }
}
