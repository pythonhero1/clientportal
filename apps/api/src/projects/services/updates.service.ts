import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../../notifications/services/notifications.service.js';
import { CreateProjectUpdateDto } from '../dto/create-project-update.dto.js';

const clean = (v?: string) => {
  const t = (v ?? '').trim();
  return t ? t : null;
};

/** Progress updates Stephen posts for a project. Clients on the project get a notification and an email. */
@Injectable()
export class UpdatesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async list(projectId: string, take = 20) {
    if (!process.env.DATABASE_URL) return [];
    return this.prisma.projectUpdate.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async latest(projectId: string) {
    if (!process.env.DATABASE_URL) return null;
    return this.prisma.projectUpdate.findFirst({ where: { projectId }, orderBy: { createdAt: 'desc' } });
  }

  async create(projectId: string, dto: CreateProjectUpdateDto, authorId: string) {
    const title = clean(dto.title);
    const done = clean(dto.done);
    const next = clean(dto.next);
    const needsFromClient = clean(dto.needsFromClient);
    if (!title) throw new BadRequestException('Give the update a short title.');
    if (!done && !next && !needsFromClient) {
      throw new BadRequestException('Add what was done, what’s next, or what you need from the client.');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, memberships: { select: { userId: true } } },
    });
    if (!project) throw new NotFoundException('Project not found.');

    const update = await this.prisma.projectUpdate.create({
      data: { projectId, authorId, title, done, next, needsFromClient },
    });

    if (this.notifications) {
      const summary = [
        done && `Done: ${done}`,
        next && `Next: ${next}`,
        needsFromClient && `Needed from you: ${needsFromClient}`,
      ]
        .filter(Boolean)
        .join('\n\n');
      for (const m of project.memberships) {
        await this.notifications
          .createNotification(m.userId, {
            type: NotificationType.MILESTONE_UPDATED,
            title: `Project update: ${title}`,
            message: summary.length > 900 ? `${summary.slice(0, 900)}…` : summary,
            link: `/projects/${projectId}`,
            data: { projectId, updateId: update.id },
          })
          .catch(() => {});
      }
    }

    return update;
  }

  async remove(projectId: string, updateId: string) {
    const found = await this.prisma.projectUpdate.findFirst({ where: { id: updateId, projectId }, select: { id: true } });
    if (!found) throw new NotFoundException('Update not found.');
    await this.prisma.projectUpdate.delete({ where: { id: updateId } });
    return { id: updateId, deleted: true };
  }
}
