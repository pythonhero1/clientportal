import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { assertAuthConfigured, isMockAuthAllowed } from './mock-auth.js';
import { ClerkAuthGuard } from './guards/clerk-auth.guard.js';

const ownerImpersonation = {
  headers: { 'x-mock-user-id': 'attacker', 'x-mock-role': 'Owner' },
};

function contextFor(request: object) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as any;
}

describe('mock authentication', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is allowed only in automated tests', () => {
    vi.stubEnv('NODE_ENV', 'test');
    expect(isMockAuthAllowed()).toBe(true);
    for (const env of ['development', 'production', '']) {
      vi.stubEnv('NODE_ENV', env);
      expect(isMockAuthAllowed()).toBe(false);
    }
  });

  it('rejects x-mock headers in production even without CLERK_SECRET_KEY', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_SECRET_KEY', '');
    const request = { ...ownerImpersonation, user: undefined };
    const guard = new ClerkAuthGuard({} as any);

    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(request.user).toBeUndefined();
  });

  it('rejects x-mock headers in development without CLERK_SECRET_KEY', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CLERK_SECRET_KEY', '');
    const guard = new ClerkAuthGuard({} as any);

    await expect(guard.canActivate(contextFor({ ...ownerImpersonation }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('still accepts x-mock headers in tests', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const request: any = { ...ownerImpersonation };
    const guard = new ClerkAuthGuard({} as any);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user.role).toBe('Owner');
  });
});

describe('startup authentication check', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('refuses to start in production without CLERK_SECRET_KEY', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_SECRET_KEY', '');
    expect(() => assertAuthConfigured()).toThrow(/CLERK_SECRET_KEY is required/);
  });

  it('refuses to start when NODE_ENV is unset and the key is missing', () => {
    vi.stubEnv('NODE_ENV', undefined as unknown as string);
    vi.stubEnv('CLERK_SECRET_KEY', '');
    expect(() => assertAuthConfigured()).toThrow(/CLERK_SECRET_KEY is required/);
  });

  it('starts in production with a key, and in development without one', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_example');
    expect(() => assertAuthConfigured()).not.toThrow();

    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CLERK_SECRET_KEY', '');
    expect(() => assertAuthConfigured()).not.toThrow();
  });
});
