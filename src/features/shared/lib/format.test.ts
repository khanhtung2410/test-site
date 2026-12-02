import { describe, expect, it } from 'vitest';
import { formatSubmittedAt } from './format';

describe('formatSubmittedAt', () => {
  it('format UTC HH:mm, DD/MM/YYYY với pad 2 chữ số', () => {
    expect(formatSubmittedAt('2026-11-26T09:42:00.000Z')).toBe('09:42, 26/11/2026');
    expect(formatSubmittedAt('2026-01-02T00:05:00.000Z')).toBe('00:05, 02/01/2026');
  });
  it('trả dấu gạch khi ngày không hợp lệ', () => {
    expect(formatSubmittedAt('không-phải-ngày')).toBe('—');
  });
});
