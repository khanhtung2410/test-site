import { Client } from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import {
  closeAttemptFixtureClient,
  readAttemptRow,
  seedAttempt,
} from '../e2e/helpers/attempt-fixture';
import { assertSmokeSchema, deleteSmokeRows, type SmokeManifest } from './smoke-lib';

const connectionString = process.env.DATABASE_URL;

describe.skipIf(!connectionString)('deleteSmokeRows', () => {
  afterAll(async () => {
    await closeAttemptFixtureClient();
  });

  it('kiểm tra schema smoke trên database thật', async () => {
    await expect(assertSmokeSchema(connectionString!)).resolves.toBeUndefined();
  });

  it('xoá attempt, exam, question và user', async () => {
    const fixture = await seedAttempt({ questionCount: 1 });
    if (!fixture.attemptId) throw new Error('fixture không có attempt');
    const manifest: SmokeManifest = {
      smokeTag: 'it',
      studentUsername: fixture.studentUsername,
      examId: fixture.examId,
      attemptId: fixture.attemptId,
      questionIds: fixture.questionIds,
    };

    await deleteSmokeRows(connectionString!, manifest);
    expect(await readAttemptRow(fixture.attemptId)).toBeNull();

    const client = new Client({ connectionString });
    await client.connect();
    try {
      const exam = await client.query<{ n: number }>(
        'SELECT COUNT(*)::int AS n FROM "Exam" WHERE id = $1',
        [fixture.examId],
      );
      const student = await client.query<{ n: number }>(
        'SELECT COUNT(*)::int AS n FROM "User" WHERE username = $1',
        [fixture.studentUsername],
      );
      expect(exam.rows[0]?.n).toBe(0);
      expect(student.rows[0]?.n).toBe(0);
    } finally {
      await client.end();
    }
  });
});
