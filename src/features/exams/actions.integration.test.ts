import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'b3_' + Date.now(),
  teacherId: '',
  studentId: '',
}));

ctx.teacherId = 'user_' + ctx.suffix + '_teacher';
ctx.studentId = 'user_' + ctx.suffix + '_student';

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (role !== 'TEACHER') throw new Error('UNEXPECTED_ROLE_' + role);
    return {
      id: ctx.teacherId,
      name: 'Teacher',
      username: 'teacher_' + ctx.suffix,
      role: 'TEACHER',
    };
  },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';
import { saveExamAction } from '@/features/exams/actions';
import { saveQuestionAction } from '@/features/questions/actions';
import { finalizeAttempt, startAttempt } from '@/features/attempts/lib/attempt-service';

const prisma = getPrisma();

function q(s: string) {
  return "'" + s.replace(/'/g, "''") + "'";
}

async function cleanup() {
  const pattern = '%' + ctx.suffix + '%';
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE "authorId" = $1)',
    ctx.teacherId,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE "authorId" = $1', ctx.teacherId);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE "authorId" = $1', ctx.teacherId);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id = ANY($1::text[])', [
    [ctx.teacherId, ctx.studentId],
  ]);
}

describe('K5 snapshot survives real teacher actions (B3)', () => {
  beforeAll(async () => {
    await cleanup();
    const now = new Date('2026-12-03T10:00:00.000Z');
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt")
       VALUES (${q(ctx.teacherId)}, ${q('teacher_' + ctx.suffix)}, ${q('Teacher')}, ${q('hash')}, 'TEACHER', ${q(now.toISOString())}::timestamptz, ${q(now.toISOString())}::timestamptz),
              (${q(ctx.studentId)}, ${q('student_' + ctx.suffix)}, ${q('Student')}, ${q('hash')}, 'STUDENT', ${q(now.toISOString())}::timestamptz, ${q(now.toISOString())}::timestamptz)`,
    );
  });

  afterAll(async () => {
    await cleanup();
  });

  it('sua cau hoi sau khi bat dau khong doi snapshot, dap an dung hay diem', async () => {
    const examId = 'exam_b3_q_' + ctx.suffix;
    const questionId = 'question_b3_q_' + ctx.suffix;
    const correctId = 'option_b3_q_correct_' + ctx.suffix;
    const wrongId = 'option_b3_q_wrong_' + ctx.suffix;
    const now = new Date('2026-12-03T10:15:00.000Z');

    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De B3 cau hoi',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-03T10:00:00.000Z'),
        closesAt: new Date('2026-12-03T11:00:00.000Z'),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi goc',
                type: 'SINGLE',
                points: 5,
                options: {
                  create: [
                    { id: correctId, text: 'Dap an dung', isCorrect: true, sortOrder: 0 },
                    { id: wrongId, text: 'Dap an sai', isCorrect: false, sortOrder: 1 },
                  ],
                },
              },
            },
          },
        },
      },
    });

    const started = await startAttempt({ examId, studentId: ctx.studentId, clock: () => now });
    const snapshotQuestion = started.questions[0];
    const snapshotCorrect = snapshotQuestion.options.find((option) => option.isCorrect);
    expect(snapshotCorrect).toBeDefined();

    await prisma.attemptAnswer.create({
      data: {
        attemptId: started.id,
        attemptQuestionId: snapshotQuestion.id,
        selectedOptionIds: [snapshotCorrect!.id],
        savedAt: new Date('2026-12-03T10:16:00.000Z'),
      },
    });

    const formData = new FormData();
    formData.set('questionId', questionId);
    formData.set('text', 'Cau hoi da sua');
    formData.set('type', 'SINGLE');
    formData.set('points', '10');
    formData.append('options', 'Dap an sai moi');
    formData.append('options', 'Dap an dung moi');
    formData.append('correctIndexes', '1');

    const result = await saveQuestionAction(initialActionState, formData);
    expect(result).toMatchObject({ ok: true });

    const finalized = await prisma.$transaction((transaction) =>
      finalizeAttempt(transaction, started.id, 'SUBMITTED', new Date('2026-12-03T10:20:00.000Z')),
    );
    const attempt = await prisma.attempt.findUnique({
      where: { id: started.id },
      select: { score: true, maxScore: true },
    });
    const snapshot = await prisma.attemptQuestion.findUnique({
      where: { id: snapshotQuestion.id },
      include: { options: { orderBy: { sortOrder: 'asc' } } },
    });
    const source = await prisma.question.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { sortOrder: 'asc' } } },
    });

    expect(finalized).toBe('SUBMITTED');
    expect(attempt).toEqual({ score: 5, maxScore: 5 });
    expect(snapshot?.text).toBe('Cau hoi goc');
    expect(snapshot?.points).toBe(5);
    const expectedSnapshotOptions = [...snapshotQuestion.options]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((option) => ({ text: option.text, isCorrect: option.isCorrect }));
    expect(
      snapshot?.options.map((option) => ({ text: option.text, isCorrect: option.isCorrect })),
    ).toEqual(expectedSnapshotOptions);
    expect(source?.text).toBe('Cau hoi da sua');
    expect(source?.points).toBe(10);
    expect(source?.options.map((option) => option.isCorrect)).toEqual([false, true]);
  });

  it('khong gia han closesAt sau khi dap an da mo (A4)', async () => {
    const examId = 'exam_a4_' + ctx.suffix;
    const questionId = 'question_a4_' + ctx.suffix;
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De A4',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-03T09:00:00.000Z'),
        closesAt: new Date('2026-12-03T10:00:00.000Z'),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi A4',
                type: 'SINGLE',
                points: 5,
                options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
              },
            },
          },
        },
      },
    });

    const formData = new FormData();
    formData.set('examId', examId);
    formData.set('title', 'De A4 gia han');
    formData.set('durationMinutes', '30');
    formData.set('maxAttempts', '1');
    formData.set('opensAt', '2026-12-03T09:00');
    formData.set('closesAt', '2026-12-04T10:00');
    formData.append('questionIds', questionId);

    const result = await saveExamAction(initialActionState, formData);
    expect(result).toMatchObject({ ok: false });
    expect(result.message).toContain('gia h\u1ea1n');

    const exam = await prisma.exam.findUniqueOrThrow({
      where: { id: examId },
      select: { closesAt: true, title: true },
    });
    expect(exam.closesAt.toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(exam.title).toBe('De A4');
  });

  it('sua de sau khi bat dau khong doi expiresAt va windowClosesAt cua luot dang lam', async () => {
    const examId = 'exam_b3_exam_' + ctx.suffix;
    const questionId = 'question_b3_exam_' + ctx.suffix;
    const now = new Date('2026-12-03T10:15:00.000Z');
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De B3 exam',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-03T10:00:00.000Z'),
        closesAt: new Date('2026-12-03T11:00:00.000Z'),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi',
                type: 'SINGLE',
                points: 5,
                options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
              },
            },
          },
        },
      },
    });

    const started = await startAttempt({ examId, studentId: ctx.studentId, clock: () => now });
    const before = await prisma.attempt.findUniqueOrThrow({
      where: { id: started.id },
      select: { expiresAt: true, windowClosesAt: true, durationSeconds: true },
    });

    const formData = new FormData();
    formData.set('examId', examId);
    formData.set('title', 'De B3 exam da sua');
    formData.set('durationMinutes', '60');
    formData.set('maxAttempts', '1');
    formData.set('opensAt', '2026-12-03T10:00');
    formData.set('closesAt', '2026-12-03T10:40');
    formData.append('questionIds', questionId);

    const result = await saveExamAction(initialActionState, formData);
    expect(result).toMatchObject({ ok: true });

    const after = await prisma.attempt.findUniqueOrThrow({
      where: { id: started.id },
      select: { expiresAt: true, windowClosesAt: true, durationSeconds: true },
    });
    const exam = await prisma.exam.findUniqueOrThrow({
      where: { id: examId },
      select: { durationMinutes: true, closesAt: true, title: true },
    });

    expect(after).toEqual(before);
    expect(exam).toMatchObject({ durationMinutes: 60, title: 'De B3 exam da sua' });
    expect(exam.closesAt.toISOString()).toBe('2026-12-03T03:40:00.000Z');
  });
});
