import { Injectable, Optional, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/services/notifications.service.js';
import { NotificationType } from '@prisma/client';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { OnboardingService } from './services/onboarding.service.js';

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private onboardingService: OnboardingService,
    @Optional() private notifications?: NotificationsService,
  ) {}

  async getProjectsForUser(user: AuthenticatedUser) {
    if (!process.env.DATABASE_URL) {
      return [];
    }

    if (user.role === 'Owner') {
      return this.prisma.project.findMany({
        include: {
          websites: true,
          milestones: { orderBy: { orderIndex: 'asc' } },
          memberships: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return this.prisma.project.findMany({
      where: {
        memberships: {
          some: {
            userId: user.id,
          },
        },
      },
      include: {
        websites: true,
        milestones: { orderBy: { orderIndex: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getProjectById(projectId: string, user: AuthenticatedUser) {
    if (!process.env.DATABASE_URL) {
      throw new NotFoundException('Project not found.');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        memberships: {
          where: user.role === 'Owner' ? undefined : { userId: user.id },
        },
        websites: true,
        milestones: { orderBy: { orderIndex: 'asc' } },
        documents: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    if (user.role !== 'Owner' && project.memberships.length === 0) {
      throw new NotFoundException('Project not found.');
    }

    return project;
  }

  async getClientOverview(user: AuthenticatedUser) {
    const projects = await this.getProjectsForUser(user);

    if (!projects || projects.length === 0) {
      return {
        hasActiveProject: false,
        message: 'No active project engagement assigned.',
      };
    }

    const activeProject = projects[0];
    const projectId = activeProject.id;

    if (!process.env.DATABASE_URL) {
      return {
        hasActiveProject: true,
        activeProject: {
          id: projectId,
          name: activeProject.name,
          description: activeProject.description,
          status: activeProject.status,
        },
        currentMilestone: {
          title: 'Design System & Wireframes',
          status: 'AWAITING_REVIEW',
          dueDate: new Date(Date.now() + 86400000 * 2).toISOString(),
        },
        websites: [
          { name: 'Staging Environment', url: 'https://staging.example.com', environment: 'STAGING', status: 'LIVE' },
          { name: 'Production Website', url: 'https://example.com', environment: 'PRODUCTION', status: 'DRAFT' },
        ],
        onboarding: {
          completedSteps: 2,
          totalSteps: 6,
          isKickoffApproved: activeProject.status === 'ACTIVE',
        },
        recentActivity: [
          { id: 'act_1', action: 'Design sign-off requested', timestamp: new Date(Date.now() - 3600000 * 4).toISOString() },
          { id: 'act_2', action: 'Creative brief document attached', timestamp: new Date(Date.now() - 86400000).toISOString() },
        ],
      };
    }

    const [milestones, websites, onboarding, latestUpdate] = await Promise.all([
      this.prisma.milestone.findMany({
        where: { projectId },
        orderBy: { orderIndex: 'asc' },
      }),
      this.prisma.website.findMany({
        where: { projectId },
      }),
      this.onboardingService.getOnboardingProgress(projectId),
      this.prisma.projectUpdate.findFirst({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
    ]);

    const currentMilestone = milestones.find((m) => m.status === 'AWAITING_REVIEW' || m.status === 'IN_PROGRESS') || milestones[0];

    return {
      hasActiveProject: true,
      activeProject: {
        id: activeProject.id,
        name: activeProject.name,
        description: activeProject.description,
        status: activeProject.status,
      },
      currentMilestone,
      latestUpdate,
      websites,
      onboarding,
      milestones,
    };
  }

  async getProjectWorkspace(projectId: string, user: AuthenticatedUser) {
    const project = await this.getProjectById(projectId, user);

    if (!process.env.DATABASE_URL) {
      return {
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
        },
        websites: [],
        milestones: [],
        documents: [],
        isDesignatedApprover: user.role === 'Owner',
      };
    }

    const [websites, milestones, documents, membership] = await Promise.all([
      this.prisma.website.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.milestone.findMany({ where: { projectId }, orderBy: { orderIndex: 'asc' } }),
      this.prisma.driveDocument.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.projectMembership.findFirst({ where: { projectId, userId: user.id } }),
    ]);

    return {
      project,
      websites,
      milestones,
      documents,
      isDesignatedApprover: user.role === 'Owner' || !!membership?.isDesignatedApprover,
    };
  }

  async createProject(dto: CreateProjectDto, ownerId: string) {
    if (!process.env.DATABASE_URL) {
      return {
        id: `proj_${Date.now()}`,
        name: dto.name,
        description: dto.description || null,
        status: 'ONBOARDING',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const created = await this.prisma.$transaction(async (tx) => {
      // 1. Create project record
      const project = await tx.project.create({
        data: {
          name: dto.name,
          description: dto.description,
          status: 'ONBOARDING',
        },
      });

      // 2. Assign client membership with designated approver by default
      await tx.projectMembership.create({
        data: {
          projectId: project.id,
          userId: dto.clientId,
          isDesignatedApprover: true,
          isDesignatedBillingContact: true,
        },
      });

      // 3. Create initial websites if provided
      if (dto.initialWebsites && dto.initialWebsites.length > 0) {
        for (const web of dto.initialWebsites) {
          await tx.website.create({
            data: {
              projectId: project.id,
              name: web.name,
              url: web.url,
              environment: (web.environment as any) || 'STAGING',
              status: (web.status as any) || 'DRAFT',
            },
          });
        }
      }

      // 4. Initialize 6 onboarding steps
      await this.onboardingService.initializeSteps(project.id, tx);

      // 5. Initialize default baseline milestones
      const baselineMilestones = [
        { title: 'Project Kickoff & Discovery', description: 'Onboarding questionnaire, requirements alignment, and scope freeze.', orderIndex: 0 },
        { title: 'Design System & Interactive Shell', description: 'Responsive layouts across desktop, tablet, and mobile in both themes.', orderIndex: 1 },
        { title: 'Core Application Development', description: 'Backend service integration, API endpoints, and database workflows.', orderIndex: 2 },
        { title: 'Staging QA & Production Launch', description: 'Full verification checklist, accessibility review, and production handoff.', orderIndex: 3 },
      ];

      for (const m of baselineMilestones) {
        await tx.milestone.create({
          data: {
            projectId: project.id,
            title: m.title,
            description: m.description,
            orderIndex: m.orderIndex,
            status: m.orderIndex === 0 ? 'IN_PROGRESS' : 'PLANNED',
          },
        });
      }

      // 6. Write audit log
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'ProjectCreated',
          targetType: 'Project',
          targetId: project.id,
          metadata: {
            name: dto.name,
            assignedClient: dto.clientId,
          },
        },
      });

      return project;
    });

    await this.notifications
      ?.notifyProjectClients(created.id, {
        type: NotificationType.SYSTEM_ALERT,
        title: `Your project workspace is ready: ${created.name}`,
        message: 'Stephen has set up your project. Finish the getting-started steps so work can begin.',
        link: '/onboarding',
        data: { projectId: created.id, ctaLabel: 'See your next steps' },
      })
      .catch(() => {});
    return created;
  }

  async updateProject(projectId: string, dto: UpdateProjectDto, ownerId: string) {
    if (!process.env.DATABASE_URL) {
      return { id: projectId, ...dto, updatedAt: new Date().toISOString() };
    }

    const before = await this.prisma.project.findUnique({ where: { id: projectId }, select: { status: true } });
    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        name: dto.name,
        description: dto.description,
        status: dto.status as any,
        kickoffNotes: dto.kickoffNotes,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: ownerId,
        action: 'ProjectUpdated',
        targetType: 'Project',
        targetId: projectId,
        metadata: { changes: dto as any },
      },
    });

    if (dto.status === 'COMPLETED' && before?.status !== 'COMPLETED') {
      await this.sendCompletionThanks(projectId, updated.name);
    }

    return updated;
  }

  /** Thanks the client when a project is completed and asks for a review and referrals. */
  private async sendCompletionThanks(projectId: string, projectName: string) {
    if (!this.notifications) return;
    const reviewUrl = (process.env.REVIEW_URL || '').trim();
    const safeReview = /^https:\/\//i.test(reviewUrl) ? reviewUrl : '';
    const message = safeReview
      ? `Thank you for working with me on ${projectName}! If you're happy with the result, a short review would mean a lot: ${safeReview}\n\nAnd if you know anyone who needs a website, I'd love an introduction.`
      : `Thank you for working with me on ${projectName}! If you're happy with the result, I'd be grateful for a few words I can share as a testimonial. Just reply in Messages.\n\nAnd if you know anyone who needs a website, I'd love an introduction.`;
    const members = await this.prisma.projectMembership.findMany({ where: { projectId }, select: { userId: true } });
    for (const m of members) {
      await this.notifications
        .createNotification(m.userId, {
          type: NotificationType.MILESTONE_UPDATED,
          title: `${projectName} is complete 🎉`,
          message,
          link: '/messages',
          data: { projectId, reviewUrl: safeReview || undefined },
        })
        .catch(() => {});
    }
  }

  async deleteProject(projectId: string, ownerId: string) {
    if (!process.env.DATABASE_URL) {
      return { success: true };
    }

    await this.prisma.project.delete({
      where: { id: projectId },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: ownerId,
        action: 'ProjectDeleted',
        targetType: 'Project',
        targetId: projectId,
      },
    });

    return { success: true };
  }
}
