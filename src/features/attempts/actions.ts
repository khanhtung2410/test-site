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
import type { AttemptStartErrorCode } from '@/features/attempts/lib/attempt-service';
import { initialActionState } from '@/features/shared/action-state';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import { toActionState } from '@/features/shared/errors';
import { answerSchema, getFieldErrors } from '@/features/shared/validation';

const START_FAILURE_MESSAGE: Record<Exclude<AttemptStartErrorCode, 'NOT_FOUND'>, string> = {
  NOT_OPEN: 'Đề chưa mở, vui lòng quay lại khi đến giờ.',
  CLOSED: 'Đề đã đóng, không thể bắt đầu làm bài.',
  NO_ATTEMPTS: 'Bạn đã dùng hết số lượt làm bài của đề này.',
};

export async function startAttemptAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('STUDENT');
  const examId = formData.get('examId');
  if (typeof examId !== 'string' || !examId) {
    return { ...initialActionState, message: 'Thiếu mã đề.' };
  }

  let attemptId: string;
  try {
    const attempt = await startAttempt({ examId, studentId: session.id, now: new Date() });
    attemptId = attempt.id;
  } catch (error) {
    if (error instanceof AttemptStartError) {
      if (error.code === 'NOT_FOUND') notFound();
      return {
        ok: false,
        code: error.code,
        message: START_FAILURE_MESSAGE[error.code],
        fieldErrors: {},
      };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    ) {
      const current = await getPrisma().attempt.findFirst({
        where: { examId, studentId: session.id, status: 'IN_PROGRESS' },
        select: { id: true },
      });
      if (!current) return toActionState(error, { message: 'Không bắt đầu được bài làm.' });
      attemptId = current.id;
    } else {
      return toActionState(error, { message: 'Không bắt đầu được bài làm.' });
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
