import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthenticatedUser } from '../decorators/current-user.decorator.js';
import { isMockAuthAllowed } from '../mock-auth.js';
import { resolvePortalUser, verifyClerkSessionToken } from '../portal-identity.js';

// Short-lived cache of resolved users, keyed by Clerk user id, to avoid a database query on every
// request. Status changes (approve, suspend, delete) call invalidateUserCache to apply at once.
interface CachedUser {
  user: AuthenticatedUser;
  expiresAt: number;
}
const userCache = new Map<string, CachedUser>();
const CACHE_TTL_MS = 60_000;

export function invalidateUserCache(identifier?: string) {
  if (!identifier) {
    userCache.clear();
    return;
  }
  userCache.delete(identifier);
  for (const [key, value] of userCache.entries()) {
    if (
      value.user.id === identifier ||
      value.user.email.toLowerCase() === identifier.toLowerCase() ||
      value.user.clerkUserId === identifier
    ) {
      userCache.delete(key);
    }
  }
}

/**
 * Authenticates HTTP requests. Identity comes only from a verified Clerk session token; see
 * auth/portal-identity.ts for how accounts, approval status and the single admin are resolved.
 */
@Injectable()
export class ClerkAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    // Mock identities are accepted only in automated tests (see auth/mock-auth.ts)
    if (isMockAuthAllowed()) {
      const mockUser = this.resolveTestIdentity(request, authHeader);
      if (mockUser) {
        request.user = mockUser;
        return true;
      }
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or malformed Authorization header.');
    }

    const clerkUserId = await verifyClerkSessionToken(authHeader.slice('Bearer '.length).trim());

    const cached = userCache.get(clerkUserId);
    if (cached && cached.expiresAt > Date.now()) {
      request.user = cached.user;
      return true;
    }

    const user = await resolvePortalUser(this.prisma, clerkUserId);
    userCache.set(clerkUserId, { user, expiresAt: Date.now() + CACHE_TTL_MS });
    request.user = user;
    return true;
  }

  /** Test-only identities: x-mock-* headers or "test_..." bearer tokens. */
  private resolveTestIdentity(request: any, authHeader?: string): AuthenticatedUser | null {
    const mockUserId = request.headers['x-mock-user-id'];
    if (mockUserId) {
      return {
        id: mockUserId,
        clerkUserId: `clerk_${mockUserId}`,
        email: `${mockUserId}@example.com`,
        name: `Mock ${mockUserId}`,
        role: request.headers['x-mock-role'] === 'Owner' ? 'Owner' : 'Client',
        status: request.headers['x-mock-status'] || 'ACTIVE',
        mfaEnforced: request.headers['x-mock-mfa'] === 'true',
      } as AuthenticatedUser;
    }

    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (token.startsWith('test_')) {
      const role = token.includes('owner') ? 'Owner' : 'Client';
      return {
        id: token,
        clerkUserId: `clerk_${token}`,
        email: `${token}@example.com`,
        name: token,
        role,
        status: token.includes('pending') ? 'PENDING_APPROVAL' : 'ACTIVE',
        mfaEnforced: role === 'Owner',
      } as AuthenticatedUser;
    }
    return null;
  }
}
