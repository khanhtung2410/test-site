import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import type { Attempt, AttemptQuestion, Result, StudentExam } from '@/features/shared/domain/types';
import { getPrisma } from '@/features/shared/db';
import {
  ATTEMPT_TRANSACTION_OPTIONS,
  expireDueAttemptsForStudent,
  finalizeAttempt,
  runSerializable,
} from '@/features/attempts/lib/attempt-service';
import { canReviewAttempt } from '@/features/attempts/lib/attempt-time';
import { isExamVisibleToStudent } from '@/features/exams/lib/exam-visibility';

export async function listStudentExams(): Promise<StudentExam[]> {
  const session = await requireRole('STUDENT');
  const now = new Date();
  await expireDueAttemptsForStudent(session.id);
  const memberships = await getPrisma().classMember.findMany({
    where: { studentId: session.id },
    select: { classId: true },
  });
  const studentClassIds = memberships.map((item) => item.classId);
  const exams = await getPrisma().exam.findMany({
    where: { hiddenFromStudents: false },
    include: {
      questions: { select: { question: { select: { points: true } } } },
      classes: { select: { classId: true } },
      attempts: {
        where: { studentId: session.id },
        orderBy: { attemptNumber: 'desc' },
        select: { id: true, status: true, attemptNumber: true },
      },
    },
    orderBy: [{ opensAt: 'desc' }, { title: 'asc' }],
  });

  return exams
    .filter(
      (exam) =>
        exam.attempts.some((attempt) => attempt.status === 'IN_PROGRESS') ||
        isExamVisibleToStudent(
          exam.classes.map((item) => item.classId),
          studentClassIds,
        ),
    )
    .map((exam) => {
      const activeAttempt = exam.attempts.find((attempt) => attempt.status === 'IN_PROGRESS');
      const latestAttempt = exam.attempts[0] ?? null;
      return {
        id: exam.id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        questionCount: exam.questions.length,
        maxScore: exam.questions.reduce((total, item) => total + item.question.points, 0),
        maxAttempts: exam.maxAttempts,
        attemptsUsed: exam.attempts.length,
        activeAttemptId: activeAttempt?.id ?? null,
        latestAttemptId: latestAttempt?.id ?? null,
        latestAttemptStatus: latestAttempt?.status ?? null,
        openAt: exam.opensAt.toISOString(),
        closeAt: exam.closesAt.toISOString(),
        status:
          exam.opensAt > now
            ? ('upcoming' as const)
            : now < exam.closesAt
              ? ('open' as const)
              : ('closed' as const),
        windowClosesAt: exam.closesAt.toISOString(),
        serverNow: now.toISOString(),
        allowReview: exam.allowReview,
      };
    });
}

export async function listStudentResults() {
  const session = await requireRole('STUDENT');
  await expireDueAttemptsForStudent(session.id);
  const attempts = await getPrisma().attempt.findMany({
    where: { studentId: session.id, status: { in: ['SUBMITTED', 'EXPIRED'] } },
    include: { exam: { select: { title: true } } },
    orderBy: { submittedAt: 'desc' },
  });
  return attempts.map((attempt) => ({
    id: attempt.id,
    examTitle: attempt.exam.title,
    status: attempt.status,
    score: attempt.score,
    maxScore: attempt.maxScore,
    submittedAt: attempt.submittedAt?.toISOString() ?? null,
  }));
}

export async function getStudentAttempt(
  attemptId: string,
): Promise<{ attempt: Attempt; questions: AttemptQuestion[] }> {
  const session = await requireRole('STUDENT');
  const attempt = await getPrisma().attempt.findFirst({
    where: { id: attemptId, studentId: session.id },
    include: {
      exam: { select: { title: true } },
      questions: { orderBy: { sortOrder: 'asc' }, include: { options: true } },
      answers: true,
    },
  });
  if (!attempt) notFound();

  if (attempt.status !== 'IN_PROGRESS') redirect(`/attempts/${attempt.id}/result`);
  const now = new Date();
  if (attempt.expiresAt <= now) {
    await runSerializable(() =>
      getPrisma().$transaction(
        (transaction) => finalizeAttempt(transaction, attempt.id, 'EXPIRED', now),
        ATTEMPT_TRANSACTION_OPTIONS,
      ),
    );
    redirect(`/attempts/${attempt.id}/result`);
  }

  const answers: Record<string, string[]> = {};
  const savedAt: Record<string, string> = {};
  for (const answer of attempt.answers) {
    answers[answer.attemptQuestionId] = answer.selectedOptionIds;
    savedAt[answer.attemptQuestionId] = answer.savedAt.toISOString();
  }
  return {
    attempt: {
      id: attempt.id,
      examId: attempt.examId,
      examTitle: attempt.exam.title,
      status: attempt.status,
      expiresAt: attempt.expiresAt.toISOString(),
      serverNow: now.toISOString(),
      currentQuestionIndex: 0,
      lastClientSeq: attempt.answers.reduce((max, answer) => Math.max(max, answer.clientSeq), 0),
      answers,
      savedAt,
    },
    questions: attempt.questions.map((question, index) => ({
      id: question.id,
      index: index + 1,
      type: question.type === 'SINGLE' ? ('single' as const) : ('multiple' as const),
      prompt: question.text,
      points: question.points,
      options: question.options
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((option) => ({ id: option.id, label: option.text })),
    })),
  };
}

export async function getStudentResult(attemptId: string): Promise<Result> {
  const session = await requireRole('STUDENT');
  const now = new Date();
  const expired = await getPrisma().attempt.findFirst({
    where: {
      id: attemptId,
      studentId: session.id,
      status: 'IN_PROGRESS',
      expiresAt: { lte: now },
    },
    select: { id: true },
  });
  if (expired) {
    await runSerializable(() =>
      getPrisma().$transaction(
        (transaction) => finalizeAttempt(transaction, expired.id, 'EXPIRED', now),
        ATTEMPT_TRANSACTION_OPTIONS,
      ),
    );
  }
  const attempt = await getPrisma().attempt.findFirst({
    where: { id: attemptId, studentId: session.id },
    include: {
      exam: { select: { title: true, closesAt: true } },
      questions: { orderBy: { sortOrder: 'asc' }, include: { options: true, answer: true } },
    },
  });
  if (!attempt || attempt.status === 'IN_PROGRESS') notFound();

  // D-03-01: answers stay locked while any attempt on this exam can still save.
  const live = await getPrisma().attempt.aggregate({
    where: { examId: attempt.examId, status: 'IN_PROGRESS', expiresAt: { gt: now } },
    _max: { expiresAt: true },
  });
  const revealAt = new Date(
    Math.max(attempt.exam.closesAt.getTime(), live._max.expiresAt?.getTime() ?? 0),
  );
  const canReviewAnswers = canReviewAttempt(attempt.allowReview, revealAt, now);
  const breakdown = canReviewAnswers
    ? attempt.questions.map((question) => ({
        questionId: question.id,
        prompt: question.text,
        chosen: question.options
          .filter((option) => question.answer?.selectedOptionIds.includes(option.id))
          .map((option) => option.text),
        correctAnswers: question.options
          .filter((option) => option.isCorrect)
          .map((option) => option.text),
        correct: question.isCorrect ?? false,
        awarded: question.awardedPoints ?? 0,
      }))
    : [];
  const correctCount = canReviewAnswers
    ? attempt.questions.filter((question) => question.isCorrect).length
    : null;

  return {
    attemptId: attempt.id,
    status: attempt.status,
    examTitle: attempt.exam.title,
    score: attempt.score ?? 0,
    maxScore: attempt.maxScore,
    submittedAt: (attempt.submittedAt ?? attempt.expiresAt).toISOString(),
    correctCount,
    wrongCount: correctCount === null ? null : attempt.questions.length - correctCount,
    durationSeconds: Math.max(
      0,
      Math.floor(
        ((attempt.submittedAt ?? attempt.expiresAt).getTime() - attempt.startedAt.getTime()) / 1000,
      ),
    ),
    revealAt: revealAt.toISOString(),
    breakdown,
    canReviewAnswers,
  };
}
