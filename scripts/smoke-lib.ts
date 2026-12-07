import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Client } from 'pg';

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
    accessibility: readNumber(
      report?.categories?.accessibility?.score,
      'categories.accessibility.score',
    ),
    cls: readNumber(
      report?.audits?.['cumulative-layout-shift']?.numericValue,
      'cumulative-layout-shift',
    ),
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

export function thresholdViolations(
  scores: Scores,
  thresholds: Scores = SMOKE_THRESHOLDS,
): string[] {
  const violations: string[] = [];
  if (scores.performance < thresholds.performance) {
    violations.push(
      `performance ${scores.performance.toFixed(2)} < ${thresholds.performance.toFixed(2)}`,
    );
  }
  if (scores.accessibility < thresholds.accessibility) {
    violations.push(
      `accessibility ${scores.accessibility.toFixed(2)} < ${thresholds.accessibility.toFixed(2)}`,
    );
  }
  if (scores.cls > thresholds.cls) {
    violations.push(`cls ${scores.cls.toFixed(2)} > ${thresholds.cls.toFixed(2)}`);
  }
  return violations;
}

export type SmokeManifest = {
  smokeTag: string;
  studentUsername: string;
  examId: string;
  attemptId: string;
  questionIds: string[];
};

export const MANIFEST_PATH = '.smoke/manifest.json';

export function writeManifest(manifest: SmokeManifest, path = MANIFEST_PATH): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(manifest, null, 2));
}

export function readManifest(path = MANIFEST_PATH): SmokeManifest | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as SmokeManifest;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function removeManifest(path = MANIFEST_PATH): void {
  rmSync(path, { force: true });
}

export async function deleteSmokeRows(
  connectionString: string,
  manifest: SmokeManifest,
): Promise<void> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const exam = await client.query<{ authorId: string }>(
      'SELECT "authorId" FROM "Exam" WHERE id = $1',
      [manifest.examId],
    );
    const attempt = await client.query<{ studentId: string }>(
      'SELECT "studentId" FROM "Attempt" WHERE id = $1',
      [manifest.attemptId],
    );

    await client.query('DELETE FROM "Attempt" WHERE "examId" = $1 OR id = $2', [
      manifest.examId,
      manifest.attemptId,
    ]);
    await client.query('DELETE FROM "Exam" WHERE id = $1', [manifest.examId]);
    if (manifest.questionIds.length > 0) {
      await client.query('DELETE FROM "Question" WHERE id = ANY($1::text[])', [
        manifest.questionIds,
      ]);
    }

    const userIds = [exam.rows[0]?.authorId, attempt.rows[0]?.studentId].filter(
      (id): id is string => Boolean(id),
    );
    if (userIds.length > 0) {
      await client.query('DELETE FROM "User" WHERE id = ANY($1::text[])', [userIds]);
    }
    await client.query('DELETE FROM "LoginAttempt" WHERE username = $1', [
      manifest.studentUsername,
    ]);
  } finally {
    await client.end();
  }
}
