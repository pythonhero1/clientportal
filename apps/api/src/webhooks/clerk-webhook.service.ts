import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from '../notifications/services/notifications.service.js';
import { Webhook } from 'svix';

function verifiedEmail(data: {
  primary_email_address_id?: string;
  email_addresses?: Array<{ id: string; email_address: string; verification?: { status: string } }>;
}): string {
  const addresses = Array.isArray(data.email_addresses) ? data.email_addresses : [];
  const primary = data.primary_email_address_id
    ? addresses.find(address => address?.id === data.primary_email_address_id)
    : addresses[0];
  if (primary?.verification?.status !== 'verified' ||
      typeof primary.email_address !== 'string' || !primary.email_address.trim()) {
    throw new BadRequestException('Missing verified Clerk email.');
  }
  return primary.email_address.trim().toLowerCase();
}

@Injectable()
export class ClerkWebhookService {
  private readonly logger = new Logger(ClerkWebhookService.name);

  constructor(
    private prisma: PrismaService,
    @Optional() private notifications?: NotificationsService,
  ) {}

  async processWebhook(rawBody: string | Buffer, headers: Record<string, string>) {
    const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;

    const body = rawBody.toString();

    if (signingSecret) {
      try {
        const wh = new Webhook(signingSecret);
        // Svix verifies the signature but does not return the parsed event.
        wh.verify(body, headers);
      } catch (err: any) {
        this.logger.error('Invalid Svix webhook signature:', err.message);
        throw new BadRequestException('Invalid webhook signature.');
      }
    } else {
      // Unsigned events are accepted only in automated tests. Anywhere else, an unsigned
      // "user.created" could attach someone else's login to an existing account.
      if (process.env.NODE_ENV !== 'test') {
        this.logger.error('CLERK_WEBHOOK_SIGNING_SECRET is not configured; rejecting webhook.');
        throw new BadRequestException('Webhook signing is not configured.');
      }
    }

    let evt: any;
    try {
      evt = JSON.parse(body);
    } catch {
      throw new BadRequestException('Malformed JSON payload.');
    }
    if (typeof evt?.type !== 'string' || !evt.type) {
      throw new BadRequestException('Missing Clerk event type.');
    }

    const eventType = evt.type;
    const data = evt.data;
    const svixId = headers['svix-id'] || data?.id;

    if (['user.created', 'user.updated', 'user.deleted'].includes(eventType) &&
        (typeof data?.id !== 'string' || !data.id.trim())) {
      throw new BadRequestException('Missing Clerk user ID.');
    }

    if (!process.env.DATABASE_URL) {
      this.logger.log(`Processed Clerk event (offline mode): ${eventType}`);
      return { received: true };
    }

    // Check for duplicate webhook event (idempotency)
    const existingLog = await this.prisma.auditLog.findFirst({
      where: {
        action: `Webhook:${eventType}`,
        targetId: svixId,
      },
    });

    if (existingLog) {
      this.logger.log(`Ignoring duplicate webhook event ${svixId}`);
      return { received: true, duplicate: true };
    }

    switch (eventType) {
      case 'user.created': {
        const clerkUserId = data.id;
        // Sign-in or admin sync may have linked the user before Clerk retried delivery.
        const linked = await this.prisma.user.findUnique({ where: { clerkUserId }, select: { id: true } });
        if (linked) return { received: true, duplicate: true };

        const email = verifiedEmail(data);
        const firstName = data.first_name || '';
        const lastName = data.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim() || null;

        // Check for matching pending invitation
        const invitation = await this.prisma.invitation.findFirst({
          where: {
            email,
            status: 'PENDING',
          },
        });

        if (invitation) {
          // Invited user activates immediately with assigned project
          await this.prisma.$transaction(async (tx: any) => {
            const user = await tx.user.create({
              data: {
                clerkUserId,
                email,
                name: fullName,
                role: invitation.role,
                status: 'ACTIVE',
                profile: {
                  create: {
                    timezone: 'Africa/Lagos',
                  },
                },
              },
            });

            await tx.invitation.update({
              where: { id: invitation.id },
              data: {
                status: 'ACCEPTED',
                acceptedAt: new Date(),
              },
            });

            if (invitation.projectId) {
              await tx.projectMembership.create({
                data: {
                  projectId: invitation.projectId,
                  userId: user.id,
                  isDesignatedBillingContact: invitation.isDesignatedBillingContact,
                  isDesignatedApprover: invitation.isDesignatedApprover,
                },
              });
            }

            await tx.auditLog.create({
              data: {
                actorId: user.id,
                action: 'Webhook:user.created',
                targetType: 'User',
                targetId: svixId,
                metadata: {
                  message: 'User registered via verified invitation and activated.',
                  clerkUserId,
                  email,
                  projectId: invitation.projectId,
                },
              },
            });
          });
        } else {
          const adminEmail = (process.env.ADMIN_EMAIL || process.env.OWNER_EMAIL || 'stephenoderinde@gmail.com').toLowerCase();
          const isStephen = email.toLowerCase() === adminEmail;

          // Uninvited public signup creates a pending client awaiting Admin activation; Stephen is automatically activated as Owner/Admin
          const user = await this.prisma.user.upsert({
            where: { email },
            update: {
              clerkUserId,
              name: fullName,
              ...(isStephen ? { role: 'Owner', status: 'ACTIVE', mfaEnforced: true } : {}),
            },
            create: {
              clerkUserId,
              email,
              name: fullName,
              role: isStephen ? 'Owner' : 'Client',
              status: isStephen ? 'ACTIVE' : 'PENDING_APPROVAL',
              mfaEnforced: isStephen,
              profile: {
                create: {
                  timezone: 'Africa/Lagos',
                },
              },
            },
          });

          await this.prisma.auditLog.create({
            data: {
              actorId: user.id,
              action: 'Webhook:user.created',
              targetType: 'User',
              targetId: svixId,
              metadata: {
                message: 'Self-registered client created with PENDING_APPROVAL status.',
                clerkUserId,
                email,
              },
            },
          });

          if (!isStephen) {
            const owner = await this.prisma.user.findFirst({
              where: {
                OR: [{ role: 'Owner' }, { email: adminEmail }],
              },
            });

            if (owner) {
              const alert = {
                type: NotificationType.SYSTEM_ALERT,
                title: 'New client registration',
                message: `${user.name || user.email} has registered and is awaiting your approval.`,
                link: '/admin/clients',
                data: { userId: user.id, email: user.email },
              };
              if (this.notifications) {
                await this.notifications.createNotification(owner.id, alert).catch(() => {});
              } else {
                await this.prisma.notification.create({ data: { userId: owner.id, ...alert } }).catch(() => {});
              }
            }
          }
        }
        break;
      }

      case 'user.updated': {
        const clerkUserId = data.id;
        const email = verifiedEmail(data);
        const firstName = data.first_name || '';
        const lastName = data.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim() || null;

        await this.prisma.user.updateMany({
          where: { clerkUserId },
          data: {
            email,
            name: fullName,
          },
        });
        break;
      }

      case 'user.deleted': {
        const clerkUserId = data.id;

        // Suspend user rather than hard deletion to preserve 90-day recovery window
        await this.prisma.user.updateMany({
          where: { clerkUserId },
          data: {
            status: 'SUSPENDED',
          },
        });

        await this.prisma.auditLog.create({
          data: {
            action: 'Webhook:user.deleted',
            targetType: 'User',
            targetId: svixId,
            metadata: {
              message: 'User marked SUSPENDED upon Clerk user.deleted event.',
              clerkUserId,
            },
          },
        });
        break;
      }

      default:
        this.logger.log(`Unhandled Clerk webhook event type: ${eventType}`);
    }

    return { received: true };
  }
}
