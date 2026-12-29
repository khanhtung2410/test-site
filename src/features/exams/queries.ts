import 'server-only';
import { notFound } from 'next/navigation';
import type { QuestionType } from '@/constants/statuses';
import { Prisma } from '@/generated/prisma/client';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';
import { expireDueAttemptsForExam } from '@/features/attempts/lib/attempt-service';
import { getExamAvailabilityStatus } from '@/features/exams/lib/exam-status';
import {
  buildQuestionStats,
  type AttemptSummary,
  type ExamQuestionStats,
  type OptionGroupRow,
  type QuestionGroupRow,
} from '@/features/exams/lib/question-stats';

/**
 * Dấu vân tay nội dung của một câu snapshot: câu + tập phương án đã sắp xếp
 * theo nội dung và đúng/sai, không phụ thuộc thứ tự trộn hay `sourceOptionId`.
 * Dùng chung cho cả hai truy vấn để khóa phiên bản luôn khớp nhau.
 */
const questionFingerprint = Prisma.sql`md5(
  jsonb_build_array(
    aq.text,
    aq.type::text,
    aq.points,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_array(fo.text, fo."isCorrect")
          ORDER BY fo.text, fo."isCorrect"
        )
        FROM "AttemptOption" fo
        WHERE fo."attemptQuestionId" = aq.id
      ),
      '[]'::jsonb
    )
  )::text
)`;

type QuestionStatsQueryRow = {
  terminal: number;
  submitted: number;
  expired: number;
  students: number;
  sourceQuestionId: string | null;
  fingerprint: string | null;
  text: string | null;
  type: QuestionType | null;
  points: number | null;
  examOrder: number | null;
  attempts: number | null;
  correct: number | null;
  blank: number | null;
  latestAt: string | null;
};

type OptionStatsQueryRow = {
  sourceQuestionId: string | null;
  fingerprint: string;
  sourceOptionId: string | null;
  text: string;
  isCorrect: boolean;
  picks: number;
};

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

export async function getTeacherExamQuestionStats(examId: string): Promise<ExamQuestionStats> {
  const session = await requireRole('TEACHER');
  const examAccess = await getPrisma().exam.findFirst({
    where: { id: examId, authorId: session.id },
    select: { id: true },
  });
  if (!examAccess) notFound();

  await expireDueAttemptsForExam(examId);

  const prisma = getPrisma();
  const [rows, optionRows] = await prisma.$transaction(
    [
      prisma.$queryRaw<QuestionStatsQueryRow[]>`
    WITH terminal AS (
      SELECT
        a.id,
        a."studentId",
        a.status,
        a."startedAt",
        a."expiresAt"
      FROM "Attempt" a
      WHERE a."examId" = ${examId}
        AND a.status IN ('SUBMITTED', 'EXPIRED')
    ),
    summary AS (
      SELECT
        count(*)::int AS terminal,
        count(*) FILTER (WHERE status = 'SUBMITTED')::int AS submitted,
        count(*) FILTER (WHERE status = 'EXPIRED')::int AS expired,
        count(DISTINCT "studentId")::int AS students
      FROM terminal
    ),
    snapshots AS MATERIALIZED (
      SELECT
        aq.id,
        aq."sourceQuestionId",
        aq.text,
        aq.type::text AS type,
        aq.points,
        aq."isCorrect",
        t."startedAt",
        ${questionFingerprint} AS fingerprint,
        EXISTS (
          SELECT 1
          FROM "AttemptAnswer" va
          JOIN "AttemptOption" vo
            ON vo."attemptQuestionId" = va."attemptQuestionId"
           AND vo.id = ANY(va."selectedOptionIds")
          WHERE va."attemptQuestionId" = aq.id
            AND va."savedAt" < t."expiresAt"
        ) AS answered
      FROM terminal t
      JOIN "AttemptQuestion" aq ON aq."attemptId" = t.id
    ),
    grouped AS (
      SELECT
        s."sourceQuestionId",
        s.fingerprint,
        min(s.text) AS text,
        min(s.type) AS type,
        min(s.points) AS points,
        min(eq."sortOrder") AS "examOrder",
        count(*)::int AS attempts,
        count(*) FILTER (WHERE s."isCorrect" = true)::int AS correct,
        count(*) FILTER (WHERE NOT s.answered)::int AS blank,
        to_char(max(s."startedAt"), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "latestAt"
      FROM snapshots s
      LEFT JOIN "ExamQuestion" eq
        ON eq."examId" = ${examId}
       AND eq."questionId" = s."sourceQuestionId"
      GROUP BY s."sourceQuestionId", s.fingerprint
    )
    SELECT
      summary.terminal,
      summary.submitted,
      summary.expired,
      summary.students,
      grouped."sourceQuestionId",
      grouped.fingerprint,
      grouped.text,
      grouped.type,
      grouped.points,
      grouped."examOrder",
      grouped.attempts,
      grouped.correct,
      grouped.blank,
      grouped."latestAt"
    FROM summary
    LEFT JOIN grouped ON true
    ORDER BY grouped."examOrder" NULLS LAST, grouped.text NULLS LAST, grouped.fingerprint NULLS LAST
  `,
      prisma.$queryRaw<OptionStatsQueryRow[]>`
    WITH terminal AS (
      SELECT a.id, a."expiresAt"
      FROM "Attempt" a
      WHERE a."examId" = ${examId}
        AND a.status IN ('SUBMITTED', 'EXPIRED')
    ),
    snapshots AS MATERIALIZED (
      SELECT
        aq.id,
        aq."sourceQuestionId",
        t."expiresAt",
        ${questionFingerprint} AS fingerprint
      FROM terminal t
      JOIN "AttemptQuestion" aq ON aq."attemptId" = t.id
    )
    SELECT
      s."sourceQuestionId",
      s.fingerprint,
      o."sourceOptionId",
      o.text,
      o."isCorrect",
      count(o.id) FILTER (
        WHERE o.id = ANY(va."selectedOptionIds")
      )::int AS picks
    FROM snapshots s
    JOIN "AttemptOption" o ON o."attemptQuestionId" = s.id
    LEFT JOIN "AttemptAnswer" va
      ON va."attemptQuestionId" = s.id
     AND va."savedAt" < s."expiresAt"
    GROUP BY
      s."sourceQuestionId",
      s.fingerprint,
      o."sourceOptionId",
      o.text,
      o."isCorrect"
    ORDER BY s.fingerprint, o.text, o."isCorrect"
  `,
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  const first = rows[0];
  const summary: AttemptSummary = {
    terminal: first?.terminal ?? 0,
    submitted: first?.submitted ?? 0,
    expired: first?.expired ?? 0,
    students: first?.students ?? 0,
  };

  const questions: QuestionGroupRow[] = [];
  for (const row of rows) {
    if (
      row.fingerprint === null ||
      row.text === null ||
      row.type === null ||
      row.points === null ||
      row.attempts === null ||
      row.correct === null ||
      row.blank === null ||
      row.latestAt === null
    ) {
      continue;
    }
    questions.push({
      sourceQuestionId: row.sourceQuestionId,
      fingerprint: row.fingerprint,
      text: row.text,
      type: row.type,
      points: row.points,
      examOrder: row.examOrder,
      attempts: row.attempts,
      correct: row.correct,
      blank: row.blank,
      latestAt: row.latestAt,
    });
  }

  const options: OptionGroupRow[] = optionRows.map((row) => ({
    sourceQuestionId: row.sourceQuestionId,
    fingerprint: row.fingerprint,
    sourceOptionId: row.sourceOptionId,
    text: row.text,
    isCorrect: row.isCorrect,
    picks: row.picks,
  }));

  return buildQuestionStats({ summary, questions, options });
}
