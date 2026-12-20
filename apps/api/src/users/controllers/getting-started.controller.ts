import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard.js';
import { AccountStatusGuard } from '../../auth/guards/account-status.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { OwnerMfaGuard } from '../../auth/guards/owner-mfa.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator.js';
import { GettingStartedService } from '../getting-started.service.js';

/** The signed-in client's own welcome checklist and project brief. */
@Controller('me')
@UseGuards(ClerkAuthGuard, AccountStatusGuard)
export class GettingStartedController {
  constructor(private readonly gettingStarted: GettingStartedService) {}

  @Get('getting-started')
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.gettingStarted.get(user.id);
  }

  @Get('brief')
  getBrief(@CurrentUser() user: AuthenticatedUser) {
    return this.gettingStarted.getBrief(user.id);
  }

  @Put('brief')
  saveBrief(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.gettingStarted.saveBrief(user.id, body);
  }
}

@Controller('admin/briefs')
@UseGuards(ClerkAuthGuard, RolesGuard, OwnerMfaGuard)
@Roles('Owner')
export class OwnerBriefsController {
  constructor(private readonly gettingStarted: GettingStartedService) {}

  @Get()
  list() {
    return this.gettingStarted.listBriefs();
  }
}
