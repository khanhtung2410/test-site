import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = `schema_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function ids(name: string) {
  return {
    authorId: `user_${suffix}_${name}_teacher`,
    studentId: `user_${suffix}_${name}_student`,
    examId: `exam_${suffix}_${name}`,
    attemptId: `attempt_${suffix}_${name}`,
  };
}

async function cleanup() {
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptTimeAdjustment" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', `exam_${suffix}%`);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1',
    `exam_${suffix}%`,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE id LIKE $1', `exam_${suffix}%`);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id LIKE $1', `user_${suffix}%`);
}

async function seedBase(name: string) {
  const { authorId, studentId, examId } = ids(name);
  const now = new Date('2026-12-03T10:00:00.000Z');
  const closesAt = new Date('2026-12-03T10:30:00.000Z');
  await prisma.$executeRawUnsafe(
    `INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, 'hash', 'TEACHER', $4, $4), ($5, $6, $7, 'hash', 'STUDENT', $4, $4)`,
    authorId,
    `t_${suffix}_${name}`,
    'Teacher',
    now,
    studentId,
    `s_${suffix}_${name}`,
    'Student',
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "createdAt", "updatedAt")
     VALUES ($1, $2, 'Exam', 30, 2, $3, $4, $3, $3)`,
    examId,
    authorId,
    now,
    closesAt,
  );
  return { authorId, studentId, examId, now, closesAt };
}

async function insertAttempt(name: string, overrides: Record<string, unknown> = {}) {
  const { studentId, examId, now, closesAt } = await seedBase(name);
  const attemptId = ids(name).attemptId;
  const row = {
    id: attemptId,
    examId,
    studentId,
    attemptNumber: 1,
    status: 'IN_PROGRESS',
    seed: 'seed',
    startedAt: now,
    expiresAt: new Date('2026-12-03T10:20:00.000Z'),
    submittedAt: null as Date | null,
    score: null as number | null,
    maxScore: 10,
    allowReview: false,
    durationSeconds: 1800,
    extraSeconds: 0,
    windowClosesAt: closesAt,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };

  return prisma.$executeRawUnsafe(
    `INSERT INTO "Attempt" (
      id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt",
      score, "maxScore", "allowReview", "createdAt", "updatedAt", "durationSeconds", "extraSeconds", "windowClosesAt"
    ) VALUES ($1,$2,$3,$4,$5::"AttemptStatus",$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    row.id,
    row.examId,
    row.studentId,
    row.attemptNumber,
    row.status,
    row.seed,
    row.startedAt,
    row.expiresAt,
    row.submittedAt,
    row.score,
    row.maxScore,
    row.allowReview,
    row.createdAt,
    row.updatedAt,
    row.durationSeconds,
    row.extraSeconds,
    row.windowClosesAt,
  );
}

describe('attempt clock schema constraints', () => {
  beforeAll(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it('rejects exam closesAt before opensAt (exam_window_chk)', async () => {
    const { authorId } = await seedBase('exam_window');
    const examId = `exam_${suffix}_exam_window_bad`;
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "createdAt", "updatedAt")
         VALUES ($1,$2,'Bad',30,1,$3,$4,$3,$3)`,
        examId,
        authorId,
        new Date('2026-12-03T10:30:00.000Z'),
        new Date('2026-12-03T10:00:00.000Z'),
      ),
    ).rejects.toThrow(/exam_window_chk|violates check constraint/i);
  });

  it('rejects exam duration outside 1..480 (exam_duration_chk)', async () => {
    const { authorId } = await seedBase('exam_duration');
    const examId = `exam_${suffix}_exam_duration_bad`;
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "createdAt", "updatedAt")
         VALUES ($1,$2,'Bad',481,1,$3,$4,$3,$3)`,
        examId,
        authorId,
        new Date('2026-12-03T10:00:00.000Z'),
        new Date('2026-12-03T10:30:00.000Z'),
      ),
    ).rejects.toThrow(/exam_duration_chk|violates check constraint/i);
  });

  it('rejects attempt expiresAt not after startedAt (attempt_expiry_chk)', async () => {
    const startedAt = new Date('2026-12-03T10:00:00.000Z');
    await expect(
      insertAttempt('expiry', {
        startedAt,
        expiresAt: startedAt,
        windowClosesAt: new Date('2026-12-03T10:30:00.000Z'),
      }),
    ).rejects.toThrow(/attempt_expiry_chk|violates check constraint/i);
  });

  it('rejects negative extraSeconds (attempt_extra_seconds_chk)', async () => {
    await expect(insertAttempt('extra', { extraSeconds: -1 })).rejects.toThrow(
      /attempt_extra_seconds_chk|violates check constraint/i,
    );
  });

  it('rejects non-positive durationSeconds (attempt_duration_seconds_chk)', async () => {
    await expect(insertAttempt('duration', { durationSeconds: 0 })).rejects.toThrow(
      /attempt_duration_seconds_chk|violates check constraint/i,
    );
  });

  it('rejects attempt expiresAt after windowClosesAt (attempt_window_close_chk)', async () => {
    await expect(
      insertAttempt('window_close', {
        expiresAt: new Date('2026-12-03T10:31:00.000Z'),
        windowClosesAt: new Date('2026-12-03T10:30:00.000Z'),
      }),
    ).rejects.toThrow(/attempt_window_close_chk|violates check constraint/i);
  });

  it('rejects invalid attempt state combinations (attempt_state_chk)', async () => {
    await expect(
      insertAttempt('state_inprog', {
        status: 'IN_PROGRESS',
        submittedAt: new Date('2026-12-03T10:10:00.000Z'),
      }),
    ).rejects.toThrow(/attempt_state_chk|violates check constraint/i);

    await expect(
      insertAttempt('state_submitted_null', {
        status: 'SUBMITTED',
        submittedAt: null,
      }),
    ).rejects.toThrow(/attempt_state_chk|violates check constraint/i);

    await expect(
      insertAttempt('state_submitted_late', {
        status: 'SUBMITTED',
        expiresAt: new Date('2026-12-03T10:20:00.000Z'),
        submittedAt: new Date('2026-12-03T10:21:00.000Z'),
      }),
    ).rejects.toThrow(/attempt_state_chk|violates check constraint/i);
  });

  it('rejects second active attempt for same exam and student (attempt_one_active)', async () => {
    const base = await seedBase('one_active');
    const now = base.now;
    const closesAt = base.closesAt;
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Attempt" (
        id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt",
        score, "maxScore", "allowReview", "createdAt", "updatedAt", "durationSeconds", "extraSeconds", "windowClosesAt"
      ) VALUES ($1,$2,$3,1,'IN_PROGRESS','seed',$4,$5,NULL,NULL,10,false,$4,$4,1800,0,$6)`,
      `attempt_${suffix}_one_active_1`,
      base.examId,
      base.studentId,
      now,
      new Date('2026-12-03T10:20:00.000Z'),
      closesAt,
    );

    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "Attempt" (
          id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt",
          score, "maxScore", "allowReview", "createdAt", "updatedAt", "durationSeconds", "extraSeconds", "windowClosesAt"
        ) VALUES ($1,$2,$3,2,'IN_PROGRESS','seed',$4,$5,NULL,NULL,10,false,$4,$4,1800,0,$6)`,
        `attempt_${suffix}_one_active_2`,
        base.examId,
        base.studentId,
        now,
        new Date('2026-12-03T10:20:00.000Z'),
        closesAt,
      ),
    ).rejects.toThrow(/attempt_one_active|unique|duplicate key/i);
  });
});
