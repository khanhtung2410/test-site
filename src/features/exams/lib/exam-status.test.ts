import { describe, expect, it } from 'vitest';
import { getExamAvailabilityStatus } from '@/features/exams/lib/exam-status';

describe('getExamAvailabilityStatus', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');

  it('marks an exam before its opening time as upcoming', () => {
    expect(
      getExamAvailabilityStatus(
        new Date('2026-12-02T12:00:00.000Z'),
        new Date('2026-12-03T12:00:00.000Z'),
        now,
      ),
    ).toBe('upcoming');
  });

  it('marks an exam in its window as open and one past close as closed', () => {
    expect(
      getExamAvailabilityStatus(
        new Date('2026-12-01T11:00:00.000Z'),
        new Date('2026-12-01T13:00:00.000Z'),
        now,
      ),
    ).toBe('open');
    expect(
      getExamAvailabilityStatus(
        new Date('2026-12-01T10:00:00.000Z'),
        new Date('2026-12-01T11:00:00.000Z'),
        now,
      ),
    ).toBe('closed');
  });
});
