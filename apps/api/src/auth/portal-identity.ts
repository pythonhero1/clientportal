import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createClerkClient, verifyToken } from '@clerk/backend';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from './decorators/current-user.decorator.js';
import { EmailService } from '../notifications/services/email.service.js';

/**
 * The single source of truth for "who is this request".
 *
 * Rules:
 * 1. Identity comes only from a Clerk session token whose signature verifies. Nothing the browser
 *    sends besides that token (emails, names, user ids in headers or bodies) is trusted.
 * 2. A new Clerk user is linked to a portal account only through an email address Clerk has verified.
 * 3. Admin (Owner) access belongs to exactly one person: the portal account whose email equals
 *    ADMIN_EMAIL. Every other account is a Client, whatever its stored role.
 * 4. Everyone else who signs up starts as PENDING_APPROVAL until the admin activates them.
 */

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || process.env.OWNER_EMAIL || 'stephenoderinde@gmail.com')
    .trim()
    .toLowerCase();
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && email.trim().toLowerCase() === getAdminEmail();
}

function getSecretKey(): string {
  return (process.env.CLERK_SECRET_KEY || '').trim().replace(/^['"]|['"]$/g, '');
}

let clerkClient: ReturnType<typeof createClerkClient> | null = null;
function getClerk() {
  const secretKey = getSecretKey();
  if (!secretKey) return null;
  if (!clerkClient) {
    clerkClient = createClerkClient({ secretKey });
  }
  return clerkClient;
}

/** Verifies a Clerk session token's signature and expiry. Returns the Clerk user id. */
export async function verifyClerkSessionToken(token: string | undefined | null): Promise<string> {
  const secretKey = getSecretKey();
  if (!secretKey) {
    throw new ServiceUnavailableException('Authentication is not configured on this server.');
  }
  if (!token) {
    throw new UnauthorizedException('Missing authentication session.');
  }
  try {
    const verified = await verifyToken(token, { secretKey });
    if (verified?.sub) return verified.sub;
  } catch {
    // fall through
  }
  throw new UnauthorizedException('Invalid or expired authentication session.');
}

interface VerifiedClerkProfile {
  email: string;
  name: string | null;
}

/** Reads the user's primary email from Clerk and requires that Clerk has verified it. */
async function fetchVerifiedClerkProfile(clerkUserId: string): Promise<VerifiedClerkProfile> {
  const clerk = getClerk();
  if (!clerk) {
    throw new ServiceUnavailableException('Authentication is not configured on this server.');
  }
  const clerkUser = await clerk.users.getUser(clerkUserId);
  const primary =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ??
    clerkUser.emailAddresses[0];
  if (!primary || primary.verification?.status !== 'verified') {
    throw new UnauthorizedException({
      statusCode: 401,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Verify your email address before signing in to the portal.',
    });
  }
  const name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() || null;
  return { email: primary.emailAddress.trim().toLowerCase(), name };
}

/**
 * Finds the portal account for a verified Clerk user, creating it on first sign-in.
 * New accounts are Clients awaiting approval, except the ADMIN_EMAIL account.
 */
export async function resolvePortalUser(
  prisma: PrismaService,
  clerkUserId: string,
): Promise<AuthenticatedUser> {
  if (!process.env.DATABASE_URL) {
    throw new ServiceUnavailableException('The portal database is not configured.');
  }

  let user = await prisma.user.findUnique({ where: { clerkUserId } });

  if (!user) {
    const profile = await fetchVerifiedClerkProfile(clerkUserId);
    const isAdmin = isAdminEmail(profile.email);
    const existing = await prisma.user.findUnique({ where: { email: profile.email } });

    if (existing) {
      // Same verified email, new Clerk login (e.g. the account was recreated in Clerk).
      user = await prisma.user.update({
        where: { id: existing.id },
        data: { clerkUserId },
      });
      await prisma.auditLog
        .create({
          data: {
            actorId: user.id,
            action: 'ClerkIdentityLinked',
            targetType: 'User',
            targetId: user.id,
            metadata: { clerkUserId, email: profile.email, previous: existing.clerkUserId },
          },
        })
        .catch(() => {});
    } else {
      user = await prisma.user.create({
        data: {
          clerkUserId,
          email: profile.email,
          name: isAdmin ? profile.name || 'Oderinde Stephen' : profile.name,
          role: isAdmin ? 'Owner' : 'Client',
          status: isAdmin ? 'ACTIVE' : 'PENDING_APPROVAL',
          mfaEnforced: isAdmin,
          profile: { create: { timezone: 'Africa/Lagos' } },
        },
      });
      await prisma.auditLog
        .create({
          data: {
            actorId: user.id,
            action: 'ClientRegistered',
            targetType: 'User',
            targetId: user.id,
            metadata: {
              message: isAdmin
                ? 'Admin account created'
                : 'New client registration awaiting Admin approval',
              clerkUserId,
              email: profile.email,
            },
          },
        })
        .catch(() => {});

      if (!isAdmin) {
        const admin = await prisma.user.findUnique({ where: { email: getAdminEmail() } });
        if (admin) {
          await prisma.notification
            .create({
              data: {
                userId: admin.id,
                type: 'SYSTEM_ALERT',
                title: 'New Client Registration',
                message: `${user.name || user.email} has registered and is awaiting your approval.`,
                link: '/admin/clients',
                data: { userId: user.id, email: user.email },
              },
            })
            .catch(() => {});
          // Email the admin too, so a new sign-up is never missed (no-op until email is configured).
          void new EmailService()
            .send({
              to: admin.email,
              subject: 'New client sign-up waiting for approval',
              title: 'New client registration',
              message: `${user.name || user.email} has signed up and is waiting for your approval.`,
              link: '/admin/clients',
              ctaLabel: 'Review sign-ups',
            })
            .catch(() => {});
        }
      }
    }
  }

  const isAdmin = isAdminEmail(user.email);

  // Keep the admin account's stored record consistent with rule 3.
  if (isAdmin && (user.role !== 'Owner' || user.status !== 'ACTIVE' || !user.mfaEnforced)) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { role: 'Owner', status: 'ACTIVE', mfaEnforced: true },
    });
  }

  return {
    id: user.id,
    clerkUserId: user.clerkUserId,
    email: user.email,
    name: user.name,
    role: isAdmin ? 'Owner' : 'Client',
    status: user.status,
    mfaEnforced: isAdmin,
  } as AuthenticatedUser;
}
