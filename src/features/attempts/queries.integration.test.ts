import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'queries_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
  studentId: '',
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async () => ({
    id: ctx.studentId,
    name: 'Student',
    username: 'queries_student',
    role: 'STUDENT',
  }),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  },
}));

import { getPrisma } from '@/features/shared/db';
import { getStudentAttempt, getStudentResult, listStudentExams } from './queries';

const prisma = getPrisma();
const suffix = ctx.suffix;
ctx.studentId = 'user_' + suffix + '_student';
const teacherId = 'user_' + suffix + '_teacher';
const examId = 'exam_' + suffix;
const attemptId = 'attempt_' + suffix;
const openExamId = 'exam_' + suffix + '_open';
const openAttemptId = 'attempt_' + suffix + '_open';
const examPattern = examId + '%';

async function cleanup() {
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    examPattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    examPattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE "authorId" = $1)',
    teacherId,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE "authorId" = $1', teacherId);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE "id" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id = ANY($1)', [
    teacherId,
    ctx.studentId,
  ]);
}

beforeAll(async () => {
  await cleanup();
  const base = new Date('2026-11-01T00:00:00.000Z');
  await prisma.user.createMany({
    data: [
      {
        id: teacherId,
        username: 'teacher_' + suffix,
        name: 'Teacher',
        passwordHash: 'hash',
        role: 'TEACHER',
      },
      {
        id: ctx.studentId,
        username: 'student_' + suffix,
        name: 'Student',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
    ],
  });

  await prisma.exam.create({
    data: {
      id: examId,
      authorId: teacherId,
      title: 'Đề kiểm tra kết quả',
      durationMinutes: 30,
      maxAttempts: 2,
      allowReview: true,
      opensAt: base,
      closesAt: new Date('2026-11-02T00:00:00.000Z'),
    },
  });
  await prisma.attempt.create({
    data: {
      id: attemptId,
      examId,
      studentId: ctx.studentId,
      attemptNumber: 1,
      seed: 'seed',
      allowReview: true,
      status: 'SUBMITTED',
      startedAt: new Date('2026-11-01T08:00:00.000Z'),
      expiresAt: new Date('2026-11-01T08:30:00.000Z'),
      submittedAt: new Date('2026-11-01T08:20:00.000Z'),
      score: 5,
      maxScore: 10,
      durationSeconds: 1800,
      extraSeconds: 0,
      windowClosesAt: new Date('2026-11-02T00:00:00.000Z'),
      questions: {
        create: [
          {
            id: 'aq_' + suffix + '_1',
            text: 'Giống nhau',
            type: 'SINGLE',
            points: 5,
            sortOrder: 0,
            isCorrect: true,
            awardedPoints: 5,
            options: {
              create: [
                { id: 'opt_' + suffix + '_1a', text: 'Đúng', isCorrect: true, sortOrder: 0 },
                { id: 'opt_' + suffix + '_1b', text: 'Sai', isCorrect: false, sortOrder: 1 },
              ],
            },
          },
          {
            id: 'aq_' + suffix + '_2',
            text: 'Giống nhau',
            type: 'SINGLE',
            points: 5,
            sortOrder: 1,
            isCorrect: false,
            awardedPoints: 0,
            options: {
              create: [
                { id: 'opt_' + suffix + '_2a', text: 'Đúng', isCorrect: true, sortOrder: 0 },
                { id: 'opt_' + suffix + '_2b', text: 'Sai', isCorrect: false, sortOrder: 1 },
              ],
            },
          },
        ],
      },
    },
  });
  await prisma.attemptAnswer.create({
    data: {
      attemptId,
      attemptQuestionId: 'aq_' + suffix + '_1',
      selectedOptionIds: ['opt_' + suffix + '_1a'],
      savedAt: new Date('2026-11-01T08:10:00.000Z'),
    },
  });

  await prisma.exam.create({
    data: {
      id: openExamId,
      authorId: teacherId,
      title: 'Đề đang làm',
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt: base,
      closesAt: new Date('2099-01-02T00:00:00.000Z'),
    },
  });
  await prisma.attempt.create({
    data: {
      id: openAttemptId,
      examId: openExamId,
      studentId: ctx.studentId,
      attemptNumber: 1,
      seed: 'seed-open',
      allowReview: false,
      startedAt: base,
      expiresAt: new Date('2099-01-01T00:30:00.000Z'),
      maxScore: 5,
      durationSeconds: 1800,
      extraSeconds: 0,
      windowClosesAt: new Date('2099-01-02T00:00:00.000Z'),
      questions: {
        create: [
          {
            id: 'aq_open_' + suffix,
            text: 'Câu đang làm',
            type: 'SINGLE',
            points: 5,
            sortOrder: 0,
            options: {
              create: [
                {
                  id: 'opt_open_' + suffix + '_a',
                  text: 'Đúng',
                  isCorrect: true,
                  sortOrder: 0,
                },
              ],
            },
          },
        ],
      },
    },
  });
});

afterAll(async () => {
  await cleanup();
});

describe('getStudentResult', () => {
  it('trả câu hỏi theo id thật và tách prompt khỏi id', async () => {
    const result = await getStudentResult(attemptId);

    expect(result.breakdown).toHaveLength(2);
    expect(result.breakdown.map((row) => row.questionId)).toEqual([
      'aq_' + suffix + '_1',
      'aq_' + suffix + '_2',
    ]);
    expect(result.breakdown.every((row) => row.prompt === 'Giống nhau')).toBe(true);
    expect(result.breakdown[0]).toMatchObject({
      chosen: ['Đúng'],
      correctAnswers: ['Đúng'],
      correct: true,
      awarded: 5,
    });
  });

  it('điền các trường tổng hợp của Result', async () => {
    const result = await getStudentResult(attemptId);

    expect(result).toMatchObject({
      attemptId,
      status: 'SUBMITTED',
      examTitle: 'Đề kiểm tra kết quả',
      score: 5,
      maxScore: 10,
      correctCount: 1,
      wrongCount: 1,
      durationSeconds: 1200,
      canReviewAnswers: true,
    });
    expect(result.revealAt).toBe(new Date('2026-11-02T00:00:00.000Z').toISOString());
  });
});

describe('getStudentAttempt', () => {
  it('không đưa isCorrect vào DTO gửi trình duyệt', async () => {
    const dto = await getStudentAttempt(openAttemptId);
    const serialized = JSON.stringify(dto);

    expect(serialized).not.toContain('isCorrect');
    expect(serialized).not.toContain('awardedPoints');
    expect(serialized).not.toContain('sourceOptionId');
  });
});

describe('listStudentExams', () => {
  it('trả attemptsUsed, cửa sổ đóng và serverNow', async () => {
    const exams = await listStudentExams();
    const exam = exams.find((item) => item.id === examId);

    expect(exam).toBeDefined();
    expect(exam).toMatchObject({
      attemptsUsed: 1,
      maxAttempts: 2,
      activeAttemptId: null,
      latestAttemptId: attemptId,
      latestAttemptStatus: 'SUBMITTED',
      windowClosesAt: new Date('2026-11-02T00:00:00.000Z').toISOString(),
      status: 'closed',
    });
    expect(typeof exam?.serverNow).toBe('string');
  });
});
