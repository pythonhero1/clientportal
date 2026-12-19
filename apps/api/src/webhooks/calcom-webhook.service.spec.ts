import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CalComWebhookService } from './calcom-webhook.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import crypto from 'crypto';

describe('CalComWebhookService (unit)', () => {
  let service: CalComWebhookService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      auditLog: {
        findFirst: () => Promise.resolve(null),
        create: () => Promise.resolve({}),
      },
      meeting: {
        upsert: () => Promise.resolve({}),
        updateMany: () => Promise.resolve({}),
      },
      projectMembership: {
        findUnique: () => Promise.resolve(null),
      },
      user: {
        findFirst: () => Promise.resolve(null),
      },
    };
    service = new CalComWebhookService(mockPrisma as PrismaService);
  });

  describe('verifySignature', () => {
    it('verifies valid HMAC-SHA256 signature when secret is set', () => {
      const secret = 'test-calcom-secret-key';
      process.env.CALCOM_WEBHOOK_SECRET = secret;

      const payload = JSON.stringify({ triggerEvent: 'BOOKING_CREATED', payload: { uid: '123' } });
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(payload);
      const signature = hmac.digest('hex');

      const isValid = service.verifySignature(payload, { 'x-cal-signature-256': signature });
      expect(isValid).toBe(true);

      delete process.env.CALCOM_WEBHOOK_SECRET;
    });

    it('rejects invalid HMAC-SHA256 signature', () => {
      const secret = 'test-calcom-secret-key';
      process.env.CALCOM_WEBHOOK_SECRET = secret;

      const payload = JSON.stringify({ triggerEvent: 'BOOKING_CREATED', payload: { uid: '123' } });
      const isValid = service.verifySignature(payload, { 'x-cal-signature-256': 'tampered_signature_hex' });
      expect(isValid).toBe(false);

      delete process.env.CALCOM_WEBHOOK_SECRET;
    });
  });

  describe('verifyTrackingToken', () => {
    it('verifies untampered signed token and decodes payload', () => {
      const secret = 'test-internal-secret';
      process.env.INTERNAL_SIGNING_SECRET = secret;

      const payload = {
        projectId: 'proj_1',
        userId: 'user_1',
        expiresAt: Date.now() + 60000,
      };
      const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
      const signature = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
      const token = `${payloadB64}.${signature}`;

      const verified = service.verifyTrackingToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.projectId).toBe('proj_1');
      expect(verified?.userId).toBe('user_1');

      delete process.env.INTERNAL_SIGNING_SECRET;
    });

    it('rejects tampered token', () => {
      const token = 'fake_payload.fake_signature';
      const verified = service.verifyTrackingToken(token);
      expect(verified).toBeNull();
    });
  });

  describe('booking lifecycle', () => {
    const run = async (triggerEvent: string, extra: Record<string, any> = {}) => {
      const body = JSON.stringify({
        triggerEvent,
        payload: {
          uid: 'bk_1',
          title: 'Strategy call',
          startTime: '2027-01-05T10:00:00.000Z',
          endTime: '2027-01-05T11:00:00.000Z',
          attendees: [{ name: 'Ada Johnson', email: 'ada@example.com' }],
          ...extra,
        },
      });
      return service.processWebhook(body, {});
    };

    beforeEach(() => {
      process.env.DATABASE_URL = 'postgres://test';
      process.env.NODE_ENV = 'test';
    });

    it('stores a requested booking as awaiting confirmation and notifies the owner and client', async () => {
      const upsert = vi.fn().mockResolvedValue({});
      mockPrisma.meeting.upsert = upsert;
      mockPrisma.user.findFirst = () => Promise.resolve({ id: 'client_1', memberships: [] });
      const notifications = {
        createNotificationForOwner: vi.fn().mockResolvedValue({}),
        createNotification: vi.fn().mockResolvedValue({}),
      };
      service = new CalComWebhookService(mockPrisma as PrismaService, notifications as any);

      await run('BOOKING_REQUESTED');

      const arg = upsert.mock.calls[0][0];
      expect(arg.create.metadata.awaitingConfirmation).toBe(true);
      expect(arg.create.clientId).toBe('client_1');
      expect(notifications.createNotificationForOwner).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Ada Johnson requested a call', link: '/admin/meetings' }),
      );
      expect(notifications.createNotification).toHaveBeenCalledWith(
        'client_1',
        expect.objectContaining({ title: 'Call request sent', link: '/meetings' }),
      );
    });

    it('clears the awaiting flag when the booking is confirmed', async () => {
      const upsert = vi.fn().mockResolvedValue({});
      mockPrisma.meeting.upsert = upsert;
      await run('BOOKING_CREATED');
      expect(upsert.mock.calls[0][0].update.metadata.awaitingConfirmation).toBe(false);
    });

    it('answers a signed Cal.com ping without storing anything', async () => {
      const upsert = vi.fn();
      mockPrisma.meeting.upsert = upsert;
      const body = JSON.stringify({ triggerEvent: 'PING', payload: { type: 'Test', title: 'Test trigger event' } });
      await expect(service.processWebhook(body, {})).resolves.toEqual({ received: true, ping: true });
      expect(upsert).not.toHaveBeenCalled();
    });

    it('rejects a ping with a wrong signature when a secret is configured', async () => {
      process.env.CALCOM_WEBHOOK_SECRET = 'right-secret';
      const body = JSON.stringify({ triggerEvent: 'PING', payload: {} });
      const bad = crypto.createHmac('sha256', 'wrong-secret').update(body).digest('hex');
      await expect(service.processWebhook(body, { 'x-cal-signature-256': bad })).rejects.toThrow('Invalid Cal.com webhook signature');
      delete process.env.CALCOM_WEBHOOK_SECRET;
    });

    it('marks a declined request as rejected', async () => {
      const updateMany = vi.fn().mockResolvedValue({});
      mockPrisma.meeting.updateMany = updateMany;
      await run('BOOKING_REJECTED', { rejectionReason: 'Fully booked' });
      expect(updateMany).toHaveBeenCalledWith({
        where: { calBookingUid: 'bk_1' },
        data: { status: 'REJECTED', cancellationReason: 'Fully booked' },
      });
    });

    it('still succeeds when sending a notification fails', async () => {
      const notifications = {
        createNotificationForOwner: vi.fn().mockRejectedValue(new Error('push down')),
        createNotification: vi.fn(),
      };
      service = new CalComWebhookService(mockPrisma as PrismaService, notifications as any);
      await expect(run('BOOKING_CREATED')).resolves.toEqual({ received: true });
    });
  });

  describe('tracking token secret', () => {
    it('never accepts tokens signed with the old public fallback string in production', () => {
      const saved = { ...process.env };
      delete process.env.INTERNAL_SIGNING_SECRET;
      delete process.env.CLERK_SECRET_KEY;
      process.env.NODE_ENV = 'production';
      const payloadB64 = Buffer.from(JSON.stringify({ projectId: 'p', userId: 'u', expiresAt: Date.now() + 60000 })).toString('base64url');
      const sig = crypto.createHmac('sha256', 'portal-calcom-internal-token-secret').update(payloadB64).digest('base64url');
      expect(service.verifyTrackingToken(`${payloadB64}.${sig}`)).toBeNull();
      process.env = saved;
    });

    it('derives the key from the Clerk secret when no explicit secret is set', () => {
      const saved = { ...process.env };
      delete process.env.INTERNAL_SIGNING_SECRET;
      process.env.CLERK_SECRET_KEY = 'sk_test_example';
      const key = crypto.createHmac('sha256', 'sk_test_example').update('portal-calcom-booking-token:v1').digest('hex');
      const payloadB64 = Buffer.from(JSON.stringify({ projectId: 'p', userId: 'u', expiresAt: Date.now() + 60000 })).toString('base64url');
      const sig = crypto.createHmac('sha256', key).update(payloadB64).digest('base64url');
      expect(service.verifyTrackingToken(`${payloadB64}.${sig}`)).toEqual({ projectId: 'p', userId: 'u' });
      process.env = saved;
    });
  });
});
