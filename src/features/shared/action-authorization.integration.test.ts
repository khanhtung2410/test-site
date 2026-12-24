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
    lastRedirect: '',
    notFound: () => {
      throw notFoundError;
    },
    redirect: (url: string) => {
      nav.lastRedirect = url;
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
    // startAttemptAction xoá attempt fixture để chứng minh action thật sự tạo/resume;
    // dựng lại fixture duy nhất cho exam+student này trước các ca còn lại.
    await prisma.attemptAnswer.deleteMany({ where: { attempt: { examId, studentId } } });
    await prisma.attemptQuestion.deleteMany({ where: { attempt: { examId, studentId } } });
    await prisma.attempt.deleteMany({ where: { examId, studentId } });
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
  const existingQuestion = await prisma.attemptQuestion.findFirst({
    where: { attemptId, sourceQuestionId: questionId },
    select: { id: true },
  });
  const attemptQuestionId =
    existingQuestion?.id ??
    (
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
              {
                id: optionId,
                sourceOptionId: optionId,
                text: 'Dung',
                isCorrect: true,
                sortOrder: 0,
              },
            ],
          },
        },
        select: { id: true },
      })
    ).id;
  const existingAnswer = await prisma.attemptAnswer.findUnique({
    where: { attemptId_attemptQuestionId: { attemptId, attemptQuestionId } },
    select: { id: true },
  });
  if (!existingAnswer) {
    await prisma.attemptAnswer.create({
      data: {
        attemptId,
        attemptQuestionId,
        selectedOptionIds: [optionId],
        savedAt: new Date(),
        clientSeq: 1,
        clientId: 'fixture',
      },
    });
  }
}

async function readDeniedSnapshot(role: 'ADMIN' | 'TEACHER' | 'STUDENT') {
  const [
    exam,
    questions,
    managed,
    actor,
    attempts,
    answers,
    attemptCount,
    userCount,
    examClassCount,
  ] = await Promise.all([
    prisma.exam.findUnique({
      where: { id: examId },
      select: { title: true, closesAt: true, hiddenFromStudents: true },
    }),
    prisma.question.findMany({
      where: { id: { in: [questionId, writeQuestionId] } },
      orderBy: { id: 'asc' },
      select: { id: true, text: true, archivedAt: true, type: true, points: true },
    }),
    prisma.user.findUnique({
      where: { id: managedUserId },
      select: { role: true, sessionVersion: true, name: true, passwordHash: true, locked: true },
    }),
    prisma.user.findUnique({
      where: { id: users[role].id },
      select: { role: true, sessionVersion: true, passwordHash: true, locked: true },
    }),
    prisma.attempt.findMany({
      where: { examId, studentId },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        status: true,
        score: true,
        submittedAt: true,
        startedAt: true,
        expiresAt: true,
        seed: true,
        attemptNumber: true,
      },
    }),
    prisma.attemptAnswer.findMany({
      where: { attempt: { examId, studentId } },
      orderBy: { attemptQuestionId: 'asc' },
      select: {
        attemptId: true,
        attemptQuestionId: true,
        selectedOptionIds: true,
        savedAt: true,
        clientSeq: true,
        clientId: true,
      },
    }),
    prisma.attempt.count({ where: { examId, studentId } }),
    prisma.user.count(),
    prisma.examClass.count(),
  ]);
  return {
    exam,
    questions,
    managed,
    actor,
    attempts,
    answers,
    attemptCount,
    userCount,
    examClassCount,
  };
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
        const after = await prisma.attempt.findMany({
          where: { studentId, examId },
          select: { id: true, status: true, studentId: true, examId: true },
        });
        expect(after).toHaveLength(1);
        const created = after[0];
        expect(created).toMatchObject({ status: 'IN_PROGRESS', studentId, examId });
        expect(created.id).not.toBe(attemptId);
        expect(nav.lastRedirect).toBe('/attempts/' + created.id);
      },
    },
    {
      name: 'saveAnswerAction',
      permissions: ['attempts.save'],
      call: async (ids) => {
        const question = await prisma.attemptQuestion.findFirst({
          where: { attemptId: ids.attemptId, sourceQuestionId: ids.questionId },
          select: { id: true },
        });
        const questionIdToUse = question?.id ?? ids.questionId;
        const result = await saveAnswerAction({
          attemptId: ids.attemptId,
          questionId: questionIdToUse,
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
      call: async () => resetUserPasswordAction(initialActionState, resetPasswordForm()),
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
              await ensureLiveAttempt();
              const before = await readDeniedSnapshot(role);
              expect(before.attempts).toHaveLength(1);
              expect(before.attempts[0]?.status).toBe('IN_PROGRESS');
              expect(before.answers).toHaveLength(1);
              expect(before.questions).toHaveLength(2);

              await expect(actionCase.call(ids)).rejects.toBe(nav.notFoundError);

              const after = await readDeniedSnapshot(role);
              expect(after).toEqual(before);
              expect(after.attemptCount).toBe(before.attemptCount);
              // Action bị từ chối không được tạo lượt mới hay sửa dữ liệu nào.
              return;
            }

            if (actionCase.name === 'startAttemptAction') {
              // Nhánh tạo mới: xoá fixture để action thật sự tạo lượt IN_PROGRESS.
              await prisma.attempt.deleteMany({ where: { studentId, examId } });
              nav.lastRedirect = '';
            }
            if (
              actionCase.name === 'saveAnswerAction' ||
              actionCase.name === 'submitAttemptAction'
            ) {
              await ensureLiveAttempt();
            }
            if (actionCase.name === 'resetUserPasswordAction') {
              await prisma.user.update({
                where: { id: managedUserId },
                data: { sessionVersion: 0 },
              });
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

  describe('startAttemptAction resume branch', () => {
    it('hoc vien resume dung luot dang lam hien co ma khong tao them', async () => {
      await ensureLiveAttempt();
      sessionCookieJar.clear();
      sessionCookieJar.setToken(await signSessionFor(users.STUDENT));
      nav.lastRedirect = '';
      const before = await prisma.attempt.findMany({
        where: { examId, studentId },
        orderBy: { id: 'asc' },
        select: { id: true, status: true, startedAt: true, expiresAt: true, seed: true },
      });
      expect(before).toHaveLength(1);
      expect(before[0]).toMatchObject({ id: attemptId, status: 'IN_PROGRESS' });

      await expect(startAttemptAction(initialActionState, startAttemptForm())).rejects.toBe(
        nav.redirectError,
      );

      expect(nav.lastRedirect).toBe('/attempts/' + attemptId);
      const after = await prisma.attempt.findMany({
        where: { examId, studentId },
        orderBy: { id: 'asc' },
        select: { id: true, status: true, startedAt: true, expiresAt: true, seed: true },
      });
      expect(after).toEqual(before);
      expect(after).toHaveLength(1);
    });
  });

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
