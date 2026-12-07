import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  REQUIRED_SMOKE_TABLES,
  median,
  missingSmokeTables,
  readLhReport,
  readManifest,
  removeManifest,
  summarizeReports,
  thresholdViolations,
  writeManifest,
} from './smoke-lib';

const report = (performance: number, accessibility: number, cls: number) => ({
  categories: {
    performance: { score: performance },
    accessibility: { score: accessibility },
  },
  audits: { 'cumulative-layout-shift': { numericValue: cls } },
});

describe('median', () => {
  it('trả về giá trị duy nhất', () => expect(median([0.9])).toBe(0.9));
  it('trả về phần tử giữa với mảng lẻ', () => expect(median([0.7, 0.9, 0.8])).toBe(0.8));
  it('trả về trung bình hai phần tử giữa với mảng chẵn', () =>
    expect(median([0.7, 0.9])).toBeCloseTo(0.8, 10));
  it('ném lỗi với mảng rỗng', () => expect(() => median([])).toThrow('median: mang rong'));
});

describe('readLhReport', () => {
  it('đọc điểm hợp lệ', () =>
    expect(readLhReport(report(0.9, 0.95, 0.05))).toEqual({
      performance: 0.9,
      accessibility: 0.95,
      cls: 0.05,
    }));
  it('báo lỗi khi thiếu performance', () =>
    expect(() =>
      readLhReport({
        categories: { accessibility: { score: 1 } },
        audits: { 'cumulative-layout-shift': { numericValue: 0 } },
      }),
    ).toThrow('categories.performance.score'));
  it('báo lỗi khi thiếu CLS', () =>
    expect(() =>
      readLhReport({
        categories: { performance: { score: 1 }, accessibility: { score: 1 } },
        audits: {},
      }),
    ).toThrow('cumulative-layout-shift'));
});

describe('summarizeReports', () => {
  it('lấy median của ba lần chạy', () =>
    expect(
      summarizeReports([report(0.7, 0.9, 0.2), report(0.9, 0.95, 0.1), report(0.8, 1, 0.15)]),
    ).toEqual({ performance: 0.8, accessibility: 0.95, cls: 0.15 }));
  it('báo lỗi khi không có report', () =>
    expect(() => summarizeReports([])).toThrow('median: mang rong'));
});

describe('thresholdViolations', () => {
  it('đạt khi bằng ngưỡng', () =>
    expect(thresholdViolations({ performance: 0.85, accessibility: 0.9, cls: 0.1 })).toEqual([]));
  it('báo performance dưới ngưỡng', () =>
    expect(thresholdViolations({ performance: 0.84, accessibility: 0.9, cls: 0.1 })).toEqual([
      'performance 0.84 < 0.85',
    ]));
  it('báo accessibility dưới ngưỡng', () =>
    expect(thresholdViolations({ performance: 0.9, accessibility: 0.89, cls: 0.1 })).toEqual([
      'accessibility 0.89 < 0.90',
    ]));
  it('báo CLS trên ngưỡng', () =>
    expect(thresholdViolations({ performance: 0.9, accessibility: 0.9, cls: 0.11 })).toEqual([
      'cls 0.11 > 0.10',
    ]));
});

describe('missingSmokeTables', () => {
  it('không thiếu bảng nào khi đủ schema', () => {
    expect(missingSmokeTables(REQUIRED_SMOKE_TABLES)).toEqual([]);
  });
  it('báo thiếu LoginAttempt và giữ thứ tự cố định', () => {
    const present = REQUIRED_SMOKE_TABLES.filter((table) => table !== 'LoginAttempt');
    expect(missingSmokeTables(present)).toEqual(['LoginAttempt']);
  });
  it('báo thiếu nhiều bảng', () => {
    expect(missingSmokeTables([])).toEqual(REQUIRED_SMOKE_TABLES);
  });
});

describe('manifest', () => {
  it('ghi, đọc, xoá manifest', () => {
    const dir = mkdtempSync(join(tmpdir(), 'smoke-'));
    const path = join(dir, 'manifest.json');
    const manifest = {
      smokeTag: 't1',
      studentUsername: 'student_t1',
      examId: 'exam_t1',
      attemptId: 'attempt_t1',
      questionIds: ['q1'],
    };
    writeManifest(manifest, path);
    expect(readManifest(path)).toEqual(manifest);
    removeManifest(path);
    expect(readManifest(path)).toBeNull();
    rmSync(dir, { recursive: true, force: true });
  });
});
