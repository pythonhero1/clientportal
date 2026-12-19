import { describe, expect, it } from 'vitest';
import { relativeDay } from './updates-api';

describe('relativeDay', () => {
  const now = new Date('2026-12-20T12:00:00');
  it('reads naturally', () => {
    expect(relativeDay('2026-12-20T08:00:00', now)).toBe('Today');
    expect(relativeDay('2026-12-19T23:00:00', now)).toBe('Yesterday');
    expect(relativeDay('2026-12-16T10:00:00', now)).toBe('4 days ago');
    expect(relativeDay('2026-11-02T10:00:00', now)).not.toMatch(/ago/);
  });
});
