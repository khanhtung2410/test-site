'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { getSession, requireRole } from '@/features/auth/session';
import {
  ATTEMPT_SERIALIZABLE_OPTIONS,
  AttemptStartError,
  finalizeAttempt,
  runSerializable,
  saveAnswer,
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
  void _previousState;
  const session = await requireRole('STUDENT');
  const examId = formData.get('examId');
  if (typeof examId !== 'string' || !examId) {
    return { ...initialActionState, message: 'Thiếu mã đề.' };
  }

  let attemptId: string;
  try {
    const attempt = await startAttempt({ examId, studentId: session.id });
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
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      code: 'SESSION_ENDED',
      message: 'Phiên đăng nhập đã kết thúc. Đăng nhập lại để gửi đáp án đã lưu.',
      fieldErrors: {},
    };
  }
  if (session.role !== 'STUDENT') notFound();
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Câu trả lời không hợp lệ.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const result = await saveAnswer({
    attemptId: parsed.data.attemptId,
    questionId: parsed.data.questionId,
    optionIds: parsed.data.optionIds,
    clientSeq: parsed.data.clientSeq,
    clientId: parsed.data.clientId,
    studentId: session.id,
  });

  if (result.status === 'not-found') notFound();
  if (result.status === 'terminal') {
    revalidatePath(`/attempts/${parsed.data.attemptId}/result`);
    return { ok: false, terminal: true, message: 'Bài làm đã kết thúc.', fieldErrors: {} };
  }
  if (result.status === 'invalid') {
    return { ok: false, message: 'Đáp án không hợp lệ.', fieldErrors: {} };
  }
  if (result.status === 'stale') {
    return {
      ok: false,
      stale: true,
      currentOptionIds: result.currentOptionIds,
      message: 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.',
      fieldErrors: {},
    };
  }
  return { ok: true, message: 'Đã lưu.', fieldErrors: {} };
}

export async function submitAttemptAction(attemptId: string): Promise<ActionState> {
  const session = await requireRole('STUDENT');
  const status = await runSerializable(() =>
    getPrisma().$transaction(async (transaction) => {
      const now = new Date();
      const attempt = await transaction.attempt.findFirst({
        where: { id: attemptId, studentId: session.id },
        select: { id: true, status: true, exam: { select: { hiddenFromStudents: true } } },
      });
      if (!attempt || !attempt.exam || attempt.exam.hiddenFromStudents) notFound();
      if (attempt.status !== 'IN_PROGRESS') return attempt.status;
      return finalizeAttempt(transaction, attempt.id, 'SUBMITTED', now);
    }, ATTEMPT_SERIALIZABLE_OPTIONS),
  );
  if (!status) notFound();
  revalidatePath(`/attempts/${attemptId}/result`);
  return { ok: true, terminal: true, message: 'Bài làm đã được nộp.', fieldErrors: {} };
}
