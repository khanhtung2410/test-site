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
const suffix = 'expiry_' + Date.now();
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const examId = 'exam_' + suffix;
const attemptId = 'attempt_' + suffix;
const expiresAt = new Date(Date.now() - 60_000);
const startedAt = new Date(expiresAt.getTime() - 30_000);

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attemptId } });
  await prisma.attemptQuestion.deleteMany({ where: { attemptId } });
  await prisma.attempt.deleteMany({ where: { id: attemptId } });
  await prisma.examQuestion.deleteMany({ where: { examId } });
  await prisma.exam.deleteMany({ where: { id: examId } });
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, studentId] } } });
}

describe('getTeacherExamResults expires due attempts', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + suffix,
          name: 'Giao vien',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + suffix,
          name: 'Hoc vien het gio',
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
        title: 'De het gio',
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2030-12-31T00:00:00.000Z'),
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
        status: 'IN_PROGRESS',
        startedAt,
        expiresAt,
        durationSeconds: 30,
        extraSeconds: 0,
        windowClosesAt: new Date('2030-12-31T00:00:00.000Z'),
        maxScore: 0,
      },
    });

    sessionCookieJar.clear();
    const token = await signSessionFor({ id: teacherId, sessionVersion: 0 });
    sessionCookieJar.setToken(token);
  });

  afterAll(async () => {
    await cleanup();
  });

  it('chot luot qua han thanh EXPIRED khi giao vien mo ket qua', async () => {
    const result = await getTeacherExamResults(examId);

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      id: attemptId,
      status: 'EXPIRED',
      submittedAt: expiresAt.toISOString(),
    });

    const stored = await prisma.attempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(stored.status).toBe('EXPIRED');
    expect(stored.submittedAt?.toISOString()).toBe(expiresAt.toISOString());
  });
});
