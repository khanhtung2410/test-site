import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Question } from '@/features/shared/domain/types';

const requireRole = vi.fn();
vi.mock('@/features/auth/session', () => ({
  requireRole: async (...args: unknown[]) => requireRole(...args),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const findMany = vi.fn();
const findFirst = vi.fn();
vi.mock('@/features/shared/db', () => ({
  getPrisma: () => ({ question: { findMany, findFirst } }),
}));

import { getTeacherQuestion, listTeacherQuestions } from './queries';

const teacherId = 'teacher-1';

type PrismaQuestionOverrides = {
  archivedAt?: Date | null;
  type?: string;
  text?: string;
};

function createPrismaQuestion(overrides: PrismaQuestionOverrides = {}) {
  return {
    id: 'q-1',
    authorId: teacherId,
    text: overrides.text ?? 'What is 2 + 2?',
    type: overrides.type ?? 'SINGLE',
    points: 2,
    archivedAt: overrides.archivedAt ?? null,
    createdAt: new Date('2026-12-05T09:00:00.000Z'),
    updatedAt: new Date('2026-12-05T09:00:00.000Z'),
    options: [
      { id: 'opt-1', questionId: 'q-1', text: '4', isCorrect: true, sortOrder: 0 },
      { id: 'opt-2', questionId: 'q-1', text: '3', isCorrect: false, sortOrder: 1 },
    ],
    tags: [{ tag: { name: 'math' } }],
  };
}

beforeEach(() => {
  requireRole.mockReset();
  findMany.mockReset();
  findFirst.mockReset();
  requireRole.mockResolvedValue({
    id: teacherId,
    name: 'Teacher',
    username: 'teacher',
    role: 'TEACHER',
  });
});

describe('Question DTO contract', () => {
  it('listTeacherQuestions tra ve Promise cua Question[]', () => {
    expectTypeOf(listTeacherQuestions).returns.toEqualTypeOf<Promise<Question[]>>();
  });

  it('getTeacherQuestion tra ve Promise cua Question', () => {
    expectTypeOf(getTeacherQuestion).returns.toEqualTypeOf<Promise<Question>>();
  });
});

describe('listTeacherQuestions', () => {
  it('tra ve Question DTO qua listTeacherQuestions', async () => {
    findMany.mockResolvedValue([createPrismaQuestion()]);

    const questions = await listTeacherQuestions();

    expect(questions).toEqual([
      {
        id: 'q-1',
        prompt: 'What is 2 + 2?',
        type: 'SINGLE',
        points: 2,
        tags: ['math'],
        options: [
          { id: 'opt-1', label: '4', isCorrect: true },
          { id: 'opt-2', label: '3', isCorrect: false },
        ],
        archived: false,
      },
    ]);
    expect(Object.keys(questions[0] ?? {})).toEqual([
      'id',
      'prompt',
      'type',
      'points',
      'tags',
      'options',
      'archived',
    ]);
  });

  it('goi prisma voi authorId cua teacher va loc archived', async () => {
    findMany.mockResolvedValue([]);

    await listTeacherQuestions('math');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          authorId: teacherId,
          archivedAt: null,
        }),
        orderBy: { updatedAt: 'desc' },
      }),
    );
  });

  it('goi prisma voi query loc tag khi co tag', async () => {
    findMany.mockResolvedValue([]);

    await listTeacherQuestions('math');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tags: { some: { tag: { name: 'math' } } },
        }),
      }),
    );
  });
});

describe('getTeacherQuestion', () => {
  it('tra ve Question DTO qua getTeacherQuestion', async () => {
    findFirst.mockResolvedValue(createPrismaQuestion());

    const question = await getTeacherQuestion('q-1');

    expect(question).toEqual({
      id: 'q-1',
      prompt: 'What is 2 + 2?',
      type: 'SINGLE',
      points: 2,
      tags: ['math'],
      options: [
        { id: 'opt-1', label: '4', isCorrect: true },
        { id: 'opt-2', label: '3', isCorrect: false },
      ],
      archived: false,
    });
    expect(Object.keys(question)).toEqual([
      'id',
      'prompt',
      'type',
      'points',
      'tags',
      'options',
      'archived',
    ]);
  });

  it('dat archived tu archivedAt khi cau hoi da duoc luu tu', async () => {
    findFirst.mockResolvedValue(
      createPrismaQuestion({ archivedAt: new Date('2026-12-05T10:00:00.000Z') }),
    );

    const question = await getTeacherQuestion('q-1');

    expect(question.archived).toBe(true);
  });

  it('goi notFound khi khong tim thay cau hoi', async () => {
    findFirst.mockResolvedValue(null);

    await expect(getTeacherQuestion('q-missing')).rejects.toThrow('NEXT_NOT_FOUND');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'q-missing', authorId: teacherId },
      include: expect.anything(),
    });
  });
});
