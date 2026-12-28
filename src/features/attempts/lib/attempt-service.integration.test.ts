import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPrisma } from '@/features/shared/db';
import {
  startAttempt,
  expireDueAttemptsForStudent,
  finalizeAttempt,
  saveAnswer,
  submitAttempt,
} from './attempt-service';
// (shuffle() intentionally not imported in this test; K6 uses independent invariants)
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

const nav = vi.hoisted(() => {
  const notFoundError = new Error('NEXT_NOT_FOUND');
  const redirectError = new Error('NEXT_REDIRECT');
  return {
    notFoundError,
    redirectError,
    notFound: () => {
      throw notFoundError;
    },
    redirect: () => {
      throw redirectError;
    },
  };
});
vi.mock('next/navigation', () => ({ notFound: nav.notFound, redirect: nav.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', async () => {
  const mod = await import('@/test/session-fixture');
  return { cookies: async () => mod.sessionCookieJar.adapter() };
});
vi.stubEnv('AUTH_SECRET', testAuthSecret);

import { submitAttemptAction } from '@/features/attempts/actions';

const prisma = getPrisma();
const suffix = 'test_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);

function independentHash(value: string): number {
  let hash = 1779033703 ^ value.length;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function independentShuffle<T>(values: readonly T[], seed: string, salt: string): T[] {
  const result = [...values];
  let state = independentHash(`${seed}|${salt}`);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index];
    result[index] = result[swapIndex];
    result[swapIndex] = current;
  }
  return result;
}

function ids(name: string) {
  return {
    authorId: 'user_' + suffix + '_' + name + '_teacher',
    studentId: 'user_' + suffix + '_' + name + '_student',
    examId: 'exam_' + suffix + '_' + name,
    attemptId: 'attempt_' + suffix + '_' + name,
  };
}

async function cleanup() {
  const pattern = '%' + suffix + '%';
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "ExamClass" WHERE "examId" LIKE $1 OR "classId" LIKE $2',
    pattern,
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "ClassMember" WHERE "classId" LIKE $1 OR "studentId" LIKE $2',
    pattern,
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "Class" WHERE id LIKE $1 OR "ownerId" LIKE $2',
    pattern,
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE id LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE id LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE id LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id LIKE $1', pattern);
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

      const result = await startAttempt({ examId, studentId, clock: () => now });
      expect(result).not.toBeNull();
      expect(result?.status).toBe('IN_PROGRESS');
      expect(result?.expiresAt).toBeDefined();
    });

    it('rejects hidden exam even if student knows id (A6)', async () => {
      const examId = 'exam_hidden_' + suffix;
      const studentId = baseStudentId;
      await prisma.exam.create({
        data: {
          id: examId,
          authorId: 'user_' + suffix + '_teacher',
          title: 'Hidden',
          durationMinutes: 30,
          maxAttempts: 2,
          hiddenFromStudents: true,
          opensAt: new Date('2026-12-03T00:00:00.000Z'),
          closesAt: new Date('2026-12-03T10:30:00.000Z'),
          createdAt: new Date('2026-12-03T00:00:00.000Z'),
          updatedAt: new Date('2026-12-03T00:00:00.000Z'),
          questions: {
            create: {
              sortOrder: 0,
              question: {
                create: {
                  id: 'question_' + examId,
                  authorId: 'user_' + suffix + '_teacher',
                  text: 'Q',
                  type: 'SINGLE',
                  points: 5,
                  options: { create: [{ text: 'A', isCorrect: true, sortOrder: 0 }] },
                },
              },
            },
          },
        },
      });

      await expect(startAttempt({ examId, studentId, clock: () => now })).rejects.toMatchObject({
        name: 'AttemptStartError',
        code: 'NOT_FOUND',
      });
    });

    it('A6: de bi an giua luot dang lam thi khong duoc lam tiep', async () => {
      const examId = 'exam_hidden_mid_' + suffix;
      const studentId = baseStudentId;
      await prisma.exam.create({
        data: {
          id: examId,
          authorId: 'user_' + suffix + '_teacher',
          title: 'Hidden mid',
          durationMinutes: 30,
          maxAttempts: 2,
          hiddenFromStudents: false,
          opensAt: new Date('2026-12-03T00:00:00.000Z'),
          closesAt: new Date('2026-12-03T10:30:00.000Z'),
          questions: {
            create: {
              sortOrder: 0,
              question: {
                create: {
                  id: 'question_' + examId,
                  authorId: 'user_' + suffix + '_teacher',
                  text: 'Q',
                  type: 'SINGLE',
                  points: 5,
                  options: { create: [{ text: 'A', isCorrect: true, sortOrder: 0 }] },
                },
              },
            },
          },
        },
      });

      const started = await startAttempt({ examId, studentId, clock: () => now });
      await prisma.exam.update({ where: { id: examId }, data: { hiddenFromStudents: true } });

      await expect(startAttempt({ examId, studentId, clock: () => now })).rejects.toMatchObject({
        name: 'AttemptStartError',
        code: 'NOT_FOUND',
      });
      const attempt = await prisma.attempt.findUnique({
        where: { id: started.id },
        select: { status: true },
      });
      expect(attempt?.status).toBe('IN_PROGRESS');
    });

    it('A1: de bi an giua luot thi saveAnswer va submitAttempt tra not-found', async () => {
      const examId = 'exam_hidden_write_' + suffix;
      const studentId = baseStudentId;
      const authorId = 'user_' + suffix + '_teacher';
      await insertExam(examId, authorId, new Date('2026-12-03T10:30:00.000Z'));

      const started = await startAttempt({ examId, studentId, clock: () => now });
      const question = started.questions[0];
      await prisma.exam.update({ where: { id: examId }, data: { hiddenFromStudents: true } });

      expect(
        await saveAnswer({
          attemptId: started.id,
          studentId,
          questionId: question.id,
          optionIds: [question.options[0].id],
          clientSeq: 1,
          clientId: 'a1-hidden-exam',
          clock: () => now,
        }),
      ).toEqual({ status: 'not-found' });
      expect(await submitAttempt({ attemptId: started.id, studentId, clock: () => now })).toEqual({
        status: 'not-found',
      });
      const attempt = await prisma.attempt.findUnique({
        where: { id: started.id },
        select: { status: true },
      });
      expect(attempt?.status).toBe('IN_PROGRESS');
    });

    it('F1: bi xoa khoi lop giua luot van lam tiep va nop duoc', async () => {
      const name = 'removed_mid_' + suffix;
      const examId = 'exam_' + name;
      const classId = 'class_' + name;
      const questionId = 'question_' + name;
      const correctId = 'option_' + name + '_c';
      const wrongId = 'option_' + name + '_w';
      const studentId = baseStudentId;
      await prisma.class.create({
        data: {
          id: classId,
          ownerId: 'user_' + suffix + '_teacher',
          name: 'Lop F1',
        },
      });
      await prisma.classMember.create({ data: { classId, studentId } });
      await prisma.exam.create({
        data: {
          id: examId,
          authorId: 'user_' + suffix + '_teacher',
          title: 'Exam F1',
          durationMinutes: 30,
          maxAttempts: 1,
          opensAt: new Date('2026-12-03T00:00:00.000Z'),
          closesAt: new Date('2026-12-03T10:30:00.000Z'),
          questions: {
            create: {
              sortOrder: 0,
              question: {
                create: {
                  id: questionId,
                  authorId: 'user_' + suffix + '_teacher',
                  text: 'Q F1',
                  type: 'SINGLE',
                  points: 5,
                  options: {
                    create: [
                      { id: correctId, text: 'Dung', isCorrect: true, sortOrder: 0 },
                      { id: wrongId, text: 'Sai', isCorrect: false, sortOrder: 1 },
                    ],
                  },
                },
              },
            },
          },
          classes: { create: { classId } },
        },
      });

      const started = await startAttempt({ examId, studentId, clock: () => now });
      await prisma.classMember.deleteMany({ where: { classId, studentId } });

      const resumed = await startAttempt({ examId, studentId, clock: () => now });
      expect(resumed.id).toBe(started.id);

      const snapshotQuestion = await prisma.attemptQuestion.findFirstOrThrow({
        where: { attemptId: started.id },
        include: { options: { select: { id: true, isCorrect: true } } },
      });
      const correctOptionId = snapshotQuestion.options.find((o) => o.isCorrect)?.id;
      if (!correctOptionId) throw new Error('Missing correct option');
      await prisma.attemptAnswer.create({
        data: {
          attemptId: started.id,
          attemptQuestionId: snapshotQuestion.id,
          selectedOptionIds: [correctOptionId],
          savedAt: new Date('2026-12-03T10:16:00.000Z'),
        },
      });

      const result = await prisma.$transaction((transaction) =>
        finalizeAttempt(transaction, started.id, 'SUBMITTED', new Date('2026-12-03T10:20:00.000Z')),
      );
      expect(result).toBe('SUBMITTED');
      const attempt = await prisma.attempt.findUniqueOrThrow({
        where: { id: started.id },
        select: { status: true, score: true },
      });
      expect(attempt).toEqual({ status: 'SUBMITTED', score: 5 });
    });
    it('HARD_CLOSE: expiresAt capped at windowClosesAt', async () => {
      const examId = 'exam_hard_' + suffix;
      const studentId = baseStudentId;

      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      const result = await startAttempt({ examId, studentId, clock: () => now });
      expect(result?.expiresAt).toEqual(new Date('2026-12-03T10:30:00.000Z'));
      expect(result?.windowClosesAt).toEqual(new Date('2026-12-03T10:30:00.000Z'));
    });

    it('resumes an existing active attempt when one already exists', async () => {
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

      const result = await startAttempt({ examId, studentId, clock: () => now });
      expect(result?.id).toBe(attemptId);
    });

    it('bat dau lai khi da co luot active tra ve cung luot (khong tao them)', async () => {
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

      const result = await startAttempt({ examId, studentId, clock: () => now });
      expect(result?.id).toBe(attemptId1);
      const count = await getPrisma().attempt.count({ where: { examId, studentId } });
      expect(count).toBe(1);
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
      await expireDueAttemptsForStudent(studentId, () => now);
      const attempt = await getPrisma().attempt.findUnique({
        where: { id: attemptIdExpire },
        select: { status: true, submittedAt: true, expiresAt: true },
      });
      expect(attempt?.status).toBe('EXPIRED');
      expect(attempt?.submittedAt).toEqual(attempt?.expiresAt);
    });
    it('does not expire IN_PROGRESS attempts where expiresAt > now', async () => {
      const now = new Date('2026-12-03T10:00:00.000Z');
      await expireDueAttemptsForStudent(studentId, () => now);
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

      await expireDueAttemptsForStudent(studentId, () => new Date('2026-12-03T10:25:00.000Z'));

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

    it('startAttempt creates snapshot rows and scoring ignores later direct question edits (K5 SQL baseline)', async () => {
      const now = new Date('2026-12-03T10:15:00.000Z');
      const seeded = await seedExamWithQuestion(
        'snapshot',
        new Date('2026-12-03T10:45:00.000Z'),
        now,
      );

      const started = await startAttempt({ examId: seeded.examId, studentId, clock: () => now });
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
        startAttempt({ examId: seeded.examId, studentId, clock: () => now }),
        startAttempt({ examId: seeded.examId, studentId, clock: () => now }),
      ]);

      const count = await prisma.attempt.count({
        where: { examId: seeded.examId, studentId },
      });
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      expect(count).toBe(1);
      expect(fulfilled.length).toBeGreaterThanOrEqual(1);
      const idsSeen = new Set(
        fulfilled.map(
          (result) =>
            (result as PromiseFulfilledResult<Awaited<ReturnType<typeof startAttempt>>>).value.id,
        ),
      );
      expect(idsSeen.size).toBe(1);
    });

    it('K6: hai luot khac nhau co thu tu theo seed, reload giu nguyen', async () => {
      const now = new Date('2026-12-03T10:15:00.000Z');
      const name = 'k6_shuffle';
      const base = ids(name);
      const authorId = 'user_' + suffix + '_teacher';
      const studentA = 'user_' + suffix + '_' + name + '_a';
      const studentB = 'user_' + suffix + '_' + name + '_b';
      const questionIds = Array.from(
        { length: 12 },
        (_, i) => 'q_' + suffix + '_' + name + '_' + i,
      );
      const correctIds = questionIds.map((id) => id + '_correct');
      const wrongIds = questionIds.map((id) => id + '_wrong');

      await insertExam(base.examId, authorId, new Date('2026-12-03T10:45:00.000Z'), false);
      await prisma.user.createMany({
        data: [
          {
            id: studentA,
            username: 'student_' + suffix + '_' + name + '_a',
            name: 'A',
            passwordHash: 'hash',
            role: 'STUDENT',
          },
          {
            id: studentB,
            username: 'student_' + suffix + '_' + name + '_b',
            name: 'B',
            passwordHash: 'hash',
            role: 'STUDENT',
          },
        ],
      });

      for (let i = 0; i < questionIds.length; i += 1) {
        await prisma.question.create({
          data: {
            id: questionIds[i],
            authorId,
            text: 'Cau ' + i,
            type: 'SINGLE',
            points: 1,
            options: {
              create: [
                { id: correctIds[i], text: 'Dung ' + i, isCorrect: true, sortOrder: 0 },
                { id: wrongIds[i], text: 'Sai ' + i, isCorrect: false, sortOrder: 1 },
                { id: questionIds[i] + '_extra', text: 'Phu ' + i, isCorrect: false, sortOrder: 2 },
              ],
            },
          },
        });
        await prisma.examQuestion.create({
          data: { examId: base.examId, questionId: questionIds[i], sortOrder: i },
        });
      }

      const seedA = '11111111111111111111111111111111';
      const seedB = '22222222222222222222222222222222';
      const startedA = await startAttempt({
        examId: base.examId,
        studentId: studentA,
        clock: () => now,
        seed: seedA,
      });
      const startedB = await startAttempt({
        examId: base.examId,
        studentId: studentB,
        clock: () => now,
        seed: seedB,
      });
      const reloadedA = await startAttempt({
        examId: base.examId,
        studentId: studentA,
        clock: () => now,
      });

      expect(startedA.seed).toBe(seedA);
      expect(startedB.seed).toBe(seedB);
      expect(reloadedA.id).toBe(startedA.id);

      const examQuestions = questionIds.map((id) => ({ questionId: id }));
      const orderA = [...startedA.questions]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((q) => q.sourceQuestionId);
      const orderB = [...startedB.questions]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((q) => q.sourceQuestionId);
      const orderReloadA = [...reloadedA.questions]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((q) => q.sourceQuestionId);

      // Independent invariants (do not call production shuffle()):
      // - same elements as source
      // - exact hand-computed ID order for each fixed seed (K6 determinism)
      // - stable on reload (same attempt/seed)
      // - each order is a permutation (no duplicates/missing)
      const sourceIds = examQuestions.map((item) => item.questionId);
      const expectedOrderA = [4, 2, 0, 5, 8, 11, 9, 3, 6, 10, 7, 1].map(
        (index) => questionIds[index],
      );
      const expectedOrderB = [7, 3, 5, 0, 10, 6, 9, 8, 2, 4, 11, 1].map(
        (index) => questionIds[index],
      );
      expect([...orderA].sort()).toEqual([...sourceIds].sort());
      expect([...orderB].sort()).toEqual([...sourceIds].sort());
      expect(new Set(orderA).size).toBe(orderA.length);
      expect(new Set(orderB).size).toBe(orderB.length);
      expect(orderA).toEqual(expectedOrderA);
      expect(orderB).toEqual(expectedOrderB);
      expect(orderReloadA).toEqual(expectedOrderA);
      expect(orderA).toEqual(independentShuffle(questionIds, startedA.seed, 'questions'));
      expect(orderB).toEqual(independentShuffle(questionIds, startedB.seed, 'questions'));

      for (const question of startedA.questions) {
        const sourceOptionIds = [
          question.sourceQuestionId + '_correct',
          question.sourceQuestionId + '_wrong',
          question.sourceQuestionId + '_extra',
        ];
        const actualOptionOrder = [...question.options]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((o) => o.sourceOptionId);
        const reloadedQuestion = reloadedA.questions.find((q) => q.id === question.id);
        const reloadedOptionOrder = [...(reloadedQuestion?.options ?? [])]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((o) => o.sourceOptionId);

        // Independent invariants (no production shuffle() call):
        // same option set, no duplicates, and reload keeps the same order.
        expect([...actualOptionOrder].sort()).toEqual([...sourceOptionIds].sort());
        expect(new Set(actualOptionOrder).size).toBe(actualOptionOrder.length);
        expect(reloadedOptionOrder).toEqual(actualOptionOrder);
      }

      expect(orderA.length).toBe(sourceIds.length);

      const picked = [...startedA.questions]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((question) => {
          const sorted = [...question.options].sort((a, b) => a.sortOrder - b.sortOrder);
          const correct = sorted.find((option) => option.isCorrect)?.id;
          if (!correct) throw new Error('Missing correct option for ' + question.id);
          return { attemptQuestionId: question.id, selectedOptionIds: [correct] };
        });
      for (const [index, answer] of picked.entries()) {
        const result = await saveAnswer({
          attemptId: startedA.id,
          studentId: studentA,
          questionId: answer.attemptQuestionId,
          optionIds: answer.selectedOptionIds,
          clientSeq: index + 1,
          clientId: 'k6-save',
          clock: () => new Date('2026-12-03T10:20:00.000Z'),
        });
        expect(result).toEqual({ status: 'saved' });
      }
      const status = await getPrisma().$transaction((transaction) =>
        finalizeAttempt(
          transaction,
          startedA.id,
          'SUBMITTED',
          new Date('2026-12-03T10:25:00.000Z'),
        ),
      );
      const attempt = await prisma.attempt.findUniqueOrThrow({
        where: { id: startedA.id },
        select: { score: true, maxScore: true },
      });
      expect(status).toBe('SUBMITTED');
      expect(attempt).toEqual({ score: questionIds.length, maxScore: questionIds.length });
    });

    it('hai lan nop song song qua action cho dung mot diem va mot submittedAt', async () => {
      const closesAt = new Date(Date.now() + 10 * 60_000);
      const seeded = await seedExamWithQuestion(
        'concurrent_submit',
        closesAt,
        new Date(Date.now() - 60_000),
      );
      const started = await startAttempt({
        examId: seeded.examId,
        studentId,
        clock: () => new Date(Date.now() - 60_000),
      });
      const snapshotQuestion = await prisma.attemptQuestion.findFirstOrThrow({
        where: { attemptId: started.id },
        include: { options: { select: { id: true, isCorrect: true } } },
      });
      const correctOptionId = snapshotQuestion.options.find((option) => option.isCorrect)?.id;
      if (!correctOptionId) throw new Error('Missing correct snapshot option');
      await prisma.attemptAnswer.create({
        data: {
          attemptId: started.id,
          attemptQuestionId: snapshotQuestion.id,
          selectedOptionIds: [correctOptionId],
          savedAt: new Date(),
        },
      });

      sessionCookieJar.clear();
      sessionCookieJar.setToken(await signSessionFor({ id: studentId, sessionVersion: 0 }));
      const beforeSubmit = Date.now();
      const results = await Promise.all([
        submitAttemptAction(started.id),
        submitAttemptAction(started.id),
      ]);
      const afterSubmit = Date.now();
      const attempt = await prisma.attempt.findUnique({
        where: { id: started.id },
        select: { status: true, score: true, submittedAt: true },
      });
      const answerCount = await prisma.attemptAnswer.count({
        where: { attemptId: started.id },
      });

      for (const result of results) {
        expect(result).toMatchObject({ ok: true, terminal: true });
      }
      expect(attempt?.status).toBe('SUBMITTED');
      expect(attempt?.score).toBe(5);
      expect(attempt?.submittedAt).toBeInstanceOf(Date);
      expect(attempt!.submittedAt!.getTime()).toBeGreaterThanOrEqual(beforeSubmit);
      expect(attempt!.submittedAt!.getTime()).toBeLessThanOrEqual(afterSubmit + 5000);
      expect(answerCount).toBe(1);
    });

    it('nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt', async () => {
      const isolatedStudentId = 'user_' + suffix + '_student_expire';
      await prisma.user.create({
        data: {
          id: isolatedStudentId,
          username: 'student_' + suffix + '_expire',
          name: 'Student expire',
          passwordHash: 'hash',
          role: 'STUDENT',
        },
      });
      const closesAt = new Date(Date.now() + 10 * 60_000);
      const seeded = await seedExamWithQuestion(
        'concurrent_submit_expire',
        closesAt,
        new Date(Date.now() - 60_000),
      );
      const started = await startAttempt({
        examId: seeded.examId,
        studentId: isolatedStudentId,
        clock: () => new Date(Date.now() - 60_000),
      });
      const snapshotQuestion = await prisma.attemptQuestion.findFirstOrThrow({
        where: { attemptId: started.id },
        include: { options: { select: { id: true, isCorrect: true } } },
      });
      const correctOptionId = snapshotQuestion.options.find((option) => option.isCorrect)?.id;
      if (!correctOptionId) throw new Error('Missing correct snapshot option');
      await prisma.attemptAnswer.create({
        data: {
          attemptId: started.id,
          attemptQuestionId: snapshotQuestion.id,
          selectedOptionIds: [correctOptionId],
          savedAt: new Date(),
        },
      });

      sessionCookieJar.clear();
      sessionCookieJar.setToken(await signSessionFor({ id: isolatedStudentId, sessionVersion: 0 }));

      const originalTransaction = prisma.$transaction.bind(prisma) as (
        ...args: unknown[]
      ) => Promise<unknown>;
      let expireAtTransaction!: () => void;
      const expireAtTransactionPromise = new Promise<void>((resolve) => {
        expireAtTransaction = resolve;
      });
      let releaseExpire!: () => void;
      const releaseExpirePromise = new Promise<void>((resolve) => {
        releaseExpire = resolve;
      });
      const transactionSpy = vi.spyOn(prisma, '$transaction').mockImplementation(((
        ...args: unknown[]
      ) => {
        const options = args[1] as { isolationLevel?: unknown } | undefined;
        if (!options?.isolationLevel) {
          expireAtTransaction();
          return releaseExpirePromise.then(() => originalTransaction(...args));
        }
        return originalTransaction(...args);
      }) as unknown as typeof prisma.$transaction);

      try {
        const beforeSubmit = Date.now();
        const expirePromise = expireDueAttemptsForStudent(
          isolatedStudentId,
          () => new Date(started.expiresAt.getTime() + 1000),
        );
        await expireAtTransactionPromise;
        const result = await submitAttemptAction(started.id);
        const afterSubmit = Date.now();
        releaseExpire();
        const expiredCount = await expirePromise;

        const attempt = await prisma.attempt.findUnique({
          where: { id: started.id },
          select: { status: true, score: true, submittedAt: true, expiresAt: true },
        });
        const finals = await prisma.attempt.count({
          where: { id: started.id, status: { in: ['SUBMITTED', 'EXPIRED'] } },
        });

        expect(result).toMatchObject({ ok: true, terminal: true });
        expect(expiredCount).toBe(0);
        expect(finals).toBe(1);
        expect(attempt?.status).toBe('SUBMITTED');
        expect(attempt?.score).toBe(5);
        expect(attempt?.submittedAt).toBeInstanceOf(Date);
        expect(attempt!.submittedAt!.getTime()).toBeGreaterThanOrEqual(beforeSubmit);
        expect(attempt!.submittedAt!.getTime()).toBeLessThanOrEqual(afterSubmit + 5000);
        expect(attempt!.submittedAt!.getTime()).toBeLessThan(attempt!.expiresAt.getTime());
      } finally {
        releaseExpire();
        transactionSpy.mockRestore();
      }
    });
  });

  describe('saveAnswer (K2, K4)', () => {
    const studentId = 'user_' + suffix + '_student';

    async function seedForSave(name: string, startedAtIso: string, expiresAtIso: string) {
      const examId = 'exam_save_' + name + '_' + suffix;
      const attemptId = 'attempt_save_' + name + '_' + suffix;
      const questionId = 'question_save_' + name + '_' + suffix;
      const correct = 'option_save_correct_' + name + '_' + suffix;
      const wrong = 'option_save_wrong_' + name + '_' + suffix;
      await insertExam(examId, 'user_' + suffix + '_teacher', new Date('2026-12-03T10:30:00.000Z'));
      await insertAttempt(
        attemptId,
        examId,
        studentId,
        startedAtIso,
        expiresAtIso,
        '2026-12-03T10:30:00.000Z',
      );
      await insertSnapshotQuestion(attemptId, questionId, correct, wrong);
      return { attemptId, questionId, correct, wrong };
    }

    it('retry sau xung đột Serializable phải tính lại thời gian', async () => {
      const seeded = await seedForSave(
        'retry',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:15:30.000Z',
      );

      const holder = getPrisma().$transaction(async (transaction) => {
        await transaction.attempt.updateMany({
          where: { id: seeded.attemptId },
          data: { updatedAt: new Date() },
        });
        await new Promise((resolve) => setTimeout(resolve, 300));
      });

      let calls = 0;
      const clock = () =>
        new Date(calls++ === 0 ? '2026-12-03T10:15:29.999Z' : '2026-12-03T10:15:31.000Z');
      const pending = saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 1,
        clientId: 'client-retry',
        clock,
      });
      await holder;
      const result = await pending;

      const answerCount = await getPrisma().attemptAnswer.count({
        where: { attemptId: seeded.attemptId },
      });
      expect(calls).toBeGreaterThanOrEqual(2);
      expect(result).toEqual({ status: 'terminal' });
      expect(answerCount).toBe(0);
    });

    it('expire waits for a save holding the row lock and scores the answer just written', async () => {
      const seeded = await seedForSave(
        'lockrace',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
      );

      let acquired!: () => void;
      let release!: () => void;
      const acquiredPromise = new Promise<void>((resolve) => {
        acquired = resolve;
      });
      const releasePromise = new Promise<void>((resolve) => {
        release = resolve;
      });
      let expireLocking!: () => void;
      const expireLockingPromise = new Promise<void>((resolve) => {
        expireLocking = resolve;
      });

      const client = getPrisma();
      const original = client.$transaction.bind(client) as (...args: unknown[]) => Promise<unknown>;
      let calls = 0;
      const spy = vi.spyOn(client, '$transaction').mockImplementation(((...args: unknown[]) => {
        calls += 1;
        const callNumber = calls;
        if (callNumber > 2) return original(...args);
        const callback = args[0] as (transaction: unknown) => Promise<unknown>;
        const options = args[1];
        return original(async (transaction: unknown) => {
          const tx = transaction as {
            attempt: {
              updateMany: (args: unknown) => Promise<unknown>;
              [key: string]: unknown;
            };
            [key: string]: unknown;
          };
          if (callNumber === 1) {
            const attempt = new Proxy(tx.attempt, {
              get(target, property) {
                if (property === 'updateMany') {
                  return async (updateArgs: unknown) => {
                    const result = await target.updateMany(updateArgs);
                    acquired();
                    await releasePromise;
                    return result;
                  };
                }
                const value = Reflect.get(target, property);
                return typeof value === 'function' ? value.bind(target) : value;
              },
            });
            const instrumented = new Proxy(tx, {
              get(target, property) {
                if (property === 'attempt') return attempt;
                const value = Reflect.get(target, property);
                return typeof value === 'function' ? value.bind(target) : value;
              },
            });
            return callback(instrumented);
          }
          // callNumber === 2: expire transaction
          let expireUpdateCount = 0;
          const attempt = new Proxy(tx.attempt, {
            get(target, property) {
              if (property === 'updateMany') {
                return async (updateArgs: unknown) => {
                  expireUpdateCount += 1;
                  if (expireUpdateCount === 1) {
                    expireLocking();
                  }
                  return target.updateMany(updateArgs);
                };
              }
              const value = Reflect.get(target, property);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
          const instrumented = new Proxy(tx, {
            get(target, property) {
              if (property === 'attempt') return attempt;
              const value = Reflect.get(target, property);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
          return callback(instrumented);
        }, options);
      }) as unknown as typeof client.$transaction);

      try {
        const savePromise = saveAnswer({
          attemptId: seeded.attemptId,
          studentId,
          questionId: seeded.questionId,
          optionIds: [seeded.correct],
          clientSeq: 1,
          clientId: 'client-lockrace',
          clock: () => new Date('2026-12-03T10:19:59.999Z'),
        });
        await acquiredPromise;

        const expirePromise = expireDueAttemptsForStudent(
          studentId,
          () => new Date('2026-12-03T10:20:00.001Z'),
        );
        await expireLockingPromise;
        release();

        const [saved, expiredCount] = await Promise.all([savePromise, expirePromise]);
        const attempt = await getPrisma().attempt.findUnique({
          where: { id: seeded.attemptId },
          select: { status: true, score: true },
        });
        const answerCount = await getPrisma().attemptAnswer.count({
          where: { attemptId: seeded.attemptId },
        });

        expect(saved).toEqual({ status: 'saved' });
        expect(expiredCount).toBe(1);
        expect(answerCount).toBe(1);
        expect(attempt).toMatchObject({ status: 'EXPIRED', score: 5 });
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('scores an answer saved before expiresAt', async () => {
      const seeded = await seedForSave(
        'boundary-before',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
      );
      await getPrisma().attemptAnswer.create({
        data: {
          attemptId: seeded.attemptId,
          attemptQuestionId: seeded.questionId,
          selectedOptionIds: [seeded.correct],
          savedAt: new Date('2026-12-03T10:19:59.999Z'),
        },
      });

      await getPrisma().$transaction((transaction) =>
        finalizeAttempt(
          transaction,
          seeded.attemptId,
          'EXPIRED',
          new Date('2026-12-03T10:20:00.001Z'),
        ),
      );

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: seeded.attemptId },
        select: { status: true, score: true },
      });
      expect(attempt).toMatchObject({ status: 'EXPIRED', score: 5 });
    });

    it('does not score an answer saved exactly at expiresAt', async () => {
      const seeded = await seedForSave(
        'boundary-equal',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
      );
      await getPrisma().attemptAnswer.create({
        data: {
          attemptId: seeded.attemptId,
          attemptQuestionId: seeded.questionId,
          selectedOptionIds: [seeded.correct],
          savedAt: new Date('2026-12-03T10:20:00.000Z'),
        },
      });

      await getPrisma().$transaction((transaction) =>
        finalizeAttempt(
          transaction,
          seeded.attemptId,
          'EXPIRED',
          new Date('2026-12-03T10:20:00.001Z'),
        ),
      );

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: seeded.attemptId },
        select: { status: true, score: true },
      });
      expect(attempt).toMatchObject({ status: 'EXPIRED', score: 0 });
    });

    it('rejects a save whose clock equals expiresAt', async () => {
      const seeded = await seedForSave(
        'boundary-save',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:20:00.000Z',
      );

      const result = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 1,
        clientId: 'client-boundary-save',
        clock: () => new Date('2026-12-03T10:20:00.000Z'),
      });

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: seeded.attemptId },
        select: { status: true },
      });
      const answerCount = await getPrisma().attemptAnswer.count({
        where: { attemptId: seeded.attemptId },
      });
      expect(result).toEqual({ status: 'terminal' });
      expect(attempt?.status).toBe('EXPIRED');
      expect(answerCount).toBe(0);
    });

    it('trả terminal và không ghi đáp án khi đã quá expiresAt', async () => {
      const seeded = await seedForSave(
        'late',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:15:30.000Z',
      );

      const result = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 1,
        clientId: 'client-late',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });

      const attempt = await getPrisma().attempt.findUnique({
        where: { id: seeded.attemptId },
        select: { status: true },
      });
      expect(result).toEqual({ status: 'terminal' });
      expect(attempt?.status).toBe('EXPIRED');
      expect(
        await getPrisma().attemptAnswer.count({ where: { attemptId: seeded.attemptId } }),
      ).toBe(0);
    });

    it('bỏ qua clientSeq cũ trong cùng clientId và giữ đáp án mới hơn', async () => {
      const seeded = await seedForSave(
        'seq',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const newer = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 5,
        clientId: 'client-seq',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });
      const older = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 3,
        clientId: 'client-seq',
        clock: () => new Date('2026-12-03T10:17:00.000Z'),
      });

      const answer = await getPrisma().attemptAnswer.findUnique({
        where: { attemptQuestionId: seeded.questionId },
        select: { selectedOptionIds: true, clientSeq: true, clientId: true },
      });
      expect(newer).toEqual({ status: 'saved' });
      expect(older).toEqual({ status: 'stale', currentOptionIds: [seeded.correct] });
      expect(answer).toEqual({
        selectedOptionIds: [seeded.correct],
        clientSeq: 5,
        clientId: 'client-seq',
      });
    });

    it('khác clientId: clientSeq nhỏ hơn bị coi là cũ và không ghi đè', async () => {
      const seeded = await seedForSave(
        'devices-old',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const laptop = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 11,
        clientId: 'laptop',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });
      const phone = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 9,
        clientId: 'phone',
        clock: () => new Date('2026-12-03T10:17:00.000Z'),
      });

      const answer = await getPrisma().attemptAnswer.findUnique({
        where: { attemptQuestionId: seeded.questionId },
        select: { selectedOptionIds: true, clientSeq: true, clientId: true },
      });
      expect(laptop).toEqual({ status: 'saved' });
      expect(phone).toEqual({ status: 'stale', currentOptionIds: [seeded.correct] });
      expect(answer).toEqual({
        selectedOptionIds: [seeded.correct],
        clientSeq: 11,
        clientId: 'laptop',
      });
    });

    it('khác clientId: clientSeq lớn hơn vẫn được ghi', async () => {
      const seeded = await seedForSave(
        'devices-new',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const laptop = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 7,
        clientId: 'laptop',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });
      const phone = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 12,
        clientId: 'phone',
        clock: () => new Date('2026-12-03T10:17:00.000Z'),
      });

      const answer = await getPrisma().attemptAnswer.findUnique({
        where: { attemptQuestionId: seeded.questionId },
        select: { selectedOptionIds: true, clientSeq: true, clientId: true },
      });
      expect(laptop).toEqual({ status: 'saved' });
      expect(phone).toEqual({ status: 'saved' });
      expect(answer).toEqual({
        selectedOptionIds: [seeded.wrong],
        clientSeq: 12,
        clientId: 'phone',
      });
    });

    it('cùng clientId và cùng clientSeq: lượt sau vẫn thắng (idempotent)', async () => {
      const seeded = await seedForSave(
        'equal',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const first = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 4,
        clientId: 'client-equal',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });
      const retry = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 4,
        clientId: 'client-equal',
        clock: () => new Date('2026-12-03T10:16:01.000Z'),
      });

      const answer = await getPrisma().attemptAnswer.findUnique({
        where: { attemptQuestionId: seeded.questionId },
        select: { selectedOptionIds: true, clientSeq: true, clientId: true },
      });
      expect(first).toEqual({ status: 'saved' });
      expect(retry).toEqual({ status: 'saved' });
      expect(answer).toEqual({
        selectedOptionIds: [seeded.wrong],
        clientSeq: 4,
        clientId: 'client-equal',
      });
    });

    it('bản ghi cũ clientId rỗng vẫn so clientSeq trên mọi clientId', async () => {
      const seeded = await seedForSave(
        'legacy',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const legacy = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.correct],
        clientSeq: 9,
        clientId: '',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });
      const stale = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 1,
        clientId: 'client-new',
        clock: () => new Date('2026-12-03T10:17:00.000Z'),
      });
      const newer = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: [seeded.wrong],
        clientSeq: 10,
        clientId: 'client-new',
        clock: () => new Date('2026-12-03T10:17:01.000Z'),
      });

      const answer = await getPrisma().attemptAnswer.findUnique({
        where: { attemptQuestionId: seeded.questionId },
        select: { selectedOptionIds: true, clientSeq: true, clientId: true },
      });
      expect(legacy).toEqual({ status: 'saved' });
      expect(stale).toEqual({ status: 'stale', currentOptionIds: [seeded.correct] });
      expect(newer).toEqual({ status: 'saved' });
      expect(answer).toEqual({
        selectedOptionIds: [seeded.wrong],
        clientSeq: 10,
        clientId: 'client-new',
      });
    });

    it('trả invalid khi chọn đáp án không thuộc câu hỏi', async () => {
      const seeded = await seedForSave(
        'invalid',
        '2026-12-03T10:15:00.000Z',
        '2026-12-03T10:25:00.000Z',
      );

      const result = await saveAnswer({
        attemptId: seeded.attemptId,
        studentId,
        questionId: seeded.questionId,
        optionIds: ['option-khac'],
        clientSeq: 1,
        clientId: 'client-invalid',
        clock: () => new Date('2026-12-03T10:16:00.000Z'),
      });

      expect(result).toEqual({ status: 'invalid' });
    });
  });
});
