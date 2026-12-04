'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { requireRole } from '@/features/auth/session';
import {
  AttemptStartError,
  finalizeAttempt,
  startAttempt,
} from '@/features/attempts/lib/attempt-service';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import { answerSchema, getFieldErrors } from '@/features/shared/validation';

export async function startAttemptAction(formData: FormData): Promise<void> {
  const session = await requireRole('STUDENT');
  const examId = formData.get('examId');
  if (typeof examId !== 'string' || !examId) notFound();

  let attemptId: string;
  try {
    const attempt = await startAttempt({ examId, studentId: session.id, now: new Date() });
    attemptId = attempt.id;
  } catch (error) {
    if (error instanceof AttemptStartError) notFound();
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    ) {
      const current = await getPrisma().attempt.findFirst({
        where: { examId, studentId: session.id, status: 'IN_PROGRESS' },
        select: { id: true },
      });
      if (!current) throw error;
      attemptId = current.id;
    } else {
      throw error;
    }
  }

  redirect(`/attempts/${attemptId}`);
}

export async function saveAnswerAction(input: unknown): Promise<ActionState> {
  const session = await requireRole('STUDENT');
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Câu trả lời không hợp lệ.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const result = await getPrisma().$transaction(
    async (transaction) => {
      const now = new Date();
      const attempt = await transaction.attempt.findFirst({
        where: { id: parsed.data.attemptId, studentId: session.id },
        include: {
          questions: { where: { id: parsed.data.questionId }, include: { options: true } },
        },
      });
      if (!attempt) notFound();
      if (attempt.status !== 'IN_PROGRESS') return 'terminal';
      if (attempt.expiresAt <= now) {
        await finalizeAttempt(transaction, attempt.id, 'EXPIRED', now);
        return 'terminal';
      }
      const active = await transaction.attempt.updateMany({
        where: {
          id: attempt.id,
          status: 'IN_PROGRESS',
          expiresAt: { gt: now },
        },
        data: { updatedAt: now },
      });
      if (!active.count) return 'terminal';

      const question = attempt.questions[0];
      if (!question) notFound();
      const optionIds = new Set(question.options.map((option) => option.id));
      if (
        parsed.data.optionIds.some((optionId) => !optionIds.has(optionId)) ||
        (question.type === 'SINGLE' && parsed.data.optionIds.length > 1)
      ) {
        return 'invalid';
      }
      await transaction.attemptAnswer.upsert({
        where: { attemptQuestionId: question.id },
        create: {
          attemptId: attempt.id,
          attemptQuestionId: question.id,
          selectedOptionIds: parsed.data.optionIds,
          savedAt: now,
        },
        update: { selectedOptionIds: parsed.data.optionIds, savedAt: now },
      });
      return 'saved';
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  if (result === 'terminal') {
    revalidatePath(`/attempts/${parsed.data.attemptId}/result`);
    return { ok: false, terminal: true, message: 'Bài làm đã kết thúc.', fieldErrors: {} };
  }
  if (result === 'invalid') {
    return { ok: false, message: 'Đáp án không hợp lệ.', fieldErrors: {} };
  }
  return { ok: true, message: 'Đã lưu.', fieldErrors: {} };
}

export async function submitAttemptAction(attemptId: string): Promise<ActionState> {
  const session = await requireRole('STUDENT');
  const status = await getPrisma().$transaction(
    async (transaction) => {
      const now = new Date();
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId: session.id },
        select: { id: true, status: true },
      });
      if (!attempt) notFound();
      if (attempt.status !== 'IN_PROGRESS') return attempt.status;
      return finalizeAttempt(transaction, attempt.id, 'SUBMITTED', now);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!status) notFound();
  revalidatePath(`/attempts/${attemptId}/result`);
  return { ok: true, terminal: true, message: 'Bài làm đã được nộp.', fieldErrors: {} };
}
