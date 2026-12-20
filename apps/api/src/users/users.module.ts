import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UserProfileController } from './controllers/user-profile.controller.js';
import { UsersService } from './users.service.js';
import { GettingStartedService } from './getting-started.service.js';
import { GettingStartedController, OwnerBriefsController } from './controllers/getting-started.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [UsersController, UserProfileController, GettingStartedController, OwnerBriefsController],
  providers: [UsersService, GettingStartedService],
  exports: [UsersService],
})
export class UsersModule {}
