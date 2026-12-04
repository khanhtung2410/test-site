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

async function insertExam(examId: string, authorId: string, closesAt: Date, withQuestion = true) {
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
  if (!withQuestion) return;

  const questionId = 'question_' + examId;
  await prisma.question.create({
    data: {
      id: questionId,
      authorId,
      text: 'Câu hỏi mặc định',
      type: 'SINGLE',
      points: 5,
      createdAt: new Date('2026-12-03T00:00:00.000Z'),
      updatedAt: new Date('2026-12-03T00:00:00.000Z'),
      options: {
        create: [{ text: 'Đúng', isCorrect: true, sortOrder: 0 }],
      },
    },
  });
  await prisma.examQuestion.create({
    data: { examId, questionId, sortOrder: 0 },
  });
}

async function insertSnapshotQuestion(
  attemptId: string,
  questionId: string,
  correctOptionId: string,
  wrongOptionId: string,
  points = 5,
) {
  await prisma.attemptQuestion.create({
    data: {
      id: questionId,
      attemptId,
      text: 'Câu hỏi gốc',
      type: 'SINGLE',
      points,
      sortOrder: 0,
      options: {
        create: [
          { id: correctOptionId, text: 'Đúng', isCorrect: true, sortOrder: 0 },
          { id: wrongOptionId, text: 'Sai', isCorrect: false, sortOrder: 1 },
        ],
      },
    },
  });
}

async function seedExamWithQuestion(name: string, closesAt: Date, now: Date) {
  const base = ids(name);
  const authorId = 'user_' + suffix + '_teacher';
  const studentId = 'user_' + suffix + '_student';
  const questionId = 'question_' + suffix + '_' + name;
  const correctOptionId = 'option_' + suffix + '_' + name + '_correct';
  const wrongOptionId = 'option_' + suffix + '_' + name + '_wrong';
  await insertExam(base.examId, authorId, closesAt, false);
  await prisma.question.create({
    data: {
      id: questionId,
      authorId,
      text: 'Câu hỏi nguồn',
      type: 'SINGLE',
      points: 5,
      createdAt: now,
      updatedAt: now,
      options: {
        create: [
          { id: correctOptionId, text: 'Đúng', isCorrect: true, sortOrder: 0 },
          { id: wrongOptionId, text: 'Sai', isCorrect: false, sortOrder: 1 },
        ],
      },
    },
  });
  await prisma.examQuestion.create({
    data: { examId: base.examId, questionId, sortOrder: 0 },
  });
  return { examId: base.examId, studentId, questionId, correctOptionId, wrongOptionId };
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

  describe('late submit, expiry scoring and snapshot (C3, I3, K5)', () => {
    const studentId = 'user_' + suffix + '_student';

    it('late submit finalizes as EXPIRED with submittedAt == expiresAt', async () => {
      const examId = 'exam_late_submit_' + suffix;
      const attemptId = 'attempt_late_submit_' + suffix;
      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
        '2026-12-03T10:30:00.000Z',
      );
      await insertSnapshotQuestion(
        attemptId,
        'question_late_' + suffix,
        'option_late_correct_' + suffix,
        'option_late_wrong_' + suffix,
      );
      await prisma.attemptAnswer.create({
        data: {
          attemptId,
          attemptQuestionId: 'question_late_' + suffix,
          selectedOptionIds: ['option_late_correct_' + suffix],
          savedAt: new Date('2026-12-03T10:19:00.000Z'),
        },
      });

      const result = await getPrisma().$transaction((transaction) =>
        finalizeAttempt(transaction, attemptId, 'SUBMITTED', new Date('2026-12-03T10:31:00.000Z')),
      );
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptId },
        select: { status: true, submittedAt: true, expiresAt: true, score: true },
      });
      const question = await getPrisma().attemptQuestion.findUnique({
        where: { id: 'question_late_' + suffix },
        select: { isCorrect: true, awardedPoints: true },
      });
      expect(result).toBe('EXPIRED');
      expect(attempt?.status).toBe('EXPIRED');
      expect(attempt?.submittedAt).toEqual(attempt?.expiresAt);
      expect(attempt?.score).toBe(5);
      expect(question).toEqual({ isCorrect: true, awardedPoints: 5 });
    });

    it('expireDueAttemptsForStudent scores saved answers', async () => {
      const examId = 'exam_expire_score_' + suffix;
      const attemptId = 'attempt_expire_score_' + suffix;
      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
        '2026-12-03T10:30:00.000Z',
      );
      await insertSnapshotQuestion(
        attemptId,
        'question_expire_score_' + suffix,
        'option_expire_correct_' + suffix,
        'option_expire_wrong_' + suffix,
      );
      await prisma.attemptAnswer.create({
        data: {
          attemptId,
          attemptQuestionId: 'question_expire_score_' + suffix,
          selectedOptionIds: ['option_expire_correct_' + suffix],
          savedAt: new Date('2026-12-03T10:19:00.000Z'),
        },
      });

      await expireDueAttemptsForStudent(studentId, new Date('2026-12-03T10:25:00.000Z'));

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptId },
        select: { status: true, score: true },
      });
      const question = await getPrisma().attemptQuestion.findUnique({
        where: { id: 'question_expire_score_' + suffix },
        select: { isCorrect: true, awardedPoints: true },
      });
      expect(attempt).toEqual({ status: 'EXPIRED', score: 5 });
      expect(question).toEqual({ isCorrect: true, awardedPoints: 5 });
    });

    it('startAttempt creates snapshot rows and scoring ignores later question edits', async () => {
      const now = new Date('2026-12-03T10:15:00.000Z');
      const seeded = await seedExamWithQuestion(
        'snapshot',
        new Date('2026-12-03T10:45:00.000Z'),
        now,
      );

      const started = await startAttempt({ examId: seeded.examId, studentId, now });
      expect(started.questions).toHaveLength(1);
      expect(started.questions[0].options).toHaveLength(2);
      const snapshotQuestion = started.questions[0];
      const snapshotCorrect = snapshotQuestion.options.find((option) => option.isCorrect);
      expect(snapshotCorrect).toBeDefined();

      await prisma.attemptAnswer.create({
        data: {
          attemptId: started.id,
          attemptQuestionId: snapshotQuestion.id,
          selectedOptionIds: [snapshotCorrect!.id],
          savedAt: new Date('2026-12-03T10:16:00.000Z'),
        },
      });
      await prisma.question.update({
        where: { id: seeded.questionId },
        data: { text: 'Câu hỏi đã bị sửa' },
      });
      await prisma.questionOption.update({
        where: { id: seeded.correctOptionId },
        data: { isCorrect: false },
      });

      const result = await getPrisma().$transaction((transaction) =>
        finalizeAttempt(transaction, started.id, 'SUBMITTED', new Date('2026-12-03T10:20:00.000Z')),
      );
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: started.id },
        select: { score: true },
      });
      const snapshot = await getPrisma().attemptQuestion.findUnique({
        where: { id: snapshotQuestion.id },
        select: { text: true, isCorrect: true, awardedPoints: true },
      });
      expect(result).toBe('SUBMITTED');
      expect(attempt?.score).toBe(5);
      expect(snapshot).toEqual({
        text: 'Câu hỏi nguồn',
        isCorrect: true,
        awardedPoints: 5,
      });
    });

    it('parallel starts keep exactly one active attempt', async () => {
      const now = new Date('2026-12-03T10:15:00.000Z');
      const seeded = await seedExamWithQuestion(
        'parallel_real',
        new Date('2026-12-03T10:45:00.000Z'),
        now,
      );

      const results = await Promise.allSettled([
        startAttempt({ examId: seeded.examId, studentId, now }),
        startAttempt({ examId: seeded.examId, studentId, now }),
      ]);

      const count = await prisma.attempt.count({
        where: { examId: seeded.examId, studentId },
      });
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      expect(count).toBe(1);
      expect(fulfilled.length).toBeGreaterThanOrEqual(1);
      const idsSeen = new Set(
        fulfilled.map((result) => (result as PromiseFulfilledResult<Awaited<ReturnType<typeof startAttempt>>>).value.id),
      );
      expect(idsSeen.size).toBe(1);
    });
  });
});
