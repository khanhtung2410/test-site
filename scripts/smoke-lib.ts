export type Scores = {
  performance: number;
  accessibility: number;
  cls: number;
};

export const SMOKE_THRESHOLDS: Scores = {
  performance: 0.85,
  accessibility: 0.9,
  cls: 0.1,
};

export function median(values: number[]): number {
  if (values.length === 0) throw new Error('median: mang rong');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle]!;
  return (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function readNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Lighthouse report thiếu ${path}`);
  }
  return value;
}

export function readLhReport(json: unknown): Scores {
  const report = json as {
    categories?: { performance?: { score?: unknown }; accessibility?: { score?: unknown } };
    audits?: Record<string, { numericValue?: unknown } | undefined>;
  };
  return {
    performance: readNumber(report?.categories?.performance?.score, 'categories.performance.score'),
    accessibility: readNumber(report?.categories?.accessibility?.score, 'categories.accessibility.score'),
    cls: readNumber(report?.audits?.['cumulative-layout-shift']?.numericValue, 'cumulative-layout-shift'),
  };
}

export function summarizeReports(reports: unknown[]): Scores {
  const scores = reports.map(readLhReport);
  return {
    performance: median(scores.map((score) => score.performance)),
    accessibility: median(scores.map((score) => score.accessibility)),
    cls: median(scores.map((score) => score.cls)),
  };
}

export function thresholdViolations(scores: Scores, thresholds: Scores = SMOKE_THRESHOLDS): string[] {
  const violations: string[] = [];
  if (scores.performance < thresholds.performance) {
    violations.push(`performance ${scores.performance.toFixed(2)} < ${thresholds.performance.toFixed(2)}`);
  }
  if (scores.accessibility < thresholds.accessibility) {
    violations.push(`accessibility ${scores.accessibility.toFixed(2)} < ${thresholds.accessibility.toFixed(2)}`);
  }
  if (scores.cls > thresholds.cls) {
    violations.push(`cls ${scores.cls.toFixed(2)} > ${thresholds.cls.toFixed(2)}`);
  }
  return violations;
}
