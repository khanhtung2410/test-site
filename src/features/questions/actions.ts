'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getFieldErrors, questionSchema } from '@/features/shared/validation';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';

function questionInput(formData: FormData) {
  const questionId = String(formData.get('questionId') ?? '').trim();
  return {
    questionId: questionId || undefined,
    text: formData.get('text'),
    type: formData.get('type'),
    points: formData.get('points'),
    options: formData.getAll('options').map(String),
    correctIndexes: formData.getAll('correctIndexes').map(Number),
    tags: String(formData.get('tags') ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  };
}

export async function saveQuestionAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = questionSchema.safeParse(questionInput(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin câu hỏi.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const prisma = getPrisma();
  await prisma.$transaction(async (transaction) => {
    if (input.questionId) {
      const question = await transaction.question.findFirst({
        where: { id: input.questionId, authorId: session.id },
        select: { id: true },
      });
      if (!question) notFound();
      await transaction.question.update({
        where: { id: question.id },
        data: {
          text: input.text,
          type: input.type,
          points: input.points,
          options: {
            deleteMany: {},
            create: input.options.map((text, sortOrder) => ({
              text,
              sortOrder,
              isCorrect: input.correctIndexes.includes(sortOrder),
            })),
          },
        },
      });
      await transaction.questionTag.deleteMany({ where: { questionId: question.id } });
      const tags = await Promise.all(
        [...new Set(input.tags)].map((name) =>
          transaction.tag.upsert({ where: { name }, update: {}, create: { name } }),
        ),
      );
      if (tags.length) {
        await transaction.questionTag.createMany({
          data: tags.map((tag) => ({ questionId: question.id, tagId: tag.id })),
        });
      }
      return;
    }

    const question = await transaction.question.create({
      data: {
        authorId: session.id,
        text: input.text,
        type: input.type,
        points: input.points,
        options: {
          create: input.options.map((text, sortOrder) => ({
            text,
            sortOrder,
            isCorrect: input.correctIndexes.includes(sortOrder),
          })),
        },
      },
    });
    const tags = await Promise.all(
      [...new Set(input.tags)].map((name) =>
        transaction.tag.upsert({ where: { name }, update: {}, create: { name } }),
      ),
    );
    if (tags.length) {
      await transaction.questionTag.createMany({
        data: tags.map((tag) => ({ questionId: question.id, tagId: tag.id })),
      });
    }
  });

  revalidatePath('/teacher/questions');
  return { ok: true, message: 'Đã lưu câu hỏi.', fieldErrors: {} };
}

export async function archiveQuestionAction(questionId: string): Promise<void> {
  const session = await requireRole('TEACHER');
  const question = await getPrisma().question.findFirst({
    where: { id: questionId, authorId: session.id },
    select: { id: true },
  });
  if (!question) notFound();
  await getPrisma().question.update({
    where: { id: question.id },
    data: { archivedAt: new Date() },
  });
  revalidatePath('/teacher/questions');
  revalidatePath(`/teacher/questions/${question.id}`);
}
