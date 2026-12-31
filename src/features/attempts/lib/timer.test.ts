import { describe, expect, it } from 'vitest';
import { clock, remainingSeconds, remainingSecondsFromOffset, timerMilestone } from './timer';

describe('remainingSeconds', () => {
  it('tính chênh lệch và làm tròn lên', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z')).toBe(2533);
    expect(remainingSeconds('2026-11-27T08:00:00.400Z', '2026-11-27T08:00:00.000Z')).toBe(1);
  });
  it('trả 300 khi state là near', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z', 'near')).toBe(
      300,
    );
  });
  it('không trả số âm hoặc NaN', () => {
    expect(remainingSeconds('2026-11-27T07:00:00.000Z', '2026-11-27T08:00:00.000Z')).toBe(0);
    expect(remainingSeconds('không-phả-i-ngày', '2026-11-27T08:00:00.000Z')).toBe(0);
  });
});

describe('remainingSecondsFromOffset', () => {
  it('tính remaining seconds từ client now + server offset', () => {
    const expiresAt = '2026-11-27T08:42:13.000Z';
    const clientNowMs = Date.parse(expiresAt) - 600_000; // 600 seconds earlier
    expect(remainingSecondsFromOffset(expiresAt, clientNowMs, 0)).toBe(600);
  });
  it('không hiện 0 khi vẫn còn dưới một giây', () => {
    const expiresAt = '2026-11-27T08:42:13.000Z';
    const clientNowMs = Date.parse(expiresAt) - 400;
    expect(remainingSecondsFromOffset(expiresAt, clientNowMs, 0)).toBe(1);
  });
  it('remainingSecondsFromOffset không trả số âm hoặc NaN', () => {
    const future = '2026-11-27T08:42:13.000Z';
    const clientNowMs = Date.parse(future) - 600_000;
    expect(remainingSecondsFromOffset('2026-11-27T07:00:00.000Z', clientNowMs, 0)).toBe(0);
    expect(remainingSecondsFromOffset('không-phả-i-ngày', clientNowMs, 0)).toBe(0);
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
