import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

vi.mock('server-only', () => ({}));
const nav = vi.hoisted(() => {
  const notFoundError = new Error('NEXT_NOT_FOUND');
  const notFound = vi.fn(() => {
    throw notFoundError;
  });
  return { notFoundError, notFound };
});
vi.mock('next/navigation', () => ({ notFound: nav.notFound, redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', async () => {
  const mod = await import('@/test/session-fixture');
  return { cookies: async () => mod.sessionCookieJar.adapter() };
});

vi.stubEnv('AUTH_SECRET', testAuthSecret);

import { getTeacherExamResults } from '@/features/exams/queries';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'results_' + Date.now();
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const examId = 'exam_' + suffix;
const attemptId = 'attempt_' + suffix;
const submittedAt = new Date('2026-12-02T09:30:00.000Z');

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attemptId } });
  await prisma.attemptQuestion.deleteMany({ where: { attemptId } });
  await prisma.attempt.deleteMany({ where: { id: attemptId } });
  await prisma.examQuestion.deleteMany({ where: { examId } });
  await prisma.exam.deleteMany({ where: { id: examId } });
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, studentId] } } });
}

describe('getTeacherExamResults (happy path)', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + suffix,
          name: 'Giao vien cham bai',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + suffix,
          name: 'Hoc vien mot',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });

    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De co ket qua',
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-12-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
      },
    });

    await prisma.attempt.create({
      data: {
        id: attemptId,
        examId,
        studentId,
        attemptNumber: 1,
        seed: 'seed',
        allowReview: false,
        status: 'SUBMITTED',
        startedAt: new Date('2026-12-02T09:00:00.000Z'),
        expiresAt: new Date('2026-12-02T09:30:00.000Z'),
        submittedAt,
        score: 4,
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: new Date('2026-12-31T00:00:00.000Z'),
        maxScore: 5,
      },
    });

    sessionCookieJar.clear();
    const token = await signSessionFor({ id: teacherId, sessionVersion: 0 });
    sessionCookieJar.setToken(token);
  });

  afterAll(async () => {
    await cleanup();
  });

  it('tra ve dung ten de va tung dong ket qua cua hoc vien', async () => {
    const result = await getTeacherExamResults(examId);

    expect(result).toEqual({
      examTitle: 'De co ket qua',
      rows: [
        {
          id: attemptId,
          studentName: 'Hoc vien mot',
          status: 'SUBMITTED',
          score: 4,
          submittedAt: submittedAt.toISOString(),
        },
      ],
    });
  });
});
