import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import type { AttemptStatus } from '@/constants/statuses';
import { getAttemptExpiresAt } from '@/features/attempts/lib/attempt-time';
import { scoreAttempt } from '@/features/scoring/score-attempt';
import { randomBytes } from 'node:crypto';
import { shuffle } from '@/features/attempts/lib/shuffle';
import { getPrisma } from '@/features/shared/db';

export type AttemptStartErrorCode = 'NOT_FOUND' | 'NOT_OPEN' | 'CLOSED' | 'NO_ATTEMPTS';

export class AttemptStartError extends Error {
  readonly code: AttemptStartErrorCode;

  constructor(code: AttemptStartErrorCode) {
    super(`Attempt start failed: ${code}`);
    this.name = 'AttemptStartError';
    this.code = code;
  }
}

type AttemptWithSnapshot = Prisma.AttemptGetPayload<{
  include: { questions: { include: { options: true } } };
}>;

async function findAttemptWithSnapshot(
  transaction: Prisma.TransactionClient,
  attemptId: string,
): Promise<AttemptWithSnapshot> {
  const attempt = await transaction.attempt.findUnique({
    where: { id: attemptId },
    include: { questions: { include: { options: true } } },
  });
  if (!attempt) throw new AttemptStartError('NOT_FOUND');
  return attempt;
}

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

      if (!exam) throw new AttemptStartError('NOT_FOUND');
      if (exam.closesAt <= time) throw new AttemptStartError('CLOSED');
      if (exam.opensAt > time) throw new AttemptStartError('NOT_OPEN');

      const current = exam.attempts[0];
      if (current && current.expiresAt > time) {
        return await findAttemptWithSnapshot(transaction, current.id);
      }

      if (current) await finalizeAttempt(transaction, current.id, 'EXPIRED', time);

      const count = await transaction.attempt.count({
        where: { examId, studentId },
      });
      if (count >= exam.maxAttempts) {
        if (current) return await findAttemptWithSnapshot(transaction, current.id);
        throw new AttemptStartError('NO_ATTEMPTS');
      }
      if (exam.questions.length === 0) throw new AttemptStartError('NO_ATTEMPTS');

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
          maxScore: exam.questions.reduce((total, item) => total + item.question.points, 0) || 0,
          durationSeconds,
          extraSeconds: 0,
          windowClosesAt,
          questions: {
            create: shuffle(exam.questions, seed, 'questions').map((item, index) => ({
              sourceQuestionId: item.questionId,
              text: item.question.text,
              type: item.question.type,
              points: item.question.points,
              sortOrder: index,
              options: {
                create: shuffle(item.question.options, seed, item.questionId).map(
                  (option, optionIndex) => ({
                    sourceOptionId: option.id,
                    text: option.text,
                    isCorrect: option.isCorrect,
                    sortOrder: optionIndex,
                  }),
                ),
              },
            })),
          },
        },
        include: {
          questions: {
            include: { options: true },
          },
        },
      });

      return attempt as AttemptWithSnapshot;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function expireDueAttemptsForStudent(studentId: string, now: Date) {
  const due = await getPrisma().attempt.findMany({
    where: { studentId, status: 'IN_PROGRESS', expiresAt: { lte: now } },
    select: { id: true },
  });
  if (!due.length) return 0;

  return await getPrisma().$transaction(async (transaction) => {
    let expired = 0;
    for (const attempt of due) {
      const status = await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
      if (status === 'EXPIRED') expired += 1;
    }
    return expired;
  });
}

export type SaveAnswerResult = 'saved' | 'stale' | 'terminal' | 'invalid' | 'not-found';

export async function saveAnswer({
  attemptId,
  studentId,
  questionId,
  optionIds,
  clientSeq,
  now,
}: {
  attemptId: string;
  studentId: string;
  questionId: string;
  optionIds: string[];
  clientSeq: number;
  now: Date;
}): Promise<SaveAnswerResult> {
  return await getPrisma().$transaction(
    async (transaction) => {
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId },
        select: { id: true, status: true, expiresAt: true },
      });
      if (!attempt) return 'not-found';
      if (attempt.status !== 'IN_PROGRESS') return 'terminal';
      if (attempt.expiresAt <= now) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        return 'terminal';
      }

      const active = await transaction.attempt.updateMany({
        where: { id: attempt.id, status: 'IN_PROGRESS', expiresAt: { gt: now } },
        data: { updatedAt: now },
      });
      if (!active.count) return 'terminal';

      const question = await transaction.attemptQuestion.findFirst({
        where: { id: questionId, attemptId: attempt.id },
        include: { options: { select: { id: true } } },
      });
      if (!question) return 'invalid';

      const allowed = new Set(question.options.map((option) => option.id));
      if (
        optionIds.some((optionId) => !allowed.has(optionId)) ||
        (question.type === 'SINGLE' && optionIds.length > 1)
      ) {
        return 'invalid';
      }

      const existing = await transaction.attemptAnswer.findUnique({
        where: { attemptQuestionId: question.id },
        select: { clientSeq: true },
      });
      if (existing && existing.clientSeq > clientSeq) return 'stale';

      await transaction.attemptAnswer.upsert({
        where: { attemptQuestionId: question.id },
        create: {
          attemptId: attempt.id,
          attemptQuestionId: question.id,
          selectedOptionIds: optionIds,
          savedAt: now,
          clientSeq,
        },
        update: { selectedOptionIds: optionIds, savedAt: now, clientSeq },
      });
      return 'saved';
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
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

  const submittedAtValue = finalStatus === 'EXPIRED' ? attempt.expiresAt : now;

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
