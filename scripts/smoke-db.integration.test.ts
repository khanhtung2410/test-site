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

  async function countRows(sql: string, params: unknown[]): Promise<number> {
    const client = new Client({ connectionString });
    await client.connect();
    try {
      const result = await client.query<{ n: number }>(sql, params);
      return result.rows[0]?.n ?? -1;
    } finally {
      await client.end();
    }
  }

  it('fixture smoke không ẩn đề và chỉ gán đề cho lớp của học viên smoke', async () => {
    const tag = `smoke-it-${Date.now()}-cls`;
    const fixture = await seedAttempt({ questionCount: 1, tag, classOnly: true });
    if (!fixture.attemptId || !fixture.classId) throw new Error('fixture thiếu attempt hoặc lớp');

    expect(
      await countRows(
        'SELECT COUNT(*)::int AS n FROM "Exam" WHERE id = $1 AND "hiddenFromStudents" = false',
        [fixture.examId],
      ),
    ).toBe(1);
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "ExamClass" WHERE "examId" = $1', [
        fixture.examId,
      ]),
    ).toBe(1);
    expect(
      await countRows(
        'SELECT COUNT(*)::int AS n FROM "ClassMember" WHERE "classId" = $1 AND "studentId" = $2',
        [fixture.classId, fixture.studentUsername],
      ),
    ).toBe(1);
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "ClassMember" WHERE "classId" = $1', [
        fixture.classId,
      ]),
    ).toBe(1);

    await deleteSmokeRows(connectionString!, {
      smokeTag: tag,
      studentUsername: fixture.studentUsername,
      examId: fixture.examId,
      attemptId: fixture.attemptId,
      classId: fixture.classId,
      questionIds: fixture.questionIds,
    });
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "Class" WHERE id = $1', [fixture.classId]),
    ).toBe(0);
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "User" WHERE id LIKE $1', [`${tag}-%`]),
    ).toBe(0);
  });

  it('deleteSmokeRowsByTag xoá cả lớp, thành viên và liên kết đề-lớp của smoke', async () => {
    const tag = `smoke-it-${Date.now()}-tag`;
    const fixture = await seedAttempt({ questionCount: 1, tag, classOnly: true });
    // Import động: smoke-cleanup chạy main() khi được import (không có SMOKE_TAG thì chỉ in thông báo).
    const { deleteSmokeRowsByTag } = await import('./smoke-cleanup');

    await deleteSmokeRowsByTag(connectionString!, tag);
    for (const table of ['Class', 'Exam', 'User', 'Question']) {
      expect(
        await countRows(`SELECT COUNT(*)::int AS n FROM "${table}" WHERE id LIKE $1`, [`${tag}-%`]),
      ).toBe(0);
    }
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "ClassMember" WHERE "classId" = $1', [
        fixture.classId,
      ]),
    ).toBe(0);
    expect(
      await countRows('SELECT COUNT(*)::int AS n FROM "ExamClass" WHERE "examId" = $1', [
        fixture.examId,
      ]),
    ).toBe(0);
  });
});
