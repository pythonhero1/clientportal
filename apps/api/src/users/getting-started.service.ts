import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/services/notifications.service.js';
import { NotificationType } from '@prisma/client';

export type GettingStartedStepKey = 'ACCOUNT_APPROVED' | 'PROFILE' | 'PROJECT_BRIEF' | 'DISCOVERY_CALL' | 'PROPOSAL';

export interface GettingStartedStep {
  key: GettingStartedStepKey;
  title: string;
  description: string;
  done: boolean;
  /** Portal path for the step's button, when the client can act on it. */
  link?: string;
  actionLabel?: string;
}

export interface GettingStarted {
  steps: GettingStartedStep[];
  completedCount: number;
  totalCount: number;
  nextStepKey: GettingStartedStepKey | null;
  hasProject: boolean;
  brief: BriefView | null;
}

export interface BriefView {
  projectType: string;
  goals: string;
  budget: string | null;
  timeline: string | null;
  currentWebsite: string | null;
  submittedAt: Date;
  updatedAt: Date;
}

export const PROJECT_TYPES = [
  'New website',
  'Website redesign',
  'Online store',
  'Landing page',
  'Web app or portal',
  'Website care and updates',
  'Something else',
] as const;

const LIMITS = { goals: 3000, budget: 80, timeline: 80, currentWebsite: 300 };

function text(value: unknown, field: string, max: number, required = false): string | null {
  if (value === undefined || value === null || value === '') {
    if (required) throw new BadRequestException(`Please fill in ${field}.`);
    return null;
  }
  if (typeof value !== 'string') throw new BadRequestException(`${field} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new BadRequestException(`Please fill in ${field}.`);
  if (trimmed.length > max) throw new BadRequestException(`${field} must be ${max} characters or fewer.`);
  return trimmed || null;
}

/** Validates a brief sent by a client. */
export function normaliseBrief(input: any) {
  if (!input || typeof input !== 'object') throw new BadRequestException('Please fill in the brief.');
  const projectType = text(input.projectType, 'the project type', 60, true)!;
  if (!(PROJECT_TYPES as readonly string[]).includes(projectType)) {
    throw new BadRequestException('Please choose a project type from the list.');
  }
  const goals = text(input.goals, 'what you need', LIMITS.goals, true)!;
  if (goals.length < 20) throw new BadRequestException('Please tell Stephen a little more about what you need (at least 20 characters).');
  let currentWebsite = text(input.currentWebsite, 'your current website', LIMITS.currentWebsite);
  if (currentWebsite) {
    const withScheme = /^https?:\/\//i.test(currentWebsite) ? currentWebsite : `https://${currentWebsite}`;
    try {
      const url = new URL(withScheme);
      if (!url.hostname.includes('.')) throw new Error('no dot');
      currentWebsite = url.toString();
    } catch {
      throw new BadRequestException('Your current website doesn’t look like a web address.');
    }
  }
  return {
    projectType,
    goals,
    budget: text(input.budget, 'the budget', LIMITS.budget),
    timeline: text(input.timeline, 'the timeline', LIMITS.timeline),
    currentWebsite,
  };
}

const MEETING_DONE = ['ACCEPTED', 'RESCHEDULED'];

/**
 * The welcome checklist for an approved client, before (and while) their first project
 * is set up. Every step is worked out from what the client has actually done.
 */
@Injectable()
export class GettingStartedService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async get(userId: string): Promise<GettingStarted> {
    const [user, brief, meetingCount, membershipCount] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
      this.prisma.projectBrief.findUnique({ where: { userId } }),
      this.prisma.meeting.count({ where: { clientId: userId, status: { in: MEETING_DONE as any } } }),
      this.prisma.projectMembership.count({ where: { userId } }),
    ]);
    return buildGettingStarted({
      name: user?.name ?? null,
      phone: user?.profile?.phone ?? null,
      hasBrief: !!brief,
      hasCall: meetingCount > 0,
      hasProject: membershipCount > 0,
      brief: brief ? toView(brief) : null,
    });
  }

  async getBrief(userId: string): Promise<BriefView | null> {
    const brief = await this.prisma.projectBrief.findUnique({ where: { userId } });
    return brief ? toView(brief) : null;
  }

  async saveBrief(userId: string, input: unknown): Promise<BriefView> {
    const data = normaliseBrief(input);
    const existing = await this.prisma.projectBrief.findUnique({ where: { userId }, select: { id: true } });
    const brief = await this.prisma.projectBrief.upsert({
      where: { userId },
      create: { userId, ...data },
      update: { ...data, submittedAt: new Date() },
    });
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    const who = user?.name || user?.email || 'A client';
    await this.notifications
      ?.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: existing ? `${who} updated their project brief` : `New project brief from ${who}`,
        message: `${data.projectType}: ${data.goals.slice(0, 180)}${data.goals.length > 180 ? '…' : ''}`,
        link: '/admin/clients',
        data: { userId },
      })
      .catch(() => {});
    return toView(brief);
  }

  /** All briefs, for the admin's client list. */
  async listBriefs() {
    const briefs = await this.prisma.projectBrief.findMany({ orderBy: { submittedAt: 'desc' } });
    return briefs.map((b: any) => ({ userId: b.userId, ...toView(b) }));
  }
}

function toView(b: any): BriefView {
  return {
    projectType: b.projectType,
    goals: b.goals,
    budget: b.budget ?? null,
    timeline: b.timeline ?? null,
    currentWebsite: b.currentWebsite ?? null,
    submittedAt: b.submittedAt,
    updatedAt: b.updatedAt,
  };
}

export function buildGettingStarted(state: {
  name: string | null;
  phone: string | null;
  hasBrief: boolean;
  hasCall: boolean;
  hasProject: boolean;
  brief: BriefView | null;
}): GettingStarted {
  const steps: GettingStartedStep[] = [
    {
      key: 'ACCOUNT_APPROVED',
      title: 'Account approved',
      description: 'You’re in. Welcome to your client portal.',
      done: true,
    },
    {
      key: 'PROFILE',
      title: 'Complete your profile',
      description: 'Add your name and a phone number so Stephen knows how to reach you.',
      done: !!state.name?.trim() && !!state.phone?.trim(),
      link: '/settings',
      actionLabel: 'Open profile',
    },
    {
      key: 'PROJECT_BRIEF',
      title: 'Tell Stephen about your project',
      description: 'A short brief: what you need, your budget and when you’d like it done. Takes about 3 minutes.',
      done: state.hasBrief,
      link: '/onboarding?brief=1',
      actionLabel: state.hasBrief ? 'Edit brief' : 'Write your brief',
    },
    {
      key: 'DISCOVERY_CALL',
      title: 'Book a free discovery call',
      description: 'A short video call to talk through your brief and agree the next steps.',
      done: state.hasCall,
      link: '/meetings?book=1',
      actionLabel: 'Book a call',
    },
    {
      key: 'PROPOSAL',
      title: 'Get your proposal',
      description: 'Stephen sets up your project and sends a proposal with the price and timeline for you to accept.',
      done: state.hasProject,
    },
  ];
  const next = steps.find((s) => !s.done && s.link) ?? steps.find((s) => !s.done) ?? null;
  return {
    steps,
    completedCount: steps.filter((s) => s.done).length,
    totalCount: steps.length,
    nextStepKey: next?.key ?? null,
    hasProject: state.hasProject,
    brief: state.brief,
  };
}
