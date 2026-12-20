import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { buildGettingStarted, normaliseBrief } from './getting-started.service.js';

const base = { name: null, phone: null, hasBrief: false, hasCall: false, hasProject: false, brief: null };

describe('buildGettingStarted', () => {
  it('starts a new client on their profile with only approval done', () => {
    const r = buildGettingStarted(base);
    expect(r.completedCount).toBe(1);
    expect(r.totalCount).toBe(5);
    expect(r.nextStepKey).toBe('PROFILE');
    expect(r.hasProject).toBe(false);
  });

  it('moves to the brief, then the call, then waits for the proposal', () => {
    expect(buildGettingStarted({ ...base, name: 'Ada', phone: '080' }).nextStepKey).toBe('PROJECT_BRIEF');
    expect(buildGettingStarted({ ...base, name: 'Ada', phone: '080', hasBrief: true }).nextStepKey).toBe('DISCOVERY_CALL');
    const waiting = buildGettingStarted({ ...base, name: 'Ada', phone: '080', hasBrief: true, hasCall: true });
    expect(waiting.nextStepKey).toBe('PROPOSAL');
    expect(waiting.completedCount).toBe(4);
  });

  it('needs both a name and a phone for the profile step', () => {
    const r = buildGettingStarted({ ...base, name: 'Ada', phone: '  ' });
    expect(r.steps.find((s) => s.key === 'PROFILE')!.done).toBe(false);
  });

  it('suggests a step the client can act on before the proposal', () => {
    const r = buildGettingStarted({ ...base, name: 'Ada', phone: '080', hasCall: true });
    expect(r.nextStepKey).toBe('PROJECT_BRIEF');
  });
});

describe('normaliseBrief', () => {
  const ok = { projectType: 'New website', goals: 'A five page site for my bakery with online ordering.' };

  it('accepts a valid brief and fixes up the website address', () => {
    const b = normaliseBrief({ ...ok, currentWebsite: 'mybakery.com', budget: ' ₦500k ' });
    expect(b.currentWebsite).toBe('https://mybakery.com/');
    expect(b.budget).toBe('₦500k');
    expect(b.timeline).toBeNull();
  });

  it('rejects unknown project types, short goals and bad addresses', () => {
    expect(() => normaliseBrief({ ...ok, projectType: 'Hack' })).toThrow(BadRequestException);
    expect(() => normaliseBrief({ ...ok, goals: 'site' })).toThrow(BadRequestException);
    expect(() => normaliseBrief({ ...ok, currentWebsite: 'not a site' })).toThrow(BadRequestException);
    expect(() => normaliseBrief(null)).toThrow(BadRequestException);
  });
});
