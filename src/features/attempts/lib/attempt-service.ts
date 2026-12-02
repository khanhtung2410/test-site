import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { AttemptStatus } from '@/constants/statuses';
import { scoreAttempt } from '@/features/scoring/score-attempt';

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

  const finalStatus = attempt.expiresAt <= now ? 'EXPIRED' : status;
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

  const transitioned = await transaction.attempt.updateMany({
    where: { id: attemptId, status: 'IN_PROGRESS' },
    data: { status: finalStatus, submittedAt: now, score: scored.score },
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
