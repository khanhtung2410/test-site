import { describe, expect, it } from 'vitest';
import { getMockResultStats, mockResultStats } from './results';

describe('mockResultStats theo lượt', () => {
  it('a-1 giữ số của mockup D3', () => {
    expect(getMockResultStats('a-1')).toEqual({
      correct: 8,
      wrong: 2,
      duration: '38:12',
    });
  });
  it('a-2 và a-3 có số riêng, không dùng lại của a-1', () => {
    expect(getMockResultStats('a-2')).toEqual({
      correct: 4,
      wrong: 1,
      duration: '18:40',
    });
    expect(getMockResultStats('a-3')).toEqual({
      correct: 8,
      wrong: 1,
      duration: '52:05',
    });
    expect(new Set(Object.values(mockResultStats).map((stats) => stats.duration)).size).toBe(3);
  });
  it('lượt lạ trả undefined', () => {
    expect(getMockResultStats('unknown')).toBeUndefined();
  });
});
