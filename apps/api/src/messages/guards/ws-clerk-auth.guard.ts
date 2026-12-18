import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthenticatedUser } from '../../auth/decorators/current-user.decorator.js';
import { isMockAuthAllowed } from '../../auth/mock-auth.js';
import { isAdminEmail } from '../../auth/portal-identity.js';
import type { Socket } from 'socket.io';

/**
 * Guards socket messages. The socket's identity is established once, from a verified Clerk token,
 * when it connects (MessagesGateway.handleConnection). Clerk tokens expire within minutes while a
 * socket stays open, so each message re-checks the account in the database instead: a suspended,
 * rejected or deleted account loses access immediately.
 */
@Injectable()
export class WsClerkAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient();

    // Mock identities are accepted only in automated tests (see auth/mock-auth.ts)
    if (isMockAuthAllowed()) {
      const mockUser = resolveTestSocketIdentity(client);
      if (mockUser) {
        if (mockUser.status !== 'ACTIVE') {
          throw new WsException('User account inactive.');
        }
        client.data.user = mockUser;
        return true;
      }
    }

    const user: AuthenticatedUser | undefined = client.data?.user;
    if (!user?.id) {
      throw new WsException('Not authenticated.');
    }

    if (!process.env.DATABASE_URL) {
      throw new WsException('The portal database is not configured.');
    }

    const current = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { status: true, email: true },
    });
    if (!current || current.status !== 'ACTIVE') {
      client.disconnect(true);
      throw new WsException('User account inactive or not found.');
    }

    client.data.user = {
      ...user,
      status: current.status,
      role: isAdminEmail(current.email) ? 'Owner' : 'Client',
    } as AuthenticatedUser;
    return true;
  }
}

/** Test-only socket identities: x-mock-* handshake fields or "test_..." tokens. */
export function resolveTestSocketIdentity(client: Socket): AuthenticatedUser | null {
  const handshake = client.handshake;
  const mockUserId =
    handshake.headers['x-mock-user-id'] || handshake.auth?.['x-mock-user-id'] || client.data?.user?.id;
  if (mockUserId) {
    const mockRole =
      handshake.headers['x-mock-role'] ||
      handshake.auth?.['x-mock-role'] ||
      (String(mockUserId).includes('owner') ? 'Owner' : 'Client');
    const mockStatus =
      handshake.headers['x-mock-status'] || handshake.auth?.['x-mock-status'] || 'ACTIVE';
    return {
      id: String(mockUserId),
      clerkUserId: `clerk_${mockUserId}`,
      email: `${mockUserId}@example.com`,
      name: `Mock ${mockUserId}`,
      role: mockRole === 'Owner' ? 'Owner' : 'Client',
      status: mockStatus as any,
      mfaEnforced: mockRole === 'Owner',
    } as AuthenticatedUser;
  }

  const authHeader =
    (handshake.headers['authorization'] as string | undefined) ||
    (handshake.auth?.token ? `Bearer ${handshake.auth.token}` : undefined);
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
