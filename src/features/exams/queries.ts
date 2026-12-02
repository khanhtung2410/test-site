import 'server-only';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';
import { finalizeAttempt } from '@/features/attempts/lib/attempt-service';
import { getExamAvailabilityStatus } from '@/features/exams/lib/exam-status';

export async function listTeacherExams() {
  const session = await requireRole('TEACHER');
  const now = new Date();
  const exams = await getPrisma().exam.findMany({
    where: { authorId: session.id },
    include: { questions: { orderBy: { sortOrder: 'asc' }, include: { question: true } } },
    orderBy: { updatedAt: 'desc' },
  });

  return exams.map((exam) => ({
    id: exam.id,
    title: exam.title,
    durationMinutes: exam.durationMinutes,
    maxScore: exam.questions.reduce((total, item) => total + item.question.points, 0),
    opensAt: exam.opensAt.toISOString(),
    closesAt: exam.closesAt.toISOString(),
    allowReview: exam.allowReview,
    status: getExamAvailabilityStatus(exam.opensAt, exam.closesAt, now),
    questionIds: exam.questions.map((item) => item.questionId),
  }));
}

export async function getTeacherExam(examId: string) {
  const session = await requireRole('TEACHER');
  const now = new Date();
  const exam = await getPrisma().exam.findFirst({
    where: { id: examId, authorId: session.id },
    include: { questions: { orderBy: { sortOrder: 'asc' }, include: { question: true } } },
  });
  if (!exam) notFound();

  return {
    id: exam.id,
    title: exam.title,
    durationMinutes: exam.durationMinutes,
    maxAttempts: exam.maxAttempts,
    maxScore: exam.questions.reduce((total, item) => total + item.question.points, 0),
    opensAt: exam.opensAt.toISOString(),
    closesAt: exam.closesAt.toISOString(),
    allowReview: exam.allowReview,
    status: getExamAvailabilityStatus(exam.opensAt, exam.closesAt, now),
    questionIds: exam.questions.map((item) => item.questionId),
    questions: exam.questions.map((item) => ({
      id: item.question.id,
      prompt: item.question.text,
      type: item.question.type,
      points: item.question.points,
      tags: [],
      options: [],
      archived: Boolean(item.question.archivedAt),
    })),
  };
}

export async function getTeacherExamResults(examId: string) {
  const session = await requireRole('TEACHER');
  const examAccess = await getPrisma().exam.findFirst({
    where: { id: examId, authorId: session.id },
    select: { id: true },
  });
  if (!examAccess) notFound();

  const now = new Date();
  const expired = await getPrisma().attempt.findMany({
    where: { examId, status: 'IN_PROGRESS', expiresAt: { lte: now } },
    select: { id: true },
  });
  if (expired.length) {
    await getPrisma().$transaction(async (transaction) => {
      for (const attempt of expired) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
      }
    });
  }

  const exam = await getPrisma().exam.findFirst({
    where: { id: examId, authorId: session.id },
    select: {
      title: true,
      attempts: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          score: true,
          submittedAt: true,
          student: { select: { name: true } },
        },
      },
    },
  });
  if (!exam) notFound();

  return {
    examTitle: exam.title,
    rows: exam.attempts.map((attempt) => ({
      id: attempt.id,
      studentName: attempt.student.name,
      status: attempt.status,
      score: attempt.score,
      submittedAt: attempt.submittedAt?.toISOString() ?? '',
    })),
  };
}
