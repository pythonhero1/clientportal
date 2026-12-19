import { randomBytes } from 'node:crypto';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { ClerkWebhookService } from './clerk-webhook.service.js';

describe('ClerkWebhookService signing', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('rejects unsigned events outside tests when no signing secret is configured', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_WEBHOOK_SIGNING_SECRET', '');
    const prisma = { user: { upsert: vi.fn() } } as any;
    const forged = JSON.stringify({
      type: 'user.created',
      data: { id: 'clerk_attacker', email_addresses: [{ email_address: 'stephenoderinde@gmail.com' }] },
    });

    await expect(new ClerkWebhookService(prisma).processWebhook(forged, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.user.upsert).not.toHaveBeenCalled();
  });
});

describe('signed Clerk deliveries', () => {
  afterEach(() => vi.unstubAllEnvs());

  const registration = {
    type: 'user.created',
    data: {
      id: 'user_test',
      primary_email_address_id: 'primary',
      email_addresses: [
        { id: 'other', email_address: 'other@example.com' },
        { id: 'primary', email_address: 'Client@example.com', verification: { status: 'verified' } },
      ],
    },
  };

  function fixture(body = JSON.stringify(registration, null, 2)) {
    const secret = 'whsec_' + randomBytes(32).toString('base64');
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_WEBHOOK_SIGNING_SECRET', secret);
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
    vi.stubEnv('ADMIN_EMAIL', 'owner@example.com');
    const date = new Date();
    const headers = {
      'svix-id': 'msg_test',
      'svix-timestamp': String(Math.floor(date.getTime() / 1000)),
      'svix-signature': new Webhook(secret).sign('msg_test', date, body),
    };
    const prisma = {
      auditLog: { findFirst: vi.fn(), create: vi.fn() },
      invitation: { findFirst: vi.fn() },
      user: {
        findUnique: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn(),
        upsert: vi.fn().mockResolvedValue({ id: 'client' }),
      },
    };
    const service = new ClerkWebhookService(prisma as any);
    return { prisma, send: (raw = body) => service.processWebhook(Buffer.from(raw), headers) };
  }

  it('processes the exact signed bytes and registers a pending client using the verified primary email', async () => {
    const { prisma, send } = fixture();
    await expect(send()).resolves.toEqual({ received: true });
    expect(prisma.user.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        clerkUserId: 'user_test', email: 'client@example.com', status: 'PENDING_APPROVAL', role: 'Client',
      }),
    }));
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'Webhook:user.created', targetId: 'msg_test' }),
    }));
  });

  it('rejects a modified body before touching the database', async () => {
    const { send, prisma } = fixture();
    await expect(send(JSON.stringify(registration))).rejects.toThrow('Invalid webhook signature');
    expect(prisma.auditLog.findFirst).not.toHaveBeenCalled();
  });

  it.each(['{', 'null', '{"type":"user.deleted","data":{}}'])('rejects malformed signed data %s', async body => {
    const { send, prisma } = fixture(body);
    await expect(send()).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('never links a registration using an unverified email', async () => {
    const { send, prisma } = fixture(JSON.stringify(registration).replace('"verified"', '"unverified"'));
    await expect(send()).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.upsert).not.toHaveBeenCalled();
    expect(prisma.invitation.findFirst).not.toHaveBeenCalled();
  });

  it('acknowledges a delayed registration without changing a previously synced account', async () => {
    const { send, prisma } = fixture();
    prisma.user.findUnique.mockResolvedValue({ id: 'client', status: 'SUSPENDED' });
    await expect(send()).resolves.toEqual({ received: true, duplicate: true });
    expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { clerkUserId: 'user_test' } }));
    expect(prisma.user.upsert).not.toHaveBeenCalled();
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
    expect(prisma.invitation.findFirst).not.toHaveBeenCalled();
  });

  it('skips a previously processed message', async () => {
    const { send, prisma } = fixture();
    prisma.auditLog.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(send()).resolves.toEqual({ received: true, duplicate: true });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.upsert).not.toHaveBeenCalled();
  });

  it.each(['user.updated', 'user.deleted'])('routes signed %s to the matching user', async type => {
    const { send, prisma } = fixture(JSON.stringify({ ...registration, type }));
    await expect(send()).resolves.toEqual({ received: true });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { clerkUserId: 'user_test' },
      data: type === 'user.updated' ? { email: 'client@example.com', name: null } : { status: 'SUSPENDED' },
    });
  });
});
