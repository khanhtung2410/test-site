import { describe, expect, it } from 'vitest';
import { canReviewAttempt, getAttemptExpiresAt } from './attempt-time';

describe('getAttemptExpiresAt', () => {
  it('grants the full duration from start without consulting the exam close time', () => {
    const startedAt = new Date('2026-12-01T10:00:00.000Z');

    expect(getAttemptExpiresAt(startedAt, 45)).toEqual(new Date('2026-12-01T10:45:00.000Z'));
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
