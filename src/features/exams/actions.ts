'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import {
  ATTEMPT_SERIALIZABLE_OPTIONS,
  runSerializable,
} from '@/features/attempts/lib/attempt-service';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import { examSchema, getFieldErrors } from '@/features/shared/validation';

function examInput(formData: FormData) {
  const examId = String(formData.get('examId') ?? '').trim();
  return {
    examId: examId || undefined,
    title: formData.get('title'),
    durationMinutes: formData.get('durationMinutes'),
    maxAttempts: formData.get('maxAttempts'),
    allowReview: formData.get('allowReview') === 'on',
    opensAt: formData.get('opensAt'),
    closesAt: formData.get('closesAt'),
    questionIds: formData.getAll('questionIds').map(String),
    classIds: formData
      .getAll('classIds')
      .map(String)
      .filter((classId) => classId.length > 0),
  };
}

export async function saveExamAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = examSchema.safeParse(examInput(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin đề thi.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const prisma = getPrisma();
  const existingExam = input.examId
    ? await prisma.exam.findFirst({
        where: { id: input.examId, authorId: session.id },
        select: { id: true, questions: { select: { questionId: true } } },
      })
    : null;
  if (input.examId && !existingExam) notFound();
  const alreadyAssigned = new Set(existingExam?.questions.map((item) => item.questionId) ?? []);
  const ownedQuestions = await prisma.question.findMany({
    where: {
      id: { in: input.questionIds },
      authorId: session.id,
      OR: [{ archivedAt: null }, { id: { in: [...alreadyAssigned] } }],
    },
    select: { id: true },
  });
  if (ownedQuestions.length !== input.questionIds.length) notFound();

  const outcome = await runSerializable(() =>
    prisma.$transaction(async (transaction) => {
      if (input.examId && existingExam) {
        await transaction.$queryRaw`SELECT id FROM "Exam" WHERE id = ${existingExam.id} FOR UPDATE`;
        const lockedExam = await transaction.exam.findUnique({
          where: { id: existingExam.id },
          select: { closesAt: true },
        });
        if (!lockedExam) notFound();
        const extendClose = input.closesAt > lockedExam.closesAt;
        if (extendClose) {
          const now = new Date();
          const live = await transaction.attempt.aggregate({
            where: { examId: existingExam.id, status: 'IN_PROGRESS', expiresAt: { gt: now } },
            _max: { expiresAt: true },
          });
          const revealAtBefore = Math.max(
            lockedExam.closesAt.getTime(),
            live._max.expiresAt?.getTime() ?? 0,
          );
          if (revealAtBefore <= now.getTime()) {
            return 'REVEALED' as const;
          }
        }
      }
      if (input.classIds.length > 0) {
        const ownedClasses = await transaction.class.findMany({
          where: { id: { in: input.classIds }, ownerId: session.id },
          select: { id: true },
        });
        if (ownedClasses.length !== input.classIds.length) notFound();
      }

      let examId: string;
      if (input.examId) {
        const exam = existingExam;
        if (!exam) notFound();
        await transaction.exam.update({
          where: { id: exam.id },
          data: {
            title: input.title,
            durationMinutes: input.durationMinutes,
            maxAttempts: input.maxAttempts,
            allowReview: input.allowReview,
            opensAt: input.opensAt,
            closesAt: input.closesAt,
          },
        });
        await transaction.examQuestion.deleteMany({ where: { examId: exam.id } });
        examId = exam.id;
      } else {
        const exam = await transaction.exam.create({
          data: {
            authorId: session.id,
            title: input.title,
            durationMinutes: input.durationMinutes,
            maxAttempts: input.maxAttempts,
            allowReview: input.allowReview,
            opensAt: input.opensAt,
            closesAt: input.closesAt,
          },
          select: { id: true },
        });
        examId = exam.id;
      }
      await transaction.examQuestion.createMany({
        data: input.questionIds.map((questionId, sortOrder) => ({
          examId,
          questionId,
          sortOrder,
        })),
      });
      await transaction.examClass.deleteMany({
        where: { examId, class: { ownerId: session.id } },
      });
      if (input.classIds.length > 0) {
        await transaction.examClass.createMany({
          data: input.classIds.map((classId) => ({ examId, classId })),
        });
      }
      return 'SAVED' as const;
    }, ATTEMPT_SERIALIZABLE_OPTIONS),
  );

  if (outcome === 'REVEALED') {
    return {
      ok: false,
      message: 'Không thể gia hạn thời điểm đóng sau khi đáp án đã được mở.',
      fieldErrors: {},
    };
  }

  revalidatePath('/teacher/exams');
  if (input.examId) revalidatePath(`/teacher/exams/${input.examId}`);
  return { ok: true, message: 'Đã lưu đề thi.', fieldErrors: {} };
}
