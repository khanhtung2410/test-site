import { describe, expect, it } from 'vitest';
import { clock, remainingSeconds, timerMilestone } from './timer';

describe('remainingSeconds', () => {
  it('tính chênh lệch và làm tròn xuống', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z')).toBe(2533);
  });
  it('trả 300 khi state là near', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z', 'near')).toBe(
      300,
    );
  });
  it('không trả số âm hoặc NaN', () => {
    expect(remainingSeconds('2026-11-27T07:00:00.000Z', '2026-11-27T08:00:00.000Z')).toBe(0);
    expect(remainingSeconds('không-phải-ngày', '2026-11-27T08:00:00.000Z')).toBe(0);
  });
});

describe('clock', () => {
  it('pad 2 chữ số và có giờ', () => {
    expect(clock(0)).toBe('00:00:00');
    expect(clock(2533)).toBe('00:42:13');
    expect(clock(3661)).toBe('01:01:01');
  });
});

describe('timerMilestone', () => {
  it('chỉ trả mốc 5 phút và 1 phút', () => {
    expect(timerMilestone(301)).toBe('');
    expect(timerMilestone(300)).toBe('Còn 5 phút');
    expect(timerMilestone(61)).toBe('Còn 5 phút');
    expect(timerMilestone(60)).toBe('Còn 1 phút');
    expect(timerMilestone(0)).toBe('Còn 1 phút');
  });
});
