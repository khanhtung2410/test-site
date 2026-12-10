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

const SERIALIZABLE_ATTEMPTS = 5;
const SERIALIZABLE_BACKOFF_MS = 20;

/**
 * Giao dịch của luồng làm bài rất ngắn, nhưng máy CI chạy nhiều worker có thể giữ
 * kết nối hoặc hàng khóa lâu hơn hạn mặc định 5 giây của Prisma. Nới hạn để một
 * lần chốt lượt không biến thành lỗi P2028; quyền quyết định trạng thái vẫn ở server.
 */
export const ATTEMPT_TRANSACTION_OPTIONS = {
  timeout: 20_000,
  maxWait: 10_000,
} as const;

export const ATTEMPT_SERIALIZABLE_OPTIONS = {
  ...ATTEMPT_TRANSACTION_OPTIONS,
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;

function isRetryableConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return true;
  if (!(error instanceof Error)) return false;
  const candidate = error as Error & {
    originalCode?: string;
    kind?: string;
    cause?: { originalCode?: string; kind?: string };
  };
  const code = candidate.originalCode ?? candidate.cause?.originalCode;
  const kind = candidate.kind ?? candidate.cause?.kind;
  return code === '40001' || kind === 'TransactionWriteConflict';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * PostgreSQL hủy giao dịch Serializable bằng P2034 khi có ghi đồng thời.
 * Thử lại toàn bộ giao dịch với backoff để thao tác của học viên không bị mất (K4).
 */
export async function runSerializable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isRetryableConflict(error) || attempt >= SERIALIZABLE_ATTEMPTS) throw error;
      const backoff = SERIALIZABLE_BACKOFF_MS * 2 ** (attempt - 1) * (1 + Math.random());
      await wait(backoff);
    }
  }
}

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
  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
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
    }, ATTEMPT_SERIALIZABLE_OPTIONS),
  );
}

async function expireDueAttempts(where: Prisma.AttemptWhereInput, now: Date): Promise<number> {
  const due = await getPrisma().attempt.findMany({
    where: { ...where, status: 'IN_PROGRESS', expiresAt: { lte: now } },
    select: { id: true },
  });
  if (!due.length) return 0;

  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      let expired = 0;
      for (const attempt of due) {
        const status = await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        if (status === 'EXPIRED') expired += 1;
      }
      return expired;
    }, ATTEMPT_TRANSACTION_OPTIONS),
  );
}

export async function expireDueAttemptsForStudent(studentId: string, now: Date) {
  return expireDueAttempts({ studentId }, now);
}

export async function expireDueAttemptsForExam(examId: string, now: Date) {
  return expireDueAttempts({ examId }, now);
}

export type SaveAnswerResult =
  | { status: 'saved' }
  | { status: 'stale'; currentOptionIds: string[] }
  | { status: 'terminal' }
  | { status: 'invalid' }
  | { status: 'not-found' };

export async function saveAnswer({
  attemptId,
  studentId,
  questionId,
  optionIds,
  clientSeq,
  clientId,
  now,
}: {
  attemptId: string;
  studentId: string;
  questionId: string;
  optionIds: string[];
  clientSeq: number;
  clientId: string;
  now: Date;
}): Promise<SaveAnswerResult> {
  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId },
        select: { id: true, status: true, expiresAt: true },
      });
      if (!attempt) return { status: 'not-found' };
      if (attempt.status !== 'IN_PROGRESS') return { status: 'terminal' };
      if (attempt.expiresAt <= now) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        return { status: 'terminal' };
      }

      const active = await transaction.attempt.updateMany({
        where: { id: attempt.id, status: 'IN_PROGRESS', expiresAt: { gt: now } },
        data: { updatedAt: now },
      });
      if (!active.count) return { status: 'terminal' };

      const question = await transaction.attemptQuestion.findFirst({
        where: { id: questionId, attemptId: attempt.id },
        include: { options: { select: { id: true } } },
      });
      if (!question) return { status: 'invalid' };

      const allowed = new Set(question.options.map((option) => option.id));
      if (
        optionIds.some((optionId) => !allowed.has(optionId)) ||
        (question.type === 'SINGLE' && optionIds.length > 1)
      ) {
        return { status: 'invalid' };
      }

      const existing = await transaction.attemptAnswer.findUnique({
        where: { attemptQuestionId: question.id },
        select: { clientSeq: true, clientId: true, selectedOptionIds: true },
      });
      if (existing && existing.clientId === clientId && existing.clientSeq > clientSeq) {
        return { status: 'stale', currentOptionIds: existing.selectedOptionIds };
      }

      await transaction.attemptAnswer.upsert({
        where: { attemptQuestionId: question.id },
        create: {
          attemptId: attempt.id,
          attemptQuestionId: question.id,
          selectedOptionIds: optionIds,
          savedAt: now,
          clientSeq,
          clientId,
        },
        update: { selectedOptionIds: optionIds, savedAt: now, clientSeq, clientId },
      });
      return { status: 'saved' };
    }, ATTEMPT_SERIALIZABLE_OPTIONS),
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
