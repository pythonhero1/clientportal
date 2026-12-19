import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller.js';
import { OwnerProjectsController } from './controllers/owner-projects.controller.js';
import { ProjectsService } from './projects.service.js';
import { WebsitesService } from './services/websites.service.js';
import { MilestonesService } from './services/milestones.service.js';
import { DocumentsService } from './services/documents.service.js';
import { OnboardingService } from './services/onboarding.service.js';
import { QuestionnaireService } from './services/questionnaire.service.js';
import { UpdatesService } from './services/updates.service.js';
import { WebsiteHealthService } from './services/website-health.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [ProjectsController, OwnerProjectsController],
  providers: [
    ProjectsService,
    WebsitesService,
    MilestonesService,
    DocumentsService,
    OnboardingService,
    QuestionnaireService,
    UpdatesService,
    WebsiteHealthService,
  ],
  exports: [
    ProjectsService,
    WebsitesService,
    MilestonesService,
    DocumentsService,
    OnboardingService,
    QuestionnaireService,
    UpdatesService,
    WebsiteHealthService,
  ],
})
export class ProjectsModule {}
