import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import type { AttemptStatus } from '@/constants/statuses';
import { getAttemptExpiresAt } from '@/features/attempts/lib/attempt-time';
import { scoreAttempt } from '@/features/scoring/score-attempt';
import { randomBytes } from 'node:crypto';
import { shuffle } from '@/features/attempts/lib/shuffle';
import { getPrisma } from '@/features/shared/db';

export async function startAttempt({
  examId,
  studentId,
  now,
}: {
  examId: string;
  studentId: string;
  now: Date;
}) {
  const time = now;
  return await getPrisma().$transaction(
    async (transaction) => {
      const exam = await transaction.exam.findUnique({
        where: { id: examId },
        include: {
          questions: {
            orderBy: { sortOrder: 'asc' },
            include: { question: { include: { options: true } } },
          },
          attempts: {
            where: { studentId, status: 'IN_PROGRESS' },
            select: { id: true, expiresAt: true },
            take: 1,
          },
        },
      });

      if (!exam) {
        throw new Error('Exam not found');
      }

      const examOpens = exam.opensAt;
      const examCloses = exam.closesAt;
      if (examOpens.getTime() > time.getTime() || examCloses.getTime() <= time.getTime()) {
        throw new Error('Exam not open for start');
      }

      const current = exam.attempts[0];
      if (current && current.expiresAt > time) {
        const fresh = await transaction.attempt.findUnique({
          where: { id: current.id },
          include: {
            questions: {
              include: { options: true },
            },
          },
        });
        return fresh as Prisma.AttemptGetPayload<{
          include: { questions: { include: { options: true } } };
        }>;
      }

      if (current) {
        await transaction.attempt.updateMany({
          where: { id: current.id, status: 'IN_PROGRESS' },
          data: { status: 'EXPIRED', submittedAt: current.expiresAt },
        });
      }

      const count = await transaction.attempt.count({
        where: { examId, studentId },
      });
      if (count >= exam.maxAttempts) {
        throw new Error('Maximum attempts exceeded');
      }

      const startedAt = time;
      const windowClosesAt = exam.closesAt;
      const durationSeconds = exam.durationMinutes * 60;
      const expiresAt = getAttemptExpiresAt(startedAt, exam.durationMinutes, windowClosesAt);

      const seed = randomBytes(16).toString('hex');

      const attempt = await transaction.attempt.create({
        data: {
          examId,
          studentId,
          attemptNumber: count + 1,
          seed,
          allowReview: exam.allowReview,
          startedAt,
          expiresAt,
          maxScore:
            exam.questions.reduce(
              (total, item) => total + item.question.points,
              0,
            ) || 0,
          durationSeconds,
          extraSeconds: 0,
          windowClosesAt,
        },
        include: {
          questions: {
            include: { options: true },
          },
        },
      });

      return attempt as Prisma.AttemptGetPayload<{
        include: { questions: { include: { options: true } } };
      }>;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function expireDueAttemptsForStudent(
  studentId: string,
  now: Date,
) {
  const nowStr = now.toISOString();
  const sql =
    'UPDATE "Attempt" SET status = ' +
    "'EXPIRED'" +
    ', "submittedAt" = "expiresAt" WHERE "studentId" = ' +
    "'" +
    studentId.replace(/'/g, "''") +
    "'" +
    ' AND status = ' +
    "'IN_PROGRESS'" +
    ' AND "expiresAt" <= clock_timestamp()';
  return await getPrisma().$executeRawUnsafe(sql);
}

export async function finalizeAttempt(
  transaction: Prisma.TransactionClient,
  attemptId: string,
  status: Extract<AttemptStatus, 'SUBMITTED' | 'EXPIRED'>,
  now: Date,
) {
  const attempt = await transaction.attempt.findUnique({
    where: { id: attemptId },
    include: {
      questions: { include: { options: true } },
      answers: true,
    },
  });
  if (!attempt) return null;
  if (attempt.status !== 'IN_PROGRESS') return attempt.status;

  const finalStatus =
    status === 'EXPIRED' ? 'EXPIRED' : attempt.expiresAt <= now ? 'EXPIRED' : status;

  const answerMap: Record<string, string[]> = {};
  for (const answer of attempt.answers) {
    if (answer.savedAt < attempt.expiresAt) {
      answerMap[answer.attemptQuestionId] = answer.selectedOptionIds;
    }
  }

  const scored = scoreAttempt(
    attempt.questions.map((question) => ({
      id: question.id,
      type: question.type,
      points: question.points,
      correctOptionIds: question.options
        .filter((option) => option.isCorrect)
        .map((option) => option.id),
    })),
    answerMap,
  );

  const submittedAtValue = status === 'EXPIRED' ? attempt.expiresAt : now;

  const transitioned = await transaction.attempt.updateMany({
    where: { id: attemptId, status: 'IN_PROGRESS' },
    data: { status: finalStatus, submittedAt: submittedAtValue, score: scored.score },
  });
  if (!transitioned.count) {
    const current = await transaction.attempt.findUnique({
      where: { id: attemptId },
      select: { status: true },
    });
    return current?.status ?? null;
  }

  await Promise.all(
    attempt.questions.map((question) =>
      transaction.attemptQuestion.update({
        where: { id: question.id },
        data: {
          isCorrect: scored.perQuestion.get(question.id) ?? false,
          awardedPoints: scored.perQuestion.get(question.id) ? question.points : 0,
        },
      }),
    ),
  );
  return finalStatus;
}