import { describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';

function setup(status: string) {
  const user = { id: 'u1', email: 'client@example.com', name: 'Client', role: 'Client', status, clerkUserId: 'clerk_local' };
  const prisma: any = {
    user: { findUnique: vi.fn().mockResolvedValue(user), update: vi.fn().mockResolvedValue({ ...user, status: 'SUSPENDED' }) },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };
  const email: any = { isConfigured: () => true, send: vi.fn().mockResolvedValue(true) };
  const notifications: any = { createNotification: vi.fn().mockResolvedValue({}) };
  const svc = new UsersService(prisma, { get: () => undefined } as any, notifications, email);
  return { svc, email, notifications, prisma };
}

describe('account change emails', () => {
  process.env.DATABASE_URL ||= 'postgres://test';

  it('tells an active client their access is paused', async () => {
    const { svc, email } = setup('ACTIVE');
    await svc.suspendUser('u1', 'owner');
    expect(email.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'client@example.com', subject: 'Your client portal access is paused', accountNotice: true }));
  });

  it('tells a pending sign-up it was not approved', async () => {
    const { svc, email } = setup('PENDING_APPROVAL');
    await svc.rejectUser('u1', 'owner');
    expect(email.send).toHaveBeenCalledWith(expect.objectContaining({ subject: 'About your client portal sign-up' }));
  });

  it('says "access restored" when a paused client is reactivated', async () => {
    const { svc, notifications, prisma } = setup('SUSPENDED');
    prisma.user.update.mockResolvedValue({ id: 'u1', status: 'ACTIVE' });
    await svc.activateUser('u1', 'owner');
    expect(notifications.createNotification).toHaveBeenCalledWith('u1', expect.objectContaining({ title: 'Your portal access is restored' }));
  });
});
