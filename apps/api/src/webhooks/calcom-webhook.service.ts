import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MeetingStatus, NotificationType } from '@prisma/client';
import crypto from 'crypto';
import { getBookingTokenSecret } from '../meetings/booking-token-secret.js';
import { NotificationsService } from '../notifications/services/notifications.service.js';

@Injectable()
export class CalComWebhookService {
  private readonly logger = new Logger(CalComWebhookService.name);

  constructor(
    private prisma: PrismaService,
    @Optional() private notifications?: NotificationsService,
  ) {}

  /**
   * Validates HMAC-SHA256 signature for incoming Cal.com webhook request.
   */
  verifySignature(rawBody: string | Buffer, headers: Record<string, string>): boolean {
    const signingSecret = process.env.CALCOM_WEBHOOK_SECRET;

    // Strict production check: signing secret is mandatory in production
    if (process.env.NODE_ENV === 'production') {
      if (!signingSecret) {
        this.logger.error('CALCOM_WEBHOOK_SECRET is not configured in production environment.');
        return false;
      }
    } else {
      // Test / development fallback when secret is not configured
      if (!signingSecret || process.env.NODE_ENV === 'test') {
        const sigHeader = headers['x-cal-signature-256'] || headers['x-cal-signature'];
        if (!signingSecret && !sigHeader) {
          return true;
        }
        if (!signingSecret && sigHeader === 'valid_test_signature') {
          return true;
        }
        if (!signingSecret && sigHeader && sigHeader !== 'valid_test_signature') {
          return false;
        }
      }
    }

    const signature = headers['x-cal-signature-256'] || headers['x-cal-signature'];
    if (!signature || !signingSecret) {
      return false;
    }

    try {
      const hmac = crypto.createHmac('sha256', signingSecret as string);
      hmac.update(typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody);
      const digest = hmac.digest('hex');

      const signatureBuf = Buffer.from(signature, 'utf8');
      const digestBuf = Buffer.from(digest, 'utf8');

      if (signatureBuf.length !== digestBuf.length) {
        return false;
      }

      return crypto.timingSafeEqual(signatureBuf, digestBuf);
    } catch (err: any) {
      this.logger.error('Signature verification error:', err.message);
      return false;
    }
  }

  /**
   * Verifies an HMAC-SHA256 signed tracking token from portal booking session.
   */
  verifyTrackingToken(token: string): { projectId: string; userId: string } | null {
    if (!token || !token.includes('.')) {
      return null;
    }

    try {
      const [payloadB64, signature] = token.split('.');
      const secret = getBookingTokenSecret();
      if (!secret) return null;

      const expectedSig = crypto
        .createHmac('sha256', secret)
        .update(payloadB64)
        .digest('base64url');

      const sigBuf = Buffer.from(signature, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');

      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
      }

      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
      if (payload.expiresAt && Date.now() > payload.expiresAt) {
        return null; // Expired
      }

      return {
        projectId: payload.projectId,
        userId: payload.userId,
      };
    } catch {
      return null;
    }
  }

  /**
   * Main entry point for processing verified Cal.com webhook payloads.
   */
  async processWebhook(rawBody: string | Buffer, headers: Record<string, string>) {
    if (!this.verifySignature(rawBody, headers)) {
      this.logger.error('Invalid Cal.com webhook signature header.');
      throw new BadRequestException('Invalid Cal.com webhook signature.');
    }

    let payloadJson: any;
    try {
      const str = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
      payloadJson = JSON.parse(str);
    } catch {
      throw new BadRequestException('Malformed JSON in Cal.com webhook body.');
    }

    const triggerEvent = payloadJson.triggerEvent || payloadJson.type || 'BOOKING_CREATED';

    // Cal.com's "Ping test" button: the signature was valid, nothing to store.
    if (triggerEvent === 'PING') {
      this.logger.log('Cal.com webhook ping received with a valid signature.');
      return { received: true, ping: true };
    }
    const data = payloadJson.payload || payloadJson.data || payloadJson;
    const bookingUid = data.uid || String(data.id || '');

    if (!bookingUid) {
      throw new BadRequestException('Missing booking UID in Cal.com webhook payload.');
    }

    if (!process.env.DATABASE_URL) {
      this.logger.log(`Processed Cal.com event in offline mode: ${triggerEvent} for ${bookingUid}`);
      return { received: true };
    }

    // Idempotency deduplication using AuditLog
    const existingLog = await this.prisma.auditLog.findFirst({
      where: {
        action: `Webhook:calcom.${triggerEvent}`,
        targetId: bookingUid,
      },
    });

    if (existingLog) {
      this.logger.log(`Ignoring duplicate Cal.com webhook event: ${triggerEvent} [${bookingUid}]`);
      return { received: true, duplicate: true };
    }

    // Resolve project and client identity with defense-in-depth verification
    let resolvedProjectId: string | null = null;
    let resolvedClientId: string | null = null;

    const trackingToken = data.metadata?.trackingToken;
    const verifiedToken = trackingToken ? this.verifyTrackingToken(trackingToken) : null;

    const primaryAttendeeEmail = data.attendees?.[0]?.email || data.responses?.email?.value || data.email;
    let attendeeUser: any = null;

    if (primaryAttendeeEmail) {
      attendeeUser = await this.prisma.user.findFirst({
        where: { email: { equals: primaryAttendeeEmail, mode: 'insensitive' } },
        include: { memberships: true },
      });
    }

    if (verifiedToken) {
      // Token provided - verify project membership
      const isMember = await this.prisma.projectMembership.findUnique({
        where: {
          projectId_userId: {
            projectId: verifiedToken.projectId,
            userId: verifiedToken.userId,
          },
        },
      });

      if (isMember) {
        resolvedProjectId = verifiedToken.projectId;
        resolvedClientId = verifiedToken.userId;
      } else {
        this.logger.warn(`Tracking token specified non-member project ${verifiedToken.projectId} for user ${verifiedToken.userId}`);
      }
    } else if (data.metadata?.projectId && attendeeUser) {
      // Untrusted metadata.projectId passed without token - verify attendee actually belongs to project!
      const isMember = attendeeUser.memberships.some((m: any) => m.projectId === data.metadata.projectId);
      if (isMember) {
        resolvedProjectId = data.metadata.projectId;
        resolvedClientId = attendeeUser.id;
      } else {
        this.logger.warn(`Untrusted metadata.projectId ${data.metadata.projectId} rejected: attendee ${primaryAttendeeEmail} is not a member.`);
      }
    } else if (attendeeUser) {
      // Fallback: match by attendee email if user belongs to exactly one project
      resolvedClientId = attendeeUser.id;
      if (attendeeUser.memberships.length === 1) {
        resolvedProjectId = attendeeUser.memberships[0].projectId;
      }
    }

    const title = data.title || 'Cal.com Strategy Session';
    const description = data.description || data.responses?.notes?.value || null;
    const startTime = data.startTime ? new Date(data.startTime) : new Date();
    const endTime = data.endTime ? new Date(data.endTime) : new Date(startTime.getTime() + 30 * 60000);
    const timezone = data.organizer?.timeZone || data.attendees?.[0]?.timeZone || 'Africa/Lagos';
    const meetingUrl = data.metadata?.videoCallUrl || data.meetingUrl || data.location || null;
    const rescheduleUrl = data.rescheduleUrl || (data.uid ? `https://cal.com/reschedule/${data.uid}` : null);
    const cancelUrl = data.cancelUrl || (data.uid ? `https://cal.com/booking/${data.uid}?cancel=true` : null);

    switch (triggerEvent) {
      case 'BOOKING_REQUESTED':
      case 'BOOKING_CREATED': {
        // Events that "require confirmation" first send BOOKING_REQUESTED, then
        // BOOKING_CREATED once Stephen confirms. Track the pending state in metadata.
        const awaitingConfirmation = triggerEvent === 'BOOKING_REQUESTED';
        const meetingMetadata = { ...(data.metadata || {}), awaitingConfirmation };
        await this.prisma.meeting.upsert({
          where: { calBookingUid: bookingUid },
          create: {
            calBookingUid: bookingUid,
            calBookingId: data.id ? String(data.id) : null,
            projectId: resolvedProjectId,
            clientId: resolvedClientId,
            title,
            description,
            status: MeetingStatus.ACCEPTED,
            startTime,
            endTime,
            timezone,
            meetingUrl,
            rescheduleUrl,
            cancelUrl,
            attendees: data.attendees || [],
            metadata: meetingMetadata,
          },
          update: {
            title,
            description,
            status: MeetingStatus.ACCEPTED,
            startTime,
            endTime,
            timezone,
            meetingUrl,
            rescheduleUrl,
            cancelUrl,
            attendees: data.attendees || [],
            metadata: meetingMetadata,
            ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
            ...(resolvedClientId ? { clientId: resolvedClientId } : {}),
          },
        });
        break;
      }

      case 'BOOKING_RESCHEDULED': {
        const rescheduleFrom = data.rescheduleUid || null;
        await this.prisma.meeting.upsert({
          where: { calBookingUid: bookingUid },
          create: {
            calBookingUid: bookingUid,
            calBookingId: data.id ? String(data.id) : null,
            projectId: resolvedProjectId,
            clientId: resolvedClientId,
            title,
            description,
            status: MeetingStatus.RESCHEDULED,
            startTime,
            endTime,
            timezone,
            meetingUrl,
            rescheduleUrl,
            cancelUrl,
            rescheduledFromUid: rescheduleFrom,
            attendees: data.attendees || [],
            metadata: data.metadata || {},
          },
          update: {
            status: MeetingStatus.RESCHEDULED,
            startTime,
            endTime,
            timezone,
            meetingUrl,
            rescheduleUrl,
            cancelUrl,
            rescheduledFromUid: rescheduleFrom,
            attendees: data.attendees || [],
            metadata: data.metadata || {},
          },
        });

        // Mark previous booking as rescheduled if present
        if (rescheduleFrom) {
          await this.prisma.meeting.updateMany({
            where: { calBookingUid: rescheduleFrom },
            data: {
              status: MeetingStatus.RESCHEDULED,
              rescheduledToUid: bookingUid,
            },
          });
        }
        break;
      }

      case 'BOOKING_CANCELLED': {
        const cancellationReason = data.cancellationReason || 'Cancelled by participant';
        await this.prisma.meeting.upsert({
          where: { calBookingUid: bookingUid },
          create: {
            calBookingUid: bookingUid,
            calBookingId: data.id ? String(data.id) : null,
            projectId: resolvedProjectId,
            clientId: resolvedClientId,
            title,
            description,
            status: MeetingStatus.CANCELLED,
            startTime,
            endTime,
            timezone,
            meetingUrl,
            rescheduleUrl,
            cancelUrl,
            cancellationReason,
            attendees: data.attendees || [],
            metadata: data.metadata || {},
          },
          update: {
            status: MeetingStatus.CANCELLED,
            cancellationReason,
          },
        });
        break;
      }

      case 'BOOKING_REJECTED': {
        await this.prisma.meeting.updateMany({
          where: { calBookingUid: bookingUid },
          data: {
            status: MeetingStatus.REJECTED,
            cancellationReason: data.rejectionReason || data.cancellationReason || 'Declined by host',
          },
        });
        break;
      }

      default: {
        this.logger.log(`Unhandled Cal.com event: ${triggerEvent}`);
      }
    }

    // Persist idempotency audit log
    await this.prisma.auditLog.create({
      data: {
        action: `Webhook:calcom.${triggerEvent}`,
        targetType: 'Meeting',
        targetId: bookingUid,
        metadata: {
          triggerEvent,
          bookingUid,
          projectId: resolvedProjectId,
          clientId: resolvedClientId,
        },
      },
    });

    await this.notifyParties(triggerEvent, {
      title,
      startTime,
      clientId: resolvedClientId,
      attendeeName: data.attendees?.[0]?.name || data.responses?.name?.value || null,
      attendeeEmail: primaryAttendeeEmail || null,
    });

    return { received: true };
  }

  /** Lets Stephen (and the linked client) know about booking changes. Never fails the webhook. */
  private async notifyParties(
    triggerEvent: string,
    info: { title: string; startTime: Date; clientId: string | null; attendeeName: string | null; attendeeEmail: string | null },
  ) {
    if (!this.notifications) return;

    const when = info.startTime.toLocaleString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
      timeZone: process.env.CALCOM_DEFAULT_TIMEZONE || 'Africa/Lagos', timeZoneName: 'short',
    });
    const who = info.attendeeName || info.attendeeEmail || 'A client';

    const copy: Record<string, { owner: string; client: string }> = {
      BOOKING_REQUESTED: { owner: `${who} requested a call`, client: 'Call request sent' },
      BOOKING_CREATED: { owner: `Call booked with ${who}`, client: 'Your call is confirmed' },
      BOOKING_RESCHEDULED: { owner: `${who} rescheduled a call`, client: 'Your call was rescheduled' },
      BOOKING_CANCELLED: { owner: `${who} cancelled a call`, client: 'Your call was cancelled' },
      BOOKING_REJECTED: { owner: `Call request from ${who} declined`, client: 'Your call request was declined' },
    };
    const text = copy[triggerEvent];
    if (!text) return;

    const message = `${info.title} · ${when}`;
    try {
      await this.notifications.createNotificationForOwner({
        type: NotificationType.MEETING_SCHEDULED,
        title: text.owner,
        message,
        link: '/admin/meetings',
      });
      if (info.clientId) {
        await this.notifications.createNotification(info.clientId, {
          type: NotificationType.MEETING_SCHEDULED,
          title: text.client,
          message,
          link: '/meetings',
        });
      }
    } catch (err: any) {
      this.logger.warn(`Could not send meeting notification: ${err?.message || err}`);
    }
  }
}
