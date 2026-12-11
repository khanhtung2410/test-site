import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { can } from '@/features/shared/permissions';
import type { Permission } from '@/features/shared/permissions';
import { initialActionState } from '@/features/shared/action-state';
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

vi.mock('server-only', () => ({}));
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

import {
  startAttemptAction,
  saveAnswerAction,
  submitAttemptAction,
} from '@/features/attempts/actions';
import { saveQuestionAction, archiveQuestionAction } from '@/features/questions/actions';
import { saveExamAction } from '@/features/exams/actions';
import {
  createUserAction,
  updateUserAction,
  resetUserPasswordAction,
} from '@/features/users/actions';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'k8auth_' + Date.now();
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const adminId = 'user_' + suffix + '_admin';
const examId = 'exam_' + suffix;
const questionId = 'question_' + suffix;
const writeQuestionId = 'question_' + suffix + '_write';
const optionId = 'option_' + suffix;
const attemptId = 'attempt_' + suffix;

const users = {
  ADMIN: { id: adminId, sessionVersion: 0 },
  TEACHER: { id: teacherId, sessionVersion: 0 },
  STUDENT: { id: studentId, sessionVersion: 0 },
} as const;

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attemptId } });
  await prisma.attemptQuestion.deleteMany({ where: { attemptId } });
  await prisma.attempt.deleteMany({ where: { id: attemptId } });
  await prisma.examQuestion.deleteMany({ where: { examId } });
  await prisma.exam.deleteMany({ where: { id: examId } });
  await prisma.questionOption.deleteMany({
    where: { questionId: { in: [questionId, writeQuestionId] } },
  });
  await prisma.question.deleteMany({ where: { id: { in: [questionId, writeQuestionId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [adminId, teacherId, studentId] } } });
}

describe('action authorization (K8)', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: adminId,
          username: 'admin_' + suffix,
          name: 'Admin',
          passwordHash: 'hash',
          role: 'ADMIN',
          sessionVersion: 0,
        },
        {
          id: teacherId,
          username: 'teacher_' + suffix,
          name: 'Teacher',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + suffix,
          name: 'Student',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });

    await prisma.question.create({
      data: {
        id: questionId,
        authorId: teacherId,
        text: 'Cau hoi K8',
        type: 'SINGLE',
        points: 1,
        options: {
          create: [{ id: optionId, text: 'Dung', isCorrect: true, sortOrder: 0 }],
        },
      },
    });

    await prisma.question.create({
      data: {
        id: writeQuestionId,
        authorId: teacherId,
        text: 'Cau hoi K8 goc',
        type: 'SINGLE',
        points: 1,
        options: {
          create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }],
        },
      },
    });

    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De K8',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
        questions: { create: { questionId, sortOrder: 0 } },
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
        startedAt: new Date('2026-06-01T00:00:00.000Z'),
        expiresAt: new Date('2026-06-01T00:30:00.000Z'),
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: new Date('2026-12-31T00:00:00.000Z'),
        maxScore: 1,
      },
    });
  });

  afterAll(async () => {
    await cleanup();
  });

  function questionUpdateForm(questionId: string) {
    const formData = new FormData();
    formData.set('questionId', questionId);
    formData.set('text', 'Cau hoi K8 da sua');
    formData.set('type', 'SINGLE');
    formData.set('points', '1');
    formData.append('options', 'Dung');
    formData.append('options', 'Sai');
    formData.append('correctIndexes', '0');
    return formData;
  }

  const CASES: {
    name: string;
    permissions: Permission[];
    call: (ids: { attemptId: string; questionId: string }) => Promise<unknown>;
    assertAllowed?: (ids: { attemptId: string; questionId: string }) => Promise<void>;
  }[] = [
    {
      name: 'startAttemptAction',
      permissions: ['attempts.start'],
      call: () => startAttemptAction(initialActionState, new FormData()),
    },
    {
      name: 'saveAnswerAction',
      permissions: ['attempts.save'],
      call: (ids) =>
        saveAnswerAction({
          attemptId: ids.attemptId,
          questionId: ids.questionId,
          optionIds: [],
          clientSeq: 0,
          clientId: 'client-auth',
        }),
    },
    {
      name: 'submitAttemptAction',
      permissions: ['attempts.submit'],
      call: (ids) => submitAttemptAction(ids.attemptId),
    },
    {
      name: 'saveQuestionAction',
      permissions: ['questions.create', 'questions.update'],
      call: () => saveQuestionAction(initialActionState, questionUpdateForm(writeQuestionId)),
      assertAllowed: async () => {
        const stored = await prisma.question.findUnique({
          where: { id: writeQuestionId },
          select: { text: true },
        });
        expect(stored?.text).toBe('Cau hoi K8 da sua');
      },
    },
    {
      name: 'archiveQuestionAction',
      permissions: ['questions.archive'],
      call: () => archiveQuestionAction(writeQuestionId),
      assertAllowed: async () => {
        const stored = await prisma.question.findUnique({
          where: { id: writeQuestionId },
          select: { archivedAt: true },
        });
        expect(stored?.archivedAt).toBeInstanceOf(Date);
      },
    },
    {
      name: 'saveExamAction',
      permissions: ['exams.create', 'exams.update'],
      call: () => saveExamAction(initialActionState, new FormData()),
    },
    {
      name: 'createUserAction',
      permissions: ['users.create'],
      call: () => createUserAction(initialActionState, new FormData()),
    },
    {
      name: 'updateUserAction',
      permissions: ['users.update', 'users.updateRole', 'users.lock'],
      call: () => updateUserAction(initialActionState, new FormData()),
    },
    {
      name: 'resetUserPasswordAction',
      permissions: ['users.resetPassword'],
      call: () => resetUserPasswordAction(initialActionState, new FormData()),
    },
  ];

  const ids = { attemptId, questionId };

  for (const actionCase of CASES) {
    describe(actionCase.name, () => {
      for (const role of ['ADMIN', 'TEACHER', 'STUDENT'] as const) {
        it(
          role +
            ' ' +
            (actionCase.permissions.every((permission) => can(role, permission))
              ? 'is allowed'
              : 'is rejected as not found'),
          async () => {
            sessionCookieJar.clear();
            const token = await signSessionFor({ id: users[role].id, sessionVersion: 0 });
            sessionCookieJar.setToken(token);
            const expectedAllowed = actionCase.permissions.every((permission) =>
              can(role, permission),
            );
            if (!expectedAllowed) {
              await expect(actionCase.call(ids)).rejects.toBe(nav.notFoundError);
              return;
            }
            const outcome = await actionCase.call(ids).then(
              () => null,
              (error: unknown) => error,
            );
            expect(outcome).toBeNull();
            await actionCase.assertAllowed?.(ids);
          },
        );
      }
    });
  }

  describe('unauthenticated redirects to login', () => {
    it('startAttemptAction redirects when no session', async () => {
      sessionCookieJar.clear();
      await expect(startAttemptAction(initialActionState, new FormData())).rejects.toBe(
        nav.redirectError,
      );
    });
    it('saveQuestionAction redirects when no session', async () => {
      sessionCookieJar.clear();
      await expect(saveQuestionAction(initialActionState, new FormData())).rejects.toBe(
        nav.redirectError,
      );
    });
    it('saveExamAction redirects when no session', async () => {
      sessionCookieJar.clear();
      await expect(saveExamAction(initialActionState, new FormData())).rejects.toBe(
        nav.redirectError,
      );
    });
    it('createUserAction redirects when no session', async () => {
      sessionCookieJar.clear();
      await expect(createUserAction(initialActionState, new FormData())).rejects.toBe(
        nav.redirectError,
      );
    });
  });
});
