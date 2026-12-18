import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';

// Clerk is replaced by a fake: "valid:<clerkId>" tokens verify, anything else fails signature checks.
const clerkUsers = new Map<string, { email: string; verified: boolean; first?: string }>();
vi.mock('@clerk/backend', () => ({
  verifyToken: vi.fn(async (token: string) => {
    if (token.startsWith('valid:')) return { sub: token.slice('valid:'.length) };
    throw new Error('signature verification failed');
  }),
  createClerkClient: vi.fn(() => ({
    users: {
      getUser: vi.fn(async (id: string) => {
        const u = clerkUsers.get(id);
        if (!u) throw new Error('not found');
        return {
          id,
          firstName: u.first ?? null,
          lastName: null,
          primaryEmailAddressId: 'e1',
          emailAddresses: [
            {
              id: 'e1',
              emailAddress: u.email,
              verification: { status: u.verified ? 'verified' : 'unverified' },
            },
          ],
        };
      }),
    },
  })),
}));

const { resolvePortalUser, verifyClerkSessionToken } = await import('./portal-identity.js');
const { ClerkAuthGuard, invalidateUserCache } = await import('./guards/clerk-auth.guard.js');
const { AuthController } = await import('./auth.controller.js');

type Row = {
  id: string;
  clerkUserId: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  mfaEnforced: boolean;
};

/** Minimal in-memory stand-in for the Prisma calls the identity code makes. */
function fakePrisma(rows: Row[]) {
  const notifications: any[] = [];
  let seq = rows.length;
  const find = (where: any) =>
    rows.find((r) =>
      where.clerkUserId !== undefined
        ? r.clerkUserId === where.clerkUserId
        : where.email !== undefined
          ? r.email === where.email
          : r.id === where.id,
    ) ?? null;
  return {
    rows,
    notifications,
    user: {
      findUnique: vi.fn(async ({ where }: any) => find(where)),
      create: vi.fn(async ({ data }: any) => {
        const { profile: _profile, ...rest } = data;
        const row = { id: `u${++seq}`, ...rest } as Row;
        rows.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const row = find(where)!;
        Object.assign(row, data);
        return row;
      }),
    },
    auditLog: { create: vi.fn(async () => ({})) },
    notification: {
      create: vi.fn(async ({ data }: any) => {
        notifications.push(data);
        return data;
      }),
    },
  } as any;
}

const ADMIN = 'stephenoderinde@gmail.com';
const adminRow = (): Row => ({
  id: 'admin',
  clerkUserId: 'clerk_admin',
  email: ADMIN,
  name: 'Oderinde Stephen',
  role: 'Owner',
  status: 'ACTIVE',
  mfaEnforced: true,
});

function httpContext(request: any) {
  return { switchToHttp: () => ({ getRequest: () => request }) } as any;
}

describe('portal identity', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_fake');
    vi.stubEnv('DATABASE_URL', 'postgres://fake');
    vi.stubEnv('ADMIN_EMAIL', ADMIN);
    clerkUsers.clear();
    invalidateUserCache();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('rejects a forged token whose signature does not verify', async () => {
    const forged = ['x', Buffer.from(JSON.stringify({ sub: 'clerk_admin' })).toString('base64'), 'y'];
    await expect(verifyClerkSessionToken(forged.join('.'))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('creates a new sign-up as a pending client and notifies the admin', async () => {
    const prisma = fakePrisma([adminRow()]);
    clerkUsers.set('clerk_new', { email: 'Client@Example.com', verified: true, first: 'Ada' });

    const user = await resolvePortalUser(prisma, 'clerk_new');

    expect(user).toMatchObject({ role: 'Client', status: 'PENDING_APPROVAL', email: 'client@example.com' });
    expect(prisma.notifications).toHaveLength(1);
    expect(prisma.notifications[0]).toMatchObject({ userId: 'admin', link: '/admin/clients' });
  });

  it('refuses a Clerk user whose email is not verified', async () => {
    const prisma = fakePrisma([adminRow()]);
    clerkUsers.set('clerk_unverified', { email: ADMIN, verified: false });

    await expect(resolvePortalUser(prisma, 'clerk_unverified')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.rows.find((r: Row) => r.id === 'admin').clerkUserId).toBe('clerk_admin');
  });

  it('gives admin access only to the ADMIN_EMAIL account', async () => {
    const promoted: Row = { ...adminRow(), id: 'other', clerkUserId: 'clerk_other', email: 'other@example.com' };
    const prisma = fakePrisma([adminRow(), promoted]);

    expect((await resolvePortalUser(prisma, 'clerk_admin')).role).toBe('Owner');
    // A stored Owner role on any other account is ignored.
    expect((await resolvePortalUser(prisma, 'clerk_other')).role).toBe('Client');
  });

  it('links the admin account to a new Clerk login only through the verified admin email', async () => {
    const prisma = fakePrisma([{ ...adminRow(), clerkUserId: 'clerk_owner_provisional' }]);
    clerkUsers.set('clerk_real_admin', { email: ADMIN, verified: true });

    const user = await resolvePortalUser(prisma, 'clerk_real_admin');

    expect(user).toMatchObject({ id: 'admin', role: 'Owner', status: 'ACTIVE' });
  });

  it('ignores an x-user-email header naming the admin', async () => {
    const prisma = fakePrisma([adminRow()]);
    clerkUsers.set('clerk_attacker', { email: 'attacker@example.com', verified: true });
    const request: any = {
      headers: { authorization: 'Bearer valid:clerk_attacker', 'x-user-email': ADMIN },
      originalUrl: '/api/admin/projects',
    };

    await new ClerkAuthGuard(prisma).canActivate(httpContext(request));

    expect(request.user).toMatchObject({ email: 'attacker@example.com', role: 'Client' });
    expect(prisma.rows.find((r: Row) => r.id === 'admin').clerkUserId).toBe('clerk_admin');
  });

  it('register-client ignores the email and Clerk id in the request body', async () => {
    const prisma = fakePrisma([adminRow()]);
    clerkUsers.set('clerk_attacker', { email: 'attacker@example.com', verified: true });
    const request: any = { headers: { authorization: 'Bearer valid:clerk_attacker' } };
    await new ClerkAuthGuard(prisma).canActivate(httpContext(request));

    const result = await new AuthController(prisma).registerClient(request.user);

    expect(result.status).toBe('PENDING_APPROVAL');
    expect(prisma.rows.find((r: Row) => r.id === 'admin').clerkUserId).toBe('clerk_admin');
  });
});
