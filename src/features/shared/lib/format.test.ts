import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDuration, formatSubmittedAt } from './format';

describe('formatSubmittedAt', () => {
  it('format UTC HH:mm, DD/MM/YYYY với pad 2 chữ số', () => {
    expect(formatSubmittedAt('2026-11-26T09:42:00.000Z')).toBe('09:42, 26/11/2026');
    expect(formatSubmittedAt('2026-01-02T00:05:00.000Z')).toBe('00:05, 02/01/2026');
  });
  it('trả dấu gạch khi ngày không hợp lệ', () => {
    expect(formatSubmittedAt('không-phải-ngày')).toBe('—');
  });
});

describe('formatDateTime', () => {
  it('đổi mốc UTC sang giờ Asia/Ho_Chi_Minh (UTC+7), không in chuỗi ISO', () => {
    const formatted = formatDateTime('2026-12-30T07:30:53.556Z');
    expect(formatted).toContain('14:30');
    expect(formatted).toContain('30/12');
    expect(formatted).not.toContain('07:30');
    expect(formatted).not.toContain('T07:30');
  });

  it('đổi ngày khi giờ Việt Nam sang ngày hôm sau', () => {
    const formatted = formatDateTime('2026-12-30T17:30:00.000Z');
    expect(formatted).toContain('00:30');
    expect(formatted).toContain('31/12');
    expect(formatted).not.toContain('30/12');
  });

  it('trả dấu gạch cho giá trị rỗng hoặc ngày không hợp lệ', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime('không-phải-ngày')).toBe('—');
  });
});

describe('formatDuration', () => {
  it('format phút và giây', () => {
    expect(formatDuration(754)).toBe('12 phút 34 giây');
    expect(formatDuration(60)).toBe('1 phút');
    expect(formatDuration(45)).toBe('45 giây');
  });
  it('kẹp giá trị âm và không hợp lệ về 0', () => {
    expect(formatDuration(-5)).toBe('0 giây');
    expect(formatDuration(Number.NaN)).toBe('0 giây');
  });
});
