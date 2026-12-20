import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SettingsService } from './settings.service.js';
import { OwnerSettingsController, SettingsController } from './settings.controller.js';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [SettingsController, OwnerSettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
