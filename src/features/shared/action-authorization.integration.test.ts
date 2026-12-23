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
const managedUserId = 'user_' + suffix + '_managed';

const users = {
  ADMIN: { id: adminId, sessionVersion: 0 },
  TEACHER: { id: teacherId, sessionVersion: 0 },
  STUDENT: { id: studentId, sessionVersion: 0 },
} as const;

async function cleanup() {
  await prisma.loginAttempt.deleteMany({ where: { username: { contains: suffix } } });
  await prisma.attemptAnswer.deleteMany({ where: { attempt: { studentId } } });
  await prisma.attemptQuestion.deleteMany({ where: { attempt: { studentId } } });
  await prisma.attempt.deleteMany({ where: { studentId } });
  await prisma.examClass.deleteMany({ where: { examId } });
  await prisma.examQuestion.deleteMany({ where: { examId } });
  await prisma.exam.deleteMany({ where: { id: examId } });
  await prisma.questionOption.deleteMany({
    where: { questionId: { in: [questionId, writeQuestionId] } },
  });
  await prisma.question.deleteMany({ where: { id: { in: [questionId, writeQuestionId] } } });
  await prisma.classMember.deleteMany({ where: { student: { username: { contains: suffix } } } });
  await prisma.class.deleteMany({ where: { owner: { username: { contains: suffix } } } });
  await prisma.user.deleteMany({ where: { username: { contains: suffix } } });
}

async function ensureLiveAttempt() {
  const now = Date.now();
  const existing = await prisma.attempt.findUnique({
    where: { id: attemptId },
    select: { status: true, expiresAt: true },
  });
  const live = existing && existing.status === 'IN_PROGRESS' && existing.expiresAt.getTime() > now;
  if (!live) {
    await prisma.attemptAnswer.deleteMany({ where: { attemptId } });
    await prisma.attemptQuestion.deleteMany({ where: { attemptId } });
    await prisma.attempt.updateMany({
      where: { id: attemptId },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(now),
        expiresAt: new Date(now + 30 * 60_000),
        submittedAt: null,
        score: null,
        extraSeconds: 0,
      },
    });
    const updated = await prisma.attempt.count({ where: { id: attemptId } });
    if (updated === 0) {
      await prisma.attempt.create({
        data: {
          id: attemptId,
          examId,
          studentId,
          attemptNumber: 1,
          seed: 'seed',
          allowReview: false,
          status: 'IN_PROGRESS',
          startedAt: new Date(now),
          expiresAt: new Date(now + 30 * 60_000),
          durationSeconds: 1800,
          extraSeconds: 0,
          windowClosesAt: new Date('2026-12-31T00:00:00.000Z'),
          maxScore: 1,
        },
      });
    }
  }
  const question = await prisma.attemptQuestion.findFirst({
    where: { attemptId, sourceQuestionId: questionId },
    select: { id: true },
  });
  if (!question) {
    await prisma.attemptQuestion.create({
      data: {
        attemptId,
        sourceQuestionId: questionId,
        text: 'Cau hoi K8',
        type: 'SINGLE',
        points: 1,
        sortOrder: 0,
        options: {
          create: [
            { id: optionId, sourceOptionId: optionId, text: 'Dung', isCorrect: true, sortOrder: 0 },
          ],
        },
      },
    });
  }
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
        {
          id: managedUserId,
          username: 'managed_' + suffix,
          name: 'Managed',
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
          create: [
            { text: 'Dung', isCorrect: true, sortOrder: 0 },
            { text: 'Sai', isCorrect: false, sortOrder: 1 },
          ],
        },
      },
    });

    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De K8',
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
        questions: { create: { questionId, sortOrder: 0 } },
      },
    });

    await ensureLiveAttempt();
  });

  afterAll(async () => {
    await cleanup();
  });

  function questionUpdateForm(targetQuestionId: string) {
    const formData = new FormData();
    formData.set('questionId', targetQuestionId);
    formData.set('text', 'Cau hoi K8 da sua');
    formData.set('type', 'SINGLE');
    formData.set('points', '1');
    formData.append('options', 'Dung');
    formData.append('options', 'Sai');
    formData.append('correctIndexes', '0');
    return formData;
  }

  function examUpdateForm() {
    const formData = new FormData();
    formData.set('examId', examId);
    formData.set('title', 'De K8 da sua');
    formData.set('durationMinutes', '30');
    formData.set('maxAttempts', '2');
    formData.set('opensAt', '2026-01-01T07:00');
    formData.set('closesAt', '2026-12-31T07:00');
    formData.append('questionIds', questionId);
    return formData;
  }

  function createUserForm() {
    const formData = new FormData();
    formData.set('username', 'new_' + suffix);
    formData.set('password', 'StrongPass123');
    formData.set('name', 'Nguoi moi');
    formData.set('role', 'STUDENT');
    return formData;
  }

  function updateUserForm() {
    const formData = new FormData();
    formData.set('userId', managedUserId);
    formData.set('name', 'Managed Updated');
    formData.set('role', 'TEACHER');
    formData.set('locked', 'true');
    return formData;
  }

  function resetPasswordForm() {
    const formData = new FormData();
    formData.set('userId', managedUserId);
    formData.set('password', 'NewStrongPass123');
    return formData;
  }

  function startAttemptForm() {
    const formData = new FormData();
    formData.set('examId', examId);
    return formData;
  }

  const CASES: {
    name: string;
    permissions: Permission[];
    call: (ids: { attemptId: string; questionId: string }) => Promise<unknown>;
    expectRedirect?: boolean;
    assertAllowed: (ids: { attemptId: string; questionId: string }) => Promise<void>;
  }[] = [
    {
      name: 'startAttemptAction',
      permissions: ['attempts.start'],
      call: () => startAttemptAction(initialActionState, startAttemptForm()),
      expectRedirect: true,
      assertAllowed: async () => {
        const attempt = await prisma.attempt.findUnique({
          where: { id: attemptId },
          select: { status: true, studentId: true, examId: true },
        });
        expect(attempt).toMatchObject({ status: 'IN_PROGRESS', studentId, examId });
      },
    },
    {
      name: 'saveAnswerAction',
      permissions: ['attempts.save'],
      call: async (ids) => {
        await ensureLiveAttempt();
        const question = await prisma.attemptQuestion.findFirst({
          where: { attemptId: ids.attemptId, sourceQuestionId: ids.questionId },
          select: { id: true },
        });
        if (!question) throw new Error('Attempt question not found');
        const result = await saveAnswerAction({
          attemptId: ids.attemptId,
          questionId: question.id,
          optionIds: [optionId],
          clientSeq: 1,
          clientId: 'client-auth',
        });
        expect(result).toMatchObject({ ok: true });
        return result;
      },
      assertAllowed: async (ids) => {
        const question = await prisma.attemptQuestion.findFirst({
          where: { attemptId: ids.attemptId, sourceQuestionId: ids.questionId },
          select: { id: true },
        });
        const answer = question
          ? await prisma.attemptAnswer.findUnique({
              where: {
                attemptId_attemptQuestionId: {
                  attemptId: ids.attemptId,
                  attemptQuestionId: question.id,
                },
              },
              select: { selectedOptionIds: true },
            })
          : null;
        expect(answer?.selectedOptionIds).toEqual([optionId]);
      },
    },
    {
      name: 'submitAttemptAction',
      permissions: ['attempts.submit'],
      call: async (ids) => {
        await ensureLiveAttempt();
        return submitAttemptAction(ids.attemptId);
      },
      assertAllowed: async (ids) => {
        const attempt = await prisma.attempt.findUnique({
          where: { id: ids.attemptId },
          select: { status: true, submittedAt: true },
        });
        expect(attempt?.status).toBe('SUBMITTED');
        expect(attempt?.submittedAt).toBeInstanceOf(Date);
      },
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
      call: () => saveExamAction(initialActionState, examUpdateForm()),
      assertAllowed: async () => {
        const stored = await prisma.exam.findUnique({
          where: { id: examId },
          select: { title: true },
        });
        expect(stored?.title).toBe('De K8 da sua');
      },
    },
    {
      name: 'createUserAction',
      permissions: ['users.create'],
      call: () => createUserAction(initialActionState, createUserForm()),
      assertAllowed: async () => {
        const stored = await prisma.user.findUnique({
          where: { username: 'new_' + suffix },
          select: { role: true, name: true },
        });
        expect(stored).toMatchObject({ role: 'STUDENT', name: 'Nguoi moi' });
      },
    },
    {
      name: 'updateUserAction',
      permissions: ['users.update', 'users.updateRole', 'users.lock'],
      call: () => updateUserAction(initialActionState, updateUserForm()),
      assertAllowed: async () => {
        const stored = await prisma.user.findUnique({
          where: { id: managedUserId },
          select: { role: true, locked: true, name: true },
        });
        expect(stored).toMatchObject({ role: 'TEACHER', locked: true, name: 'Managed Updated' });
      },
    },
    {
      name: 'resetUserPasswordAction',
      permissions: ['users.resetPassword'],
      call: async () => {
        await prisma.user.update({ where: { id: managedUserId }, data: { sessionVersion: 0 } });
        return resetUserPasswordAction(initialActionState, resetPasswordForm());
      },
      assertAllowed: async () => {
        const stored = await prisma.user.findUnique({
          where: { id: managedUserId },
          select: { sessionVersion: true },
        });
        expect(stored?.sessionVersion).toBe(1);
      },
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
              // Read relevant DB record before action (for rollback/verification)
              let recordBefore: unknown;
              switch (actionCase.name) {
                case 'startAttemptAction':
                  recordBefore = await prisma.attempt.findUnique({
                    where: { id: attemptId },
                    select: { status: true, studentId: true, examId: true },
                  });
                  break;
                case 'saveAnswerAction':
                  const questionBefore = await prisma.attemptQuestion.findFirst({
                    where: { attemptId: ids.attemptId, sourceQuestionId: ids.questionId },
                  });
                  recordBefore = questionBefore
                    ? await prisma.attemptAnswer.findUnique({
                        where: {
                          attemptId_attemptQuestionId: {
                            attemptId: ids.attemptId,
                            attemptQuestionId: questionBefore.id,
                          },
                        },
                        select: { selectedOptionIds: true },
                      })
                    : null;
                  break;
                case 'submitAttemptAction':
                  recordBefore = await prisma.attempt.findUnique({
                    where: { id: attemptId },
                    select: { status: true, submittedAt: true },
                  });
                  break;
                case 'saveExamAction':
                  recordBefore = await prisma.exam.findUnique({
                    where: { id: examId },
                    select: { title: true, closesAt: true },
                  });
                  break;
                case 'createUserAction':
                  recordBefore = await prisma.user.findUnique({
                    where: { id: users[role].id },
                    select: { role: true, sessionVersion: true },
                  });
                  break;
                case 'updateUserAction':
                  recordBefore = await prisma.user.findUnique({
                    where: { id: managedUserId },
                    select: { role: true, sessionVersion: true, name: true },
                  });
                  break;
                case 'resetUserPasswordAction':
                  recordBefore = await prisma.user.findUnique({
                    where: { id: managedUserId },
                    select: { sessionVersion: true },
                  });
                  break;
                default:
                  recordBefore = null;
              }

              await expect(actionCase.call(ids)).rejects.toBe(nav.notFoundError);

              // Read same DB record after action and assert unchanged
              let recordAfter: unknown;
              switch (actionCase.name) {
                case 'startAttemptAction':
                  recordAfter = await prisma.attempt.findUnique({
                    where: { id: attemptId },
                    select: { status: true, studentId: true, examId: true },
                  });
                  break;
                case 'saveAnswerAction':
                  const questionAfter = await prisma.attemptQuestion.findFirst({
                    where: { attemptId: ids.attemptId, sourceQuestionId: ids.questionId },
                  });
                  recordAfter = questionAfter
                    ? await prisma.attemptAnswer.findUnique({
                        where: {
                          attemptId_attemptQuestionId: {
                            attemptId: ids.attemptId,
                            attemptQuestionId: questionAfter.id,
                          },
                        },
                        select: { selectedOptionIds: true },
                      })
                    : null;
                  break;
                case 'submitAttemptAction':
                  recordAfter = await prisma.attempt.findUnique({
                    where: { id: attemptId },
                    select: { status: true, submittedAt: true },
                  });
                  break;
                case 'saveExamAction':
                  recordAfter = await prisma.exam.findUnique({
                    where: { id: examId },
                    select: { title: true, closesAt: true },
                  });
                  break;
                case 'createUserAction':
                  recordAfter = await prisma.user.findUnique({
                    where: { id: users[role].id },
                    select: { role: true, sessionVersion: true },
                  });
                  break;
                case 'updateUserAction':
                  recordAfter = await prisma.user.findUnique({
                    where: { id: managedUserId },
                    select: { role: true, sessionVersion: true, name: true },
                  });
                  break;
                case 'resetUserPasswordAction':
                  recordAfter = await prisma.user.findUnique({
                    where: { id: managedUserId },
                    select: { sessionVersion: true },
                  });
                  break;
                default:
                  recordAfter = null;
              }

              // Assert record unchanged (key invariant: denial must not mutate DB)
              if (recordBefore !== null && recordBefore !== undefined) {
                expect(recordAfter).toEqual(recordBefore);
              }

              return;
            }
            const outcome = await actionCase.call(ids).then(
              (value) => ({ ok: true as const, value }),
              (error: unknown) => ({ ok: false as const, error }),
            );
            if (actionCase.expectRedirect) {
              expect(outcome).toEqual({ ok: false, error: nav.redirectError });
            } else {
              expect(outcome.ok).toBe(true);
            }
            await actionCase.assertAllowed(ids);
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
