/**
 * Mock identities (x-mock-* headers and socket auth fields) exist only for automated tests.
 * They are never accepted in development or production, even when CLERK_SECRET_KEY is missing:
 * otherwise a misconfigured server would let anyone act as any user, including the Owner.
 */
export function isMockAuthAllowed(): boolean {
  return process.env.NODE_ENV === 'test';
}

/**
 * Environments that may run without Clerk credentials. Anything else (production, or an
 * unset NODE_ENV) must have CLERK_SECRET_KEY, or the API refuses to start.
 */
export function assertAuthConfigured(): void {
  const env = process.env.NODE_ENV;
  if (env === 'test' || env === 'development') return;
  const secretKey = (process.env.CLERK_SECRET_KEY || '').trim().replace(/^['"]|['"]$/g, '');
  if (!secretKey) {
    throw new Error(
      `CLERK_SECRET_KEY is required when NODE_ENV is "${env ?? 'unset'}". ` +
        'Refusing to start without authentication configured.',
    );
  }
}
