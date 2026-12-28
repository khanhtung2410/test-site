import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import {
  FIXTURE_CLEANUP_DIR,
  FIXTURE_CLEANUP_PREFIX,
  type FixtureCleanupRecord,
} from './helpers/fixture-cleanup';

export interface FixtureCleanupFailure {
  record: FixtureCleanupRecord;
  error: Error;
}

export interface FixtureCleanupResult {
  cleaned: number;
  failed: FixtureCleanupFailure[];
}

async function deleteRecord(client: Client, record: FixtureCleanupRecord): Promise<void> {
  if (record.kind === 'attempt') {
    await client.query('DELETE FROM "Attempt" WHERE "examId" = $1', [record.examId]);
    await client.query('DELETE FROM "Exam" WHERE id = $1', [record.examId]);
    await client.query('DELETE FROM "Question" WHERE id = ANY($1)', [record.questionIds]);
    await client.query('DELETE FROM "User" WHERE id = ANY($1)', [record.userIds]);
    return;
  }
  if (record.kind === 'question') {
    await client.query('DELETE FROM "ExamQuestion" WHERE "questionId" = $1', [record.questionId]);
    await client.query('DELETE FROM "Question" WHERE id = $1', [record.questionId]);
    await client.query('DELETE FROM "Tag" WHERE id = $1', [record.tagId]);
    return;
  }
  const teacherId = record.teacherId;
  const examIds = 'SELECT id FROM "Exam" WHERE "authorId" = $1';
  const classIds = 'SELECT id FROM "Class" WHERE "ownerId" = $1';
  await client.query(
    `DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (${examIds}))`,
    [teacherId],
  );
  await client.query(
    `DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (${examIds}))`,
    [teacherId],
  );
  await client.query(`DELETE FROM "Attempt" WHERE "examId" IN (${examIds})`, [teacherId]);
  await client.query(
    `DELETE FROM "ExamClass" WHERE "examId" IN (${examIds}) OR "classId" IN (${classIds})`,
    [teacherId],
  );
  await client.query(`DELETE FROM "ExamQuestion" WHERE "examId" IN (${examIds})`, [teacherId]);
  await client.query(`DELETE FROM "Exam" WHERE "authorId" = $1`, [teacherId]);
  await client.query(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE "authorId" = $1)',
    [teacherId],
  );
  await client.query('DELETE FROM "Question" WHERE "authorId" = $1', [teacherId]);
  await client.query(`DELETE FROM "ClassMember" WHERE "classId" IN (${classIds})`, [teacherId]);
  await client.query('DELETE FROM "Class" WHERE "ownerId" = $1', [teacherId]);
  await client.query('DELETE FROM "User" WHERE id = ANY($1)', [record.userIds]);
}

export async function cleanupFixtureRecords(
  client: Client,
  records: FixtureCleanupRecord[],
  logError: (message: string, error: unknown) => void = console.error,
): Promise<FixtureCleanupResult> {
  const failed: FixtureCleanupFailure[] = [];
  for (const record of records) {
    try {
      await client.query('BEGIN');
      await deleteRecord(client, record);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      const failure = error instanceof Error ? error : new Error(String(error));
      failed.push({ record, error: failure });
      logError(`Không dọn được nhóm fixture E2E: ${JSON.stringify(record)}`, failure);
    }
  }
  return { cleaned: records.length - failed.length, failed };
}

export default async function globalTeardown(): Promise<void> {
  let files: string[];
  try {
    files = readdirSync(FIXTURE_CLEANUP_DIR).filter(
      (name) => name.startsWith(FIXTURE_CLEANUP_PREFIX) && name.endsWith('.jsonl'),
    );
  } catch {
    return;
  }
  if (files.length === 0) return;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL chưa được đặt để dọn fixture E2E');
  }
  const client = new Client({ connectionString });
  await client.connect();
  const failures: FixtureCleanupFailure[] = [];
  try {
    for (const file of files) {
      const filePath = path.join(FIXTURE_CLEANUP_DIR, file);
      const records: FixtureCleanupRecord[] = [];
      for (const line of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
        if (!line.trim()) continue;
        records.push(JSON.parse(line) as FixtureCleanupRecord);
      }
      const result = await cleanupFixtureRecords(client, records);
      failures.push(...result.failed);
      if (result.failed.length === 0) {
        rmSync(filePath, { force: true });
      } else {
        writeFileSync(
          filePath,
          `${result.failed.map(({ record }) => JSON.stringify(record)).join('\n')}\n`,
          'utf8',
        );
      }
    }
  } finally {
    await client.end();
  }

  if (failures.length > 0) {
    throw new Error(
      `Không dọn được ${failures.length} nhóm fixture E2E; xem log và file ${FIXTURE_CLEANUP_PREFIX}*.jsonl còn lại.`,
    );
  }
}
