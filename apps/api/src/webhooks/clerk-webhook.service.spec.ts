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
