import { describe, expect, it } from 'vitest';
import { canReviewAttempt, getAttemptExpiresAt, getAttemptWindowWarning } from './attempt-time';

describe('getAttemptExpiresAt', () => {
  it('grants the full duration from start without consulting the exam close time', () => {
    const startedAt = new Date('2026-12-01T10:00:00.000Z');

    expect(getAttemptExpiresAt(startedAt, 45)).toEqual(new Date('2026-12-01T10:45:00.000Z'));
  });

  it('applies HARD_CLOSE: LEAST(startedAt + duration, windowClosesAt)', () => {
    expect(
      getAttemptExpiresAt(new Date('2026-01-01T08:50:00Z'), 60, new Date('2026-01-01T09:00:00Z')),
    ).toEqual(new Date('2026-01-01T09:00:00Z'));
  });

  it.each([
    ['permission disabled at start', false, true, false],
    ['permission enabled at start', true, false, true],
  ])(
    'uses the start-time review permission for %s',
    (_label, allowReviewAtStart, examSettingAfterStart, expected) => {
      const closesAt = new Date('2026-12-01T10:00:00.000Z');
      const now = new Date('2026-12-01T11:00:00.000Z');

      expect(examSettingAfterStart).not.toBe(allowReviewAtStart);
      expect(canReviewAttempt(allowReviewAtStart, closesAt, now)).toBe(expected);
    },
  );
});

describe('getAttemptWindowWarning', () => {
  it('shouldWarn when remaining window < duration', () => {
    const result = getAttemptWindowWarning({
      startedAt: new Date('2026-01-01T08:00:00Z'),
      durationMinutes: 60,
      windowClosesAt: new Date('2026-01-01T09:00:00Z'),
      now: new Date('2026-01-01T08:30:00Z'),
    });
    expect(result.shouldWarn).toBe(true);
    expect(result.remainingWindowSeconds).toBe(1800);
  });

  it('shouldWarn when remaining window nearly expired', () => {
    const result = getAttemptWindowWarning({
      startedAt: new Date('2026-01-01T08:00:00Z'),
      durationMinutes: 60,
      windowClosesAt: new Date('2026-01-01T09:00:00Z'),
      now: new Date('2026-01-01T08:55:00Z'),
    });
    expect(result.shouldWarn).toBe(true);
    expect(result.remainingWindowSeconds).toBe(300);
  });

  it('returns remainingWindowSeconds clamped at 0', () => {
    const result = getAttemptWindowWarning({
      startedAt: new Date('2026-01-01T08:00:00Z'),
      durationMinutes: 60,
      windowClosesAt: new Date('2026-01-01T09:00:00Z'),
      now: new Date('2026-01-01T09:01:00Z'),
    });
    expect(result.shouldWarn).toBe(true);
    expect(result.remainingWindowSeconds).toBe(0);
  });
});
