import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { OnboardingService, buildOnboarding } from './onboarding.service.js';

const base = { stored: {}, questionnaire: null, docCategories: [], hasCall: false, kickoff: false };
const status = (r: ReturnType<typeof buildOnboarding>, key: string) => r.steps.find((s) => s.stepKey === key)?.status;

describe('onboarding progress', () => {
  it('starts with only the account done and the questionnaire up next', () => {
    const r = buildOnboarding('p1', base);
    expect(r.completedCount).toBe(1);
    expect(r.totalCount).toBe(7);
    expect(r.nextStepKey).toBe('QUESTIONNAIRE');
  });

  it('ticks steps off from real activity', () => {
    const r = buildOnboarding('p1', {
      ...base,
      questionnaire: { isDraft: false, submittedAt: new Date() },
      docCategories: ['BRAND_GUIDELINES', 'CONTENT'],
      hasCall: true,
    });
    expect(status(r, 'QUESTIONNAIRE')).toBe('COMPLETED');
    expect(status(r, 'BRAND_ASSETS')).toBe('COMPLETED');
    expect(status(r, 'CONTENT_UPLOAD')).toBe('COMPLETED');
    expect(status(r, 'KICKOFF_CALL')).toBe('COMPLETED');
    expect(r.nextStepKey).toBe('ACCESS_CREDENTIALS');
  });

  it('shows a saved draft as in progress and respects steps marked done', () => {
    const r = buildOnboarding('p1', {
      ...base,
      questionnaire: { isDraft: true, submittedAt: null },
      stored: { ACCESS_CREDENTIALS: 'COMPLETED' },
    });
    expect(status(r, 'QUESTIONNAIRE')).toBe('IN_PROGRESS');
    expect(status(r, 'ACCESS_CREDENTIALS')).toBe('COMPLETED');
  });

  it('is complete once Stephen confirms kickoff', () => {
    const r = buildOnboarding('p1', { ...base, kickoff: true });
    expect(status(r, 'KICKOFF_APPROVAL')).toBe('COMPLETED');
    expect(status(r, 'KICKOFF_CALL')).toBe('COMPLETED');
  });

  it('does not let anyone mark kickoff or the questionnaire done by hand', async () => {
    const svc = new OnboardingService({ onboardingStep: { upsert: vi.fn() } } as any);
    await expect(svc.updateStep('p1', 'KICKOFF_APPROVAL', { status: 'COMPLETED' } as any)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.updateStep('p1', 'QUESTIONNAIRE', { status: 'COMPLETED' } as any)).rejects.toBeInstanceOf(BadRequestException);
  });
});
