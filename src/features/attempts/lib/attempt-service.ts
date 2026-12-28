import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import type { AttemptStatus } from '@/constants/statuses';
import { getAttemptExpiresAt } from '@/features/attempts/lib/attempt-time';
import { scoreAttempt } from '@/features/scoring/score-attempt';
import { randomBytes } from 'node:crypto';
import { shuffle } from '@/features/attempts/lib/shuffle';
import { getPrisma } from '@/features/shared/db';
import { studentVisibleExamWhere } from '@/features/exams/lib/exam-visibility';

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
 * Server-side clock. Callers never pass a `Date` captured before the transaction:
 * the clock is evaluated inside the transaction callback so a retry after a
 * serialization conflict uses the time of the winning attempt (K2/K3).
 */
export type Clock = () => Date;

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

function hasSerializationConflict(value: unknown, depth = 0): boolean {
  if (depth > 4 || typeof value !== 'object' || value === null) return false;
  const candidate = value as { originalCode?: unknown; kind?: unknown; cause?: unknown };
  if (candidate.originalCode === '40001' || candidate.kind === 'TransactionWriteConflict')
    return true;
  return hasSerializationConflict(candidate.cause, depth + 1);
}

function isRetryableConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return true;
  if (!(error instanceof Error)) return false;
  const candidate = error as Error & {
    cause?: unknown;
    meta?: { driverAdapterError?: unknown };
  };
  return (
    hasSerializationConflict(candidate) ||
    hasSerializationConflict(candidate.meta?.driverAdapterError)
  );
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
  clock = () => new Date(),
  seed: seedOverride,
}: {
  examId: string;
  studentId: string;
  clock?: Clock;
  /** Chỉ dùng cho test xác định (K6); production không truyền giá trị này. */
  seed?: string;
}) {
  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const now = clock();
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

      const current = exam.attempts[0];
      if (current && current.expiresAt > now) {
        if (exam.hiddenFromStudents) throw new AttemptStartError('NOT_FOUND');
        return await findAttemptWithSnapshot(transaction, current.id);
      }

      if (current) await finalizeAttempt(transaction, current.id, 'EXPIRED', now);

      const visible = await transaction.exam.findFirst({
        where: { id: examId, ...studentVisibleExamWhere(studentId) },
        select: { id: true },
      });
      if (!visible) throw new AttemptStartError('NOT_FOUND');

      if (exam.closesAt <= now) throw new AttemptStartError('CLOSED');
      if (exam.opensAt > now) throw new AttemptStartError('NOT_OPEN');

      const count = await transaction.attempt.count({
        where: { examId, studentId },
      });
      if (count >= exam.maxAttempts) {
        if (current) return await findAttemptWithSnapshot(transaction, current.id);
        throw new AttemptStartError('NO_ATTEMPTS');
      }
      if (exam.questions.length === 0) throw new AttemptStartError('NO_ATTEMPTS');

      const startedAt = now;
      const windowClosesAt = exam.closesAt;
      const durationSeconds = exam.durationMinutes * 60;
      const expiresAt = getAttemptExpiresAt(startedAt, exam.durationMinutes, windowClosesAt);
      const seed = seedOverride ?? randomBytes(16).toString('hex');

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

async function expireDueAttempts(where: Prisma.AttemptWhereInput, clock: Clock): Promise<number> {
  const due = await getPrisma().attempt.findMany({
    where: { ...where, status: 'IN_PROGRESS', expiresAt: { lte: clock() } },
    select: { id: true },
  });
  if (!due.length) return 0;

  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const now = clock();
      let expired = 0;
      for (const attempt of due) {
        const status = await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        if (status === 'EXPIRED') expired += 1;
      }
      return expired;
    }, ATTEMPT_TRANSACTION_OPTIONS),
  );
}

export async function expireDueAttemptsForStudent(
  studentId: string,
  clock: Clock = () => new Date(),
) {
  return expireDueAttempts({ studentId }, clock);
}

export async function expireDueAttemptsForExam(examId: string, clock: Clock = () => new Date()) {
  return expireDueAttempts({ examId }, clock);
}

export type SaveAnswerResult =
  | { status: 'saved' }
  | { status: 'stale'; currentOptionIds: string[] }
  | { status: 'terminal' }
  | { status: 'invalid' }
  | { status: 'not-found' };

export async function submitAttempt({
  attemptId,
  studentId,
  clock = () => new Date(),
}: {
  attemptId: string;
  studentId: string;
  clock?: Clock;
}) {
  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const now = clock();
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId },
        select: {
          id: true,
          status: true,
          expiresAt: true,
          exam: { select: { hiddenFromStudents: true } },
        },
      });
      if (!attempt || !attempt.exam) return { status: 'not-found' as const };
      if (attempt.status !== 'IN_PROGRESS') return { status: attempt.status };
      if (attempt.expiresAt <= now) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        return { status: 'EXPIRED' as const };
      }
      if (attempt.exam.hiddenFromStudents) return { status: 'not-found' as const };
      return { status: await finalizeAttempt(transaction, attempt.id, 'SUBMITTED', now) };
    }, ATTEMPT_SERIALIZABLE_OPTIONS),
  );
}

export async function saveAnswer({
  attemptId,
  studentId,
  questionId,
  optionIds,
  clientSeq,
  clientId,
  clock = () => new Date(),
}: {
  attemptId: string;
  studentId: string;
  questionId: string;
  optionIds: string[];
  clientSeq: number;
  clientId: string;
  clock?: Clock;
}): Promise<SaveAnswerResult> {
  return await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const now = clock();
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId },
        select: {
          id: true,
          status: true,
          expiresAt: true,
          exam: { select: { hiddenFromStudents: true } },
        },
      });
      if (!attempt || !attempt.exam) return { status: 'not-found' };
      if (attempt.status !== 'IN_PROGRESS') return { status: 'terminal' };
      if (attempt.expiresAt <= now) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        return { status: 'terminal' };
      }
      if (attempt.exam.hiddenFromStudents) return { status: 'not-found' };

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
      if (existing && existing.clientSeq > clientSeq) {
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
  const priorAttempt = await transaction.attempt.findUnique({
    where: { id: attemptId },
    select: { expiresAt: true, status: true },
  });
  if (!priorAttempt) return null;
  if (priorAttempt.status !== 'IN_PROGRESS') return priorAttempt.status;

  const finalStatus =
    status === 'EXPIRED' ? 'EXPIRED' : priorAttempt.expiresAt <= now ? 'EXPIRED' : status;

  const submittedAtValue = finalStatus === 'EXPIRED' ? priorAttempt.expiresAt : now;

  const locked = await transaction.attempt.updateMany({
    where: { id: attemptId, status: 'IN_PROGRESS' },
    data: { status: finalStatus, submittedAt: submittedAtValue },
  });
  if (!locked.count) {
    const current = await transaction.attempt.findUnique({
      where: { id: attemptId },
      select: { status: true },
    });
    return current?.status ?? null;
  }

  const attempt = await transaction.attempt.findUnique({
    where: { id: attemptId },
    include: {
      questions: { include: { options: true } },
      answers: true,
    },
  });
  if (!attempt) return null;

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

  // The status transition above (`locked.count === 1`) already proves this
  // transaction owns the IN_PROGRESS -> final transition, so writing the score
  // by id is safe and idempotent. Guarding on `status: 'IN_PROGRESS'` here would
  // never match because status was already changed, leaving `score` null.
  await transaction.attempt.update({
    where: { id: attemptId },
    data: { score: scored.score },
  });
  return finalStatus;
}
