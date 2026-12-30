import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'action_c2_' + Date.now(),
  studentId: 'user_action_c2_student',
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async () => ({
    id: ctx.studentId,
    name: 'Student',
    username: 'action_student',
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
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';
import { startAttemptAction, submitAttemptAction } from './actions';

const prisma = getPrisma();
const teacherId = 'user_' + ctx.suffix + '_teacher';
const examId = 'exam_' + ctx.suffix;
const questionId = 'question_' + ctx.suffix;

async function cleanup() {
  const pattern = examId + '%';
  const questionPattern = questionId + '%';
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" LIKE $1',
    questionPattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE id LIKE $1', questionPattern);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE id LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id = ANY($1)', [
    teacherId,
    ctx.studentId,
  ]);
}

describe('startAttemptAction hard close (C2)', () => {
  beforeAll(async () => {
    await cleanup();
    const now = new Date();
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + ctx.suffix,
          name: 'Teacher',
          passwordHash: 'hash',
          role: 'TEACHER',
        },
        {
          id: ctx.studentId,
          username: 'student_' + ctx.suffix,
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
        title: 'Đề sát giờ đóng',
        durationMinutes: 60,
        maxAttempts: 2,
        opensAt: new Date(now.getTime() - 60_000),
        closesAt: new Date(now.getTime() + 5 * 60_000),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: teacherId,
                text: 'Câu hỏi',
                type: 'SINGLE',
                points: 5,
                options: {
                  create: [{ text: 'Đúng', isCorrect: true, sortOrder: 0 }],
                },
              },
            },
          },
        },
      },
    });
  });

  afterAll(async () => {
    await cleanup();
  });

  it('creates the attempt with expiresAt capped at closesAt', async () => {
    const formData = new FormData();
    formData.set('examId', examId);

    await expect(startAttemptAction(initialActionState, formData)).rejects.toThrow(
      /NEXT_REDIRECT:\/attempts\//,
    );

    const exam = await prisma.exam.findUniqueOrThrow({ where: { id: examId } });
    const attempt = await prisma.attempt.findFirstOrThrow({
      where: { examId, studentId: ctx.studentId },
    });
    expect(attempt.expiresAt).toEqual(exam.closesAt);
    expect(attempt.durationSeconds).toBe(3600);
  });

  it('trả mã CLOSED thay vì 404 khi đề đã đóng', async () => {
    const closedExamId = examId + '_closed';
    await prisma.exam.create({
      data: {
        id: closedExamId,
        authorId: teacherId,
        title: 'Đề đã đóng',
        durationMinutes: 60,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    });

    const formData = new FormData();
    formData.set('examId', closedExamId);
    const state = await startAttemptAction(initialActionState, formData);

    expect(state).toMatchObject({ ok: false, code: 'CLOSED' });
    expect(state.message).toBe('Đề đã đóng, không thể bắt đầu làm bài.');
    expect(await prisma.attempt.count({ where: { examId: closedExamId } })).toBe(0);
  });

  it('trả thông báo hết giờ khi submit lượt đã quá hạn', async () => {
    const expiredExamId = examId + '_expired_submit';
    const attemptId = expiredExamId + '_attempt';
    const now = new Date();
    const startedAt = new Date(now.getTime() - 60 * 60_000);

    await prisma.exam.create({
      data: {
        id: expiredExamId,
        authorId: teacherId,
        title: 'Đề hết giờ',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date(now.getTime() - 2 * 60 * 60_000),
        closesAt: new Date(now.getTime() + 60 * 60_000),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId + '_expired',
                authorId: teacherId,
                text: 'Câu hỏi hết giờ',
                type: 'SINGLE',
                points: 5,
                options: {
                  create: [{ text: 'Đúng', isCorrect: true, sortOrder: 0 }],
                },
              },
            },
          },
        },
      },
    });

    await prisma.attempt.create({
      data: {
        id: attemptId,
        examId: expiredExamId,
        studentId: ctx.studentId,
        attemptNumber: 1,
        status: 'IN_PROGRESS',
        seed: 'seed-expired-submit',
        startedAt,
        expiresAt: new Date(now.getTime() - 1_000),
        windowClosesAt: new Date(now.getTime() + 60 * 60_000),
        durationSeconds: 1800,
        maxScore: 5,
      },
    });

    const state = await submitAttemptAction(attemptId);

    expect(state).toMatchObject({
      ok: false,
      terminal: true,
      message: 'Bài làm đã hết giờ.',
    });

    const attempt = await prisma.attempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(attempt.status).toBe('EXPIRED');
  });
});
