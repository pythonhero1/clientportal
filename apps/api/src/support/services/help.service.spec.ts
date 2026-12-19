import { describe, expect, it, vi } from 'vitest';
import { HelpService } from './help.service.js';
import { DEFAULT_HELP } from '../content/default-help.js';

describe('starter help articles', () => {
  const makePrisma = (alreadyAdded: boolean) => {
    const tx = {
      helpCategory: { upsert: vi.fn().mockResolvedValue({ id: 'c1' }) },
      helpArticle: { upsert: vi.fn() },
      portalSetting: { create: vi.fn() },
    };
    return {
      tx,
      portalSetting: { findUnique: vi.fn().mockResolvedValue(alreadyAdded ? { key: 'x' } : null) },
      $transaction: vi.fn((fn: any) => fn(tx)),
    };
  };

  it('adds every starter article once and records that it did', async () => {
    const prisma = makePrisma(false);
    expect(await new HelpService(prisma as any).addStarterArticles()).toBe(true);
    const total = DEFAULT_HELP.reduce((n, c) => n + c.articles.length, 0);
    expect(prisma.tx.helpArticle.upsert).toHaveBeenCalledTimes(total);
    expect(prisma.tx.portalSetting.create).toHaveBeenCalledTimes(1);
  });

  it('never adds them again', async () => {
    const prisma = makePrisma(true);
    expect(await new HelpService(prisma as any).addStarterArticles()).toBe(false);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses unique slugs', () => {
    const slugs = DEFAULT_HELP.flatMap((c) => c.articles.map((a) => a.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
