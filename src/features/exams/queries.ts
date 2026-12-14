import 'server-only';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';
import { expireDueAttemptsForExam } from '@/features/attempts/lib/attempt-service';
import { getExamAvailabilityStatus } from '@/features/exams/lib/exam-status';

export async function listTeacherExams() {
  const session = await requireRole('TEACHER');
  const now = new Date();
  const exams = await getPrisma().exam.findMany({
    where: { authorId: session.id },
    include: {
      questions: { orderBy: { sortOrder: 'asc' }, include: { question: true } },
      classes: { select: { classId: true } },
    },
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
    classIds: exam.classes.map((item) => item.classId),
  }));
}

export async function getTeacherExam(examId: string) {
  const session = await requireRole('TEACHER');
  const now = new Date();
  const exam = await getPrisma().exam.findFirst({
    where: { id: examId, authorId: session.id },
    include: {
      questions: { orderBy: { sortOrder: 'asc' }, include: { question: true } },
      classes: {
        select: { classId: true, class: { select: { name: true } } },
        orderBy: { class: { name: 'asc' } },
      },
    },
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
    classIds: exam.classes.map((item) => item.classId),
    classes: exam.classes.map((item) => ({ id: item.classId, name: item.class.name })),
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

  await expireDueAttemptsForExam(examId);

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
