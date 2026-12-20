import { NotificationsService } from '../../notifications/services/notifications.service.js';
import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdateOnboardingStepDto } from '../dto/update-onboarding-step.dto.js';
import { CredentialStatusDto } from '../dto/credential-status.dto.js';

@Injectable()
export class OnboardingService {
  constructor(
    private prisma: PrismaService,
    @Optional() private notifications?: NotificationsService,
  ) {}

  /** Pass the caller's transaction client so the steps see a project created in the same transaction. */
  async initializeSteps(projectId: string, db: Pick<PrismaService, 'onboardingStep'> = this.prisma) {
    if (!process.env.DATABASE_URL) return;

    const stepKeys = [
      'CONTACT_DETAILS',
      'QUESTIONNAIRE',
      'BRAND_ASSETS',
      'CONTENT_UPLOAD',
      'ACCESS_CREDENTIALS',
      'KICKOFF_APPROVAL',
    ];

    for (const key of stepKeys) {
      await db.onboardingStep.upsert({
        where: {
          projectId_stepKey: {
            projectId,
            stepKey: key as any,
          },
        },
        update: {},
        create: {
          projectId,
          stepKey: key as any,
          status: key === 'CONTACT_DETAILS' ? 'COMPLETED' : 'NOT_STARTED',
        },
      });
    }
  }

  async getOnboardingProgress(projectId: string) {
    if (!process.env.DATABASE_URL) {
      return buildOnboarding(projectId, { stored: {}, questionnaire: null, docCategories: [], hasCall: false, kickoff: false });
    }

    const [stored, questionnaire, docs, call, project] = await Promise.all([
      this.prisma.onboardingStep.findMany({ where: { projectId } }),
      this.prisma.questionnaireResponse.findUnique({ where: { projectId }, select: { isDraft: true, submittedAt: true } }),
      this.prisma.driveDocument.findMany({ where: { projectId }, select: { category: true } }),
      this.prisma.meeting.findFirst({ where: { projectId, status: { in: ['ACCEPTED', 'RESCHEDULED'] } }, select: { id: true } }),
      this.prisma.project.findUnique({ where: { id: projectId }, select: { status: true, kickoffApprovedAt: true } }),
    ]);

    return buildOnboarding(projectId, {
      stored: Object.fromEntries(stored.map((s) => [s.stepKey, s.status])),
      questionnaire,
      docCategories: docs.map((d) => d.category),
      hasCall: !!call,
      kickoff: project?.status === 'ACTIVE' || !!project?.kickoffApprovedAt,
    });
  }

  async updateStep(projectId: string, stepKey: string, dto: UpdateOnboardingStepDto, userId?: string) {
    if (!CLIENT_MARKABLE_STEPS.includes(stepKey as any)) {
      throw new BadRequestException('This step updates itself. Kickoff is confirmed by Stephen.');
    }
    if (!process.env.DATABASE_URL) {
      return {
        projectId,
        stepKey,
        status: dto.status,
        metadata: dto.metadata,
        updatedAt: new Date().toISOString(),
      };
    }

    return this.prisma.onboardingStep.upsert({
      where: {
        projectId_stepKey: {
          projectId,
          stepKey: stepKey as any,
        },
      },
      update: {
        status: dto.status as any,
        metadata: dto.metadata,
        completedAt: dto.status === 'COMPLETED' ? new Date() : null,
        completedById: dto.status === 'COMPLETED' ? userId : null,
      },
      create: {
        projectId,
        stepKey: stepKey as any,
        status: dto.status as any,
        metadata: dto.metadata,
        completedAt: dto.status === 'COMPLETED' ? new Date() : null,
        completedById: dto.status === 'COMPLETED' ? userId : null,
      },
    });
  }

  async saveCredentialStatus(projectId: string, dto: CredentialStatusDto, _userId?: string) {
    // Explicit safety assertion: reject any payload containing password strings or tokens
    const rawDto = dto as any;
    if (rawDto.password || rawDto.secret || rawDto.token) {
      throw new BadRequestException('Security violation: passwords or secret tokens must never be submitted.');
    }

    if (!process.env.DATABASE_URL) {
      return {
        id: `cred_${Date.now()}`,
        projectId,
        platformName: dto.platformName,
        method: dto.method,
        status: dto.status || 'INVITATION_SENT',
        instructions: dto.instructions || null,
        createdAt: new Date().toISOString(),
      };
    }

    // Record request/status and update Step 5
    const cred = await this.prisma.credentialAccessRequest.create({
      data: {
        projectId,
        platformName: dto.platformName,
        method: dto.method as any,
        status: (dto.status as any) || 'INVITATION_SENT',
        instructions: dto.instructions,
      },
    });

    await this.prisma.onboardingStep.upsert({
      where: {
        projectId_stepKey: {
          projectId,
          stepKey: 'ACCESS_CREDENTIALS',
        },
      },
      update: {
        status: 'AWAITING_REVIEW',
        metadata: {
          lastPlatform: dto.platformName,
          lastMethod: dto.method,
          updatedAt: new Date().toISOString(),
        },
      },
      create: {
        projectId,
        stepKey: 'ACCESS_CREDENTIALS',
        status: 'AWAITING_REVIEW',
        metadata: {
          lastPlatform: dto.platformName,
          lastMethod: dto.method,
        },
      },
    });

    return cred;
  }

  async approveKickoff(projectId: string, ownerId: string, notes?: string) {
    if (!process.env.DATABASE_URL) {
      return {
        projectId,
        status: 'ACTIVE',
        kickoffApprovedAt: new Date().toISOString(),
        kickoffApprovedById: ownerId,
        kickoffNotes: notes || 'Kickoff confirmed by Stephen.',
      };
    }

    const approved = await this.prisma.$transaction(async (tx) => {
      // 1. Update Project status to ACTIVE
      const project = await tx.project.update({
        where: { id: projectId },
        data: {
          status: 'ACTIVE',
          kickoffApprovedAt: new Date(),
          kickoffApprovedById: ownerId,
          kickoffNotes: notes,
        },
      });

      // 2. Mark Step 6 (KICKOFF_APPROVAL) as COMPLETED
      await tx.onboardingStep.upsert({
        where: {
          projectId_stepKey: {
            projectId,
            stepKey: 'KICKOFF_APPROVAL',
          },
        },
        update: {
          status: 'COMPLETED',
          completedAt: new Date(),
          completedById: ownerId,
        },
        create: {
          projectId,
          stepKey: 'KICKOFF_APPROVAL',
          status: 'COMPLETED',
          completedAt: new Date(),
          completedById: ownerId,
        },
      });

      // 3. Write immutable audit log
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'KickoffApproved',
          targetType: 'Project',
          targetId: projectId,
          metadata: {
            notes: notes || 'Owner confirmed project onboarding kickoff.',
          },
        },
      });

      return project;
    });

    await this.notifications
      ?.notifyProjectClients(projectId, {
        type: NotificationType.MILESTONE_UPDATED,
        title: `Kickoff confirmed: ${approved.name}`,
        message: notes?.trim()
          ? `Work on your project has started. Stephen's note: ${notes.trim().slice(0, 300)}`
          : 'Work on your project has started. You can follow progress, milestones and updates in your portal.',
        link: `/projects/${projectId}`,
        data: { projectId },
      })
      .catch(() => {});
    return approved;
  }
}

/** Steps a client can mark done themselves; the rest are worked out from what has happened. */
export const CLIENT_MARKABLE_STEPS = ['BRAND_ASSETS', 'CONTENT_UPLOAD', 'ACCESS_CREDENTIALS'] as const;

type StepState = 'NOT_STARTED' | 'IN_PROGRESS' | 'AWAITING_REVIEW' | 'COMPLETED';

export interface OnboardingFacts {
  stored: Record<string, string>;
  questionnaire: { isDraft: boolean; submittedAt: Date | null } | null;
  docCategories: string[];
  hasCall: boolean;
  kickoff: boolean;
}

/** Works out each onboarding step from real project activity. */
export function buildOnboarding(projectId: string, f: OnboardingFacts) {
  const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
  const stored = (key: string): StepState => (f.stored[key] as StepState) || 'NOT_STARTED';
  const hasDoc = (...cats: string[]) => f.docCategories.some((c) => cats.includes(c));
  const doneIf = (cond: boolean, key: string): StepState => (cond || stored(key) === 'COMPLETED' ? 'COMPLETED' : stored(key));

  const steps = [
    {
      stepKey: 'CONTACT_DETAILS',
      title: 'Your account',
      description: 'Your portal account is approved and ready.',
      status: 'COMPLETED' as StepState,
    },
    {
      stepKey: 'QUESTIONNAIRE',
      title: 'Tell Stephen about your project',
      description: 'A short questionnaire about your goals, audience, style and must-haves.',
      status: (f.questionnaire && !f.questionnaire.isDraft
        ? 'COMPLETED'
        : f.questionnaire
          ? 'IN_PROGRESS'
          : 'NOT_STARTED') as StepState,
      link: `/onboarding/questionnaire${q}`,
      actionLabel: 'Open questionnaire',
    },
    {
      stepKey: 'BRAND_ASSETS',
      title: 'Share your brand files',
      description: 'Logo, colours, fonts and photos. Put them in Google Drive, Dropbox or similar and add the link.',
      status: doneIf(hasDoc('BRAND_GUIDELINES', 'MEDIA'), 'BRAND_ASSETS'),
      link: `/files${q}`,
      actionLabel: 'Add a link',
      canMarkDone: !hasDoc('BRAND_GUIDELINES', 'MEDIA'),
    },
    {
      stepKey: 'CONTENT_UPLOAD',
      title: 'Share your website content',
      description: 'Page text, product details or anything you want on the site. A shared folder or doc is perfect.',
      status: doneIf(hasDoc('CONTENT', 'BRIEF', 'SPECIFICATION'), 'CONTENT_UPLOAD'),
      link: `/files${q}`,
      actionLabel: 'Add a link',
      canMarkDone: !hasDoc('CONTENT', 'BRIEF', 'SPECIFICATION'),
    },
    {
      stepKey: 'ACCESS_CREDENTIALS',
      title: 'Give access to your accounts',
      description:
        'If Stephen needs your domain, hosting or social accounts, invite him as a user or send details through a one-time link such as Bitwarden Send. Never paste passwords in messages.',
      status: stored('ACCESS_CREDENTIALS'),
      link: '/messages',
      actionLabel: 'Message Stephen',
      canMarkDone: true,
    },
    {
      stepKey: 'KICKOFF_CALL',
      title: 'Book your kickoff call',
      description: 'A short call to agree on scope, timeline and next steps.',
      status: (f.hasCall || f.kickoff ? 'COMPLETED' : 'NOT_STARTED') as StepState,
      link: '/meetings?book=1',
      actionLabel: 'Book a call',
    },
    {
      stepKey: 'KICKOFF_APPROVAL',
      title: 'Stephen confirms kickoff',
      description: 'Once everything is in, Stephen confirms the plan and work begins.',
      status: (f.kickoff ? 'COMPLETED' : 'NOT_STARTED') as StepState,
    },
  ];

  // Mark the first unfinished step as the one to do next.
  const next = steps.find((s) => s.status !== 'COMPLETED');
  const completedCount = steps.filter((s) => s.status === 'COMPLETED').length;

  return {
    projectId,
    isKickoffApproved: f.kickoff,
    nextStepKey: next?.stepKey ?? null,
    completedCount,
    totalCount: steps.length,
    steps,
  };
}
