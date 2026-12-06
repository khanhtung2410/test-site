import 'server-only';
import { notFound } from 'next/navigation';
import { getPrisma } from '@/features/shared/db';
import { requireRole } from '@/features/auth/session';
import type { Question } from '@/features/shared/domain/types';

export async function listTeacherQuestions(tag?: string): Promise<Question[]> {
  const session = await requireRole('TEACHER');
  const questions = await getPrisma().question.findMany({
    where: {
      authorId: session.id,
      archivedAt: null,
      ...(tag ? { tags: { some: { tag: { name: tag } } } } : {}),
    },
    include: {
      options: { orderBy: { sortOrder: 'asc' } },
      tags: { include: { tag: { select: { name: true } } } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return questions.map((question) => ({
    id: question.id,
    prompt: question.text,
    type: question.type,
    points: question.points,
    tags: question.tags.map(({ tag: relatedTag }) => relatedTag.name),
    options: question.options.map((option) => ({
      id: option.id,
      label: option.text,
      isCorrect: option.isCorrect,
    })),
    archived: false,
  }));
}

export async function getTeacherQuestion(questionId: string): Promise<Question> {
  const session = await requireRole('TEACHER');
  const question = await getPrisma().question.findFirst({
    where: { id: questionId, authorId: session.id },
    include: {
      options: { orderBy: { sortOrder: 'asc' } },
      tags: { include: { tag: { select: { name: true } } } },
    },
  });
  if (!question) notFound();

  return {
    id: question.id,
    prompt: question.text,
    type: question.type,
    points: question.points,
    tags: question.tags.map(({ tag }) => tag.name),
    options: question.options.map((option) => ({
      id: option.id,
      label: option.text,
      isCorrect: option.isCorrect,
    })),
    archived: Boolean(question.archivedAt),
  };
}
