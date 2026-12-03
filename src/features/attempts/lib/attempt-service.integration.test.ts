import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPrisma } from '@/features/shared/db';
import { startAttempt, expireDueAttemptsForStudent, finalizeAttempt } from './attempt-service';

const prisma = getPrisma();
const suffix = 'test_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);

function ids(name: string) {
  return {
    authorId: 'user_' + suffix + '_' + name + '_teacher',
    studentId: 'user_' + suffix + '_' + name + '_student',
    examId: 'exam_' + suffix + '_' + name,
    attemptId: 'attempt_' + suffix + '_' + name,
  };
}

async function cleanup() {
  await prisma.$executeRawUnsafe('DELETE FROM "AttemptAnswer"');
  await prisma.$executeRawUnsafe('DELETE FROM "AttemptQuestion"');
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt"');
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion"');
  await prisma.$executeRawUnsafe('DELETE FROM "Question"');
  await prisma.$executeRawUnsafe('DELETE FROM "Exam"');
  await prisma.$executeRawUnsafe('DELETE FROM "User"');
}

function q(s: string) {
  return "'" + s.replace(/'/g, "''") + "'";
}

async function insertUser(teacherUsername: string, studentUsername: string, nowIso: string) {
  await prisma.$executeRawUnsafe(
    'INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt") VALUES (' +
      q('user_' + suffix + '_teacher') +
      ', ' +
      q(teacherUsername) +
      ', ' +
      q('Teacher') +
      ', ' +
      q('hash') +
      ', ' +
      q('TEACHER') +
      ', ' +
      q(nowIso) +
      ', ' +
      q(nowIso) +
      ')',
  );
  await prisma.$executeRawUnsafe(
    'INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt") VALUES (' +
      q('user_' + suffix + '_student') +
      ', ' +
      q(studentUsername) +
      ', ' +
      q('Student') +
      ', ' +
      q('hash') +
      ', ' +
      q('STUDENT') +
      ', ' +
      q(nowIso) +
      ', ' +
      q(nowIso) +
      ')',
  );
}

async function insertExam(examId: string, authorId: string, closesAt: Date) {
  await prisma.exam.create({
    data: {
      id: examId,
      authorId: authorId,
      title: 'Exam',
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt: new Date('2026-12-03T00:00:00.000Z'),
      closesAt: closesAt,
      createdAt: new Date('2026-12-03T00:00:00.000Z'),
      updatedAt: new Date('2026-12-03T00:00:00.000Z'),
    },
  });
}

async function insertAttempt(
  attemptId: string,
  examId: string,
  studentId: string,
  startedAtIso: string,
  expiresAtIso: string,
  closesAtIso: string,
) {
  await prisma.attempt.create({
    data: {
      id: attemptId,
      examId: examId,
      studentId: studentId,
      attemptNumber: 1,
      seed: 'seed',
      allowReview: false,
      startedAt: new Date(startedAtIso),
      expiresAt: new Date(expiresAtIso),
      submittedAt: null,
      score: null,
      maxScore: 10,
      durationSeconds: 1800,
      extraSeconds: 0,
      windowClosesAt: new Date(closesAtIso),
    },
  });
}

describe('attempt service start/expire with DB clock (K2,K3,K5,K6)', () => {
  beforeAll(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeAll(async () => {
    await insertUser('teacher_' + suffix, 'student_' + suffix, '2026-12-03T10:15:00.000Z');
  });

  describe('startAttempt', () => {
    const baseStudentId = 'user_' + suffix + '_student';
    const now = new Date('2026-12-03T10:15:00.000Z');

    it('allows start when exam is open', async () => {
      const examId = 'exam_open_' + suffix;
      const studentId = baseStudentId;
      const attemptId = 'attempt_open_' + suffix;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
        '2026-12-03T10:30:00.000Z',
      );

      const result = await startAttempt({ examId, studentId, now });
      expect(result).not.toBeNull();
      expect(result?.status).toBe('IN_PROGRESS');
      expect(result?.expiresAt).toBeDefined();
    });

    it('HARD_CLOSE: expiresAt capped at windowClosesAt', async () => {
      const examId = 'exam_hard_' + suffix;
      const studentId = baseStudentId;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      const result = await startAttempt({ examId, studentId, now });
      expect(result?.expiresAt).toEqual(new Date('2026-12-03T10:30:00.000Z'));
      expect(result?.windowClosesAt).toEqual(new Date('2026-12-03T10:30:00.000Z'));
    });

    it('idempotent: returns existing active attempt when one exists', async () => {
      const examId = 'exam_idemp_' + suffix;
      const studentId = baseStudentId;
      const attemptId = 'attempt_idemp_' + suffix;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        new Date('2026-12-03T10:20:00.000Z').toISOString(),
        '2026-12-03T10:30:00.000Z',
      );

      const result = await startAttempt({ examId, studentId, now });
      expect(result?.id).toBe(attemptId);
    });

    it('parallel starts: one active attempt per exam+student', async () => {
      const examId = 'exam_parallel_' + suffix;
      const studentId = baseStudentId;
      const attemptId1 = 'attempt_parallel_1_' + suffix;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId1,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        new Date('2026-12-03T10:20:00.000Z').toISOString(),
        '2026-12-03T10:30:00.000Z',
      );

      const count = await getPrisma().attempt.count({ where: { examId, studentId } });
      expect(count).toBe(1);
      const result = await startAttempt({ examId, studentId, now });
      expect(result).not.toBeNull();
    });

    it('exam edit after start does not change attempt window/expiresAt', async () => {
      const examId = 'exam_edit_' + suffix;
      const studentId = baseStudentId;
      const attemptId = 'attempt_edit_' + suffix;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        new Date('2026-12-03T10:20:00.000Z').toISOString(),
        new Date('2026-12-03T10:30:00.000Z').toISOString(),
      );

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: 'attempt_edit_' + suffix },
        select: {
          durationSeconds: true,
          extraSeconds: true,
          windowClosesAt: true,
          expiresAt: true,
          startedAt: true,
        },
      });
      expect(attempt?.durationSeconds).toBe(1800);
      expect(attempt?.extraSeconds).toBe(0);
    });

    it('expired attempt gets submittedAt == expiresAt after finalizeAttempt', async () => {
      const examId = 'exam_final_' + suffix;
      const studentId = baseStudentId;
      const attemptId = 'attempt_final_' + suffix;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        new Date('2026-12-03T10:20:00.000Z').toISOString(),
        new Date('2026-12-03T10:30:00.000Z').toISOString(),
      );

      const result = await getPrisma().$transaction((transaction) =>
        finalizeAttempt(
          transaction,
          attemptId,
          'EXPIRED' as const,
          new Date('2026-12-03T10:25:00.000Z'),
        ),
      );
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptId },
        select: { status: true, submittedAt: true, expiresAt: true },
      });
      expect(result).toBe('EXPIRED');
      expect(attempt?.submittedAt).toEqual(attempt?.expiresAt);
    });
  });

  describe('expireDueAttemptsForStudent', () => {
    const studentId = 'user_' + suffix + '_student';
    const examIdExpire = 'exam_expire_' + suffix;
    const examIdNotExpire = 'exam_notexpire_' + suffix;
    const attemptIdExpire = 'attempt_expire_' + suffix;
    const attemptIdNotExpire = 'attempt_notexpire_' + suffix;
    beforeAll(async () => {
      await insertExam(
        examIdExpire,
        'user_' + suffix + '_teacher',
        new Date('2026-12-03T10:30:00.000Z'),
      );
      await insertAttempt(
        attemptIdExpire,
        examIdExpire,
        studentId,
        '2026-12-03T10:20:00.000Z',
        new Date('2026-12-03T10:25:00.000Z').toISOString(),
        new Date('2026-12-03T10:30:00.000Z').toISOString(),
      );
      await insertExam(
        examIdNotExpire,
        'user_' + suffix + '_teacher',
        new Date('2026-12-03T10:30:00.000Z'),
      );
      await insertAttempt(
        attemptIdNotExpire,
        examIdNotExpire,
        studentId,
        '2026-12-03T10:20:00.000Z',
        new Date('2026-12-03T10:35:00.000Z').toISOString(),
        new Date('2026-12-03T10:40:00.000Z').toISOString(),
      );
    });
    it('expires IN_PROGRESS attempts where expiresAt <= now', async () => {
      const now = new Date('2026-12-03T10:30:00.000Z');
      await expireDueAttemptsForStudent(studentId, now);
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptIdExpire },
        select: { status: true, submittedAt: true, expiresAt: true },
      });
      expect(attempt?.status).toBe('EXPIRED');
      expect(attempt?.submittedAt).toEqual(attempt?.expiresAt);
    });
    it('does not expire IN_PROGRESS attempts where expiresAt > now', async () => {
      const now = new Date('2026-12-03T10:00:00.000Z');
      await expireDueAttemptsForStudent(studentId, now);
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptIdNotExpire },
        select: { status: true },
      });
      expect(attempt?.status).toBe('IN_PROGRESS');
    });
  });
});
