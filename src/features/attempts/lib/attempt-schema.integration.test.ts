import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = `schema_${Date.now()}`;

async function cleanup() {
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    `exam_${suffix}%`,
  );
  await prisma
    .$executeRawUnsafe(
      'DELETE FROM "AttemptTimeAdjustment" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
      `exam_${suffix}%`,
    )
    .catch(() => undefined);
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', `exam_${suffix}%`);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE id LIKE $1', `exam_${suffix}%`);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id LIKE $1', `user_${suffix}%`);
}

describe('attempt clock schema constraints', () => {
  beforeAll(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it('rejects attempt expiresAt after windowClosesAt', async () => {
    const authorId = `user_${suffix}_teacher`;
    const studentId = `user_${suffix}_student`;
    const examId = `exam_${suffix}_1`;
    const attemptId = `attempt_${suffix}_1`;
    const now = new Date('2026-12-03T10:00:00.000Z');
    const windowClosesAt = new Date('2026-12-03T10:30:00.000Z');
    const expiresAt = new Date('2026-12-03T10:31:00.000Z');

    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'hash', 'TEACHER', $4, $4), ($5, $6, $7, 'hash', 'STUDENT', $4, $4)`,
      authorId,
      `t_${suffix}`,
      'Teacher',
      now,
      studentId,
      `s_${suffix}`,
      'Student',
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "createdAt", "updatedAt")
       VALUES ($1, $2, 'Exam', 30, 1, $3, $4, $3, $3)`,
      examId,
      authorId,
      now,
      windowClosesAt,
    );

    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Attempt" (id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt", score, "maxScore", "allowReview", "createdAt", "updatedAt", "durationSeconds", "extraSeconds", "windowClosesAt")
         VALUES ($1, $2, $3, 1, 'IN_PROGRESS', 'seed', $4, $5, NULL, NULL, 10, false, $4, $4, 1800, 0, $6)`,
        attemptId,
        examId,
        studentId,
        now,
        expiresAt,
        windowClosesAt,
      ),
    ).rejects.toThrow(/attempt_window_close_chk|violates check constraint/i);
  });
});
