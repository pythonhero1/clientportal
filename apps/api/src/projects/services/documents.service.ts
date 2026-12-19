import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateDriveDocumentDto } from '../dto/create-drive-document.dto.js';
import { NotificationsService } from '../../notifications/services/notifications.service.js';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator.js';
import { assertSafeShareLink, linkProvider } from './link-provider.js';

/**
 * Shared project links: files live on the client's or Stephen's own drive
 * (Google Drive, Dropbox, OneDrive, WeTransfer, ...) and the portal keeps the links.
 */
@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    @Optional() private notifications?: NotificationsService,
  ) {}

  async getDocumentsForProject(projectId: string) {
    if (!process.env.DATABASE_URL) {
      return [
        {
          id: `doc_${projectId}_1`,
          projectId,
          title: 'Brand assets',
          driveUrl: 'https://drive.google.com/drive/folders/example',
          category: 'BRAND_GUIDELINES',
          sharedStatusNote: 'Logos and fonts',
          provider: 'Google Drive',
          addedBy: { id: 'client_a', name: 'Client', role: 'Client' },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }

    const docs = await this.prisma.driveDocument.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });
    const ids = [...new Set(docs.map((d) => d.createdById).filter((x): x is string => !!x))];
    const people = ids.length
      ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, role: true } })
      : [];
    const byId = new Map(people.map((p) => [p.id, p]));

    return docs.map((d) => ({
      ...d,
      provider: linkProvider(d.driveUrl),
      addedBy: d.createdById ? byId.get(d.createdById) || null : null,
    }));
  }

  async createDocument(projectId: string, dto: CreateDriveDocumentDto, user?: AuthenticatedUser | string) {
    const driveUrl = assertSafeShareLink(dto.driveUrl);
    const actor = typeof user === 'string' ? { id: user, role: 'Owner' as const, name: null } : user;

    if (!process.env.DATABASE_URL) {
      return {
        id: `doc_${Date.now()}`,
        projectId,
        title: dto.title,
        driveUrl,
        category: dto.category || 'OTHER',
        sharedStatusNote: dto.sharedStatusNote || null,
        createdById: actor?.id || null,
        provider: linkProvider(driveUrl),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const doc = await this.prisma.driveDocument.create({
      data: {
        projectId,
        title: dto.title.trim(),
        driveUrl,
        category: (dto.category as any) || 'OTHER',
        sharedStatusNote: dto.sharedStatusNote?.trim() || null,
        createdById: actor?.id,
      },
    });

    await this.notifyOtherSide(projectId, actor, doc.title, linkProvider(driveUrl));
    return { ...doc, provider: linkProvider(driveUrl) };
  }

  /** Stephen can remove any link; a client only the links they added. */
  async deleteDocument(projectId: string, documentId: string, user?: AuthenticatedUser) {
    if (!process.env.DATABASE_URL) {
      return { success: true };
    }

    const existing = await this.prisma.driveDocument.findFirst({ where: { id: documentId, projectId } });
    if (!existing) {
      throw new NotFoundException('Link not found for this project.');
    }
    if (user && user.role !== 'Owner' && existing.createdById !== user.id) {
      throw new ForbiddenException('You can only remove links you added.');
    }

    await this.prisma.driveDocument.delete({ where: { id: documentId } });
    return { success: true };
  }

  private async notifyOtherSide(projectId: string, actor: { id: string; role: string; name?: string | null } | undefined, title: string, provider: string) {
    if (!this.notifications || !actor) return;
    try {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { name: true, memberships: { select: { userId: true } } },
      });
      if (!project) return;
      const message = `${title} (${provider}) · ${project.name}`;
      if (actor.role === 'Owner') {
        for (const m of project.memberships) {
          await this.notifications.createNotification(m.userId, {
            type: NotificationType.FILE_DELIVERABLE_UPLOADED,
            title: 'Stephen shared a new link',
            message,
            link: `/projects/${projectId}`,
          });
        }
      } else {
        await this.notifications.createNotificationForOwner({
          type: NotificationType.FILE_DELIVERABLE_UPLOADED,
          title: `${actor.name || 'A client'} shared project files`,
          message,
          link: `/admin/projects/${projectId}`,
        });
      }
    } catch {
      /* a notification failure must not undo the shared link */
    }
  }
}
