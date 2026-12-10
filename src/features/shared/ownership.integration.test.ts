import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

import { getTeacherQuestion } from '@/features/questions/queries';
import { getTeacherExam, getTeacherExamResults } from '@/features/exams/queries';
import { getStudentAttempt, getStudentResult } from '@/features/attempts/queries';
import { saveQuestionAction, archiveQuestionAction } from '@/features/questions/actions';
import { saveExamAction } from '@/features/exams/actions';
import { saveAnswerAction, submitAttemptAction } from '@/features/attempts/actions';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'k8own_' + Date.now();
const teacherAId = 'user_' + suffix + '_teacher_a';
const teacherBId = 'user_' + suffix + '_teacher_b';
const studentAId = 'user_' + suffix + '_student_a';
const studentBId = 'user_' + suffix + '_student_b';
const questionBId = 'question_' + suffix + '_b';
const optionBId = 'option_' + suffix + '_b';
const examBId = 'exam_' + suffix + '_b';
const attemptBId = 'attempt_' + suffix + '_b';

const unknownQuestionId = 'unknown-question';
const unknownExamId = 'unknown-exam';
const unknownAttemptId = 'unknown-attempt';

function questionForm(questionId: string) {
  const formData = new FormData();
  formData.set('questionId', questionId);
  formData.set('text', 'Cau hoi cap nhat');
  formData.set('type', 'SINGLE');
  formData.set('points', '1');
  formData.append('options', 'Dap an A');
  formData.append('options', 'Dap an B');
  formData.append('correctIndexes', '0');
  formData.set('tags', '');
  return formData;
}

function examForm(examId: string, questionId: string) {
  const formData = new FormData();
  formData.set('examId', examId);
  formData.set('title', 'De thi cap nhat');
  formData.set('durationMinutes', '30');
  formData.set('maxAttempts', '2');
  formData.set('opensAt', '2026-12-01T08:00');
  formData.set('closesAt', '2026-12-01T09:00');
  formData.append('questionIds', questionId);
  formData.set('allowReview', 'on');
  return formData;
}

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attemptId: attemptBId } });
  await prisma.attemptQuestion.deleteMany({ where: { attemptId: attemptBId } });
  await prisma.attempt.deleteMany({ where: { id: attemptBId } });
  await prisma.examQuestion.deleteMany({ where: { examId: examBId } });
  await prisma.exam.deleteMany({ where: { id: examBId } });
  await prisma.questionTag.deleteMany({ where: { question: { id: questionBId } } });
  await prisma.questionOption.deleteMany({ where: { questionId: questionBId } });
  await prisma.question.deleteMany({ where: { id: questionBId } });
  await prisma.user.deleteMany({
    where: { id: { in: [teacherAId, teacherBId, studentAId, studentBId] } },
  });
}

describe('ownership 404 is indistinguishable (K8)', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: teacherAId,
          username: 'teacher_a_' + suffix,
          name: 'Teacher A',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: teacherBId,
          username: 'teacher_b_' + suffix,
          name: 'Teacher B',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentAId,
          username: 'student_a_' + suffix,
          name: 'Student A',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
        {
          id: studentBId,
          username: 'student_b_' + suffix,
          name: 'Student B',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });

    await prisma.question.create({
      data: {
        id: questionBId,
        authorId: teacherBId,
        text: 'Cau hoi cua teacher B',
        type: 'SINGLE',
        points: 1,
        options: {
          create: [{ id: optionBId, text: 'Dung', isCorrect: true, sortOrder: 0 }],
        },
      },
    });

    await prisma.exam.create({
      data: {
        id: examBId,
        authorId: teacherBId,
        title: 'De cua teacher B',
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
        questions: { create: { questionId: questionBId, sortOrder: 0 } },
      },
    });

    await prisma.attempt.create({
      data: {
        id: attemptBId,
        examId: examBId,
        studentId: studentBId,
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

  describe('teacherA cannot access teacherB resources', () => {
    beforeAll(async () => {
      sessionCookieJar.clear();
      const token = await signSessionFor({ id: teacherAId, sessionVersion: 0 });
      sessionCookieJar.setToken(token);
    });

    it('getTeacherQuestion rejects other and unknown with same notFound', async () => {
      await expect(getTeacherQuestion(questionBId)).rejects.toBe(nav.notFoundError);
      await expect(getTeacherQuestion(unknownQuestionId)).rejects.toBe(nav.notFoundError);
    });

    it('saveQuestionAction rejects other and unknown with same notFound', async () => {
      await expect(saveQuestionAction(initialActionState, questionForm(questionBId))).rejects.toBe(
        nav.notFoundError,
      );
      await expect(
        saveQuestionAction(initialActionState, questionForm(unknownQuestionId)),
      ).rejects.toBe(nav.notFoundError);
    });

    it('archiveQuestionAction rejects other and unknown with same notFound', async () => {
      await expect(archiveQuestionAction(questionBId)).rejects.toBe(nav.notFoundError);
      await expect(archiveQuestionAction(unknownQuestionId)).rejects.toBe(nav.notFoundError);
    });

    it('getTeacherExam rejects other and unknown with same notFound', async () => {
      await expect(getTeacherExam(examBId)).rejects.toBe(nav.notFoundError);
      await expect(getTeacherExam(unknownExamId)).rejects.toBe(nav.notFoundError);
    });

    it('getTeacherExamResults rejects other and unknown with same notFound', async () => {
      await expect(getTeacherExamResults(examBId)).rejects.toBe(nav.notFoundError);
      await expect(getTeacherExamResults(unknownExamId)).rejects.toBe(nav.notFoundError);
    });

    it('saveExamAction rejects other and unknown with same notFound', async () => {
      await expect(saveExamAction(initialActionState, examForm(examBId, questionBId))).rejects.toBe(
        nav.notFoundError,
      );
      await expect(
        saveExamAction(initialActionState, examForm(unknownExamId, questionBId)),
      ).rejects.toBe(nav.notFoundError);
    });
  });

  describe('studentA cannot access studentB attempt', () => {
    beforeAll(async () => {
      sessionCookieJar.clear();
      const token = await signSessionFor({ id: studentAId, sessionVersion: 0 });
      sessionCookieJar.setToken(token);
    });

    it('getStudentAttempt rejects other and unknown with same notFound', async () => {
      await expect(getStudentAttempt(attemptBId)).rejects.toBe(nav.notFoundError);
      await expect(getStudentAttempt(unknownAttemptId)).rejects.toBe(nav.notFoundError);
    });

    it('getStudentResult rejects other and unknown with same notFound', async () => {
      await expect(getStudentResult(attemptBId)).rejects.toBe(nav.notFoundError);
      await expect(getStudentResult(unknownAttemptId)).rejects.toBe(nav.notFoundError);
    });

    it('saveAnswerAction rejects other and unknown with same notFound', async () => {
      await expect(
        saveAnswerAction({
          attemptId: attemptBId,
          questionId: 'any',
          optionIds: ['any'],
          clientSeq: 1,
          clientId: 'client-owner',
        }),
      ).rejects.toBe(nav.notFoundError);
      await expect(
        saveAnswerAction({
          attemptId: unknownAttemptId,
          questionId: 'any',
          optionIds: ['any'],
          clientSeq: 1,
          clientId: 'client-owner',
        }),
      ).rejects.toBe(nav.notFoundError);
    });

    it('submitAttemptAction rejects other and unknown with same notFound', async () => {
      await expect(submitAttemptAction(attemptBId)).rejects.toBe(nav.notFoundError);
      await expect(submitAttemptAction(unknownAttemptId)).rejects.toBe(nav.notFoundError);
    });
  });
});
