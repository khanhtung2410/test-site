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

  it('cho phep gia han khi closesAt da qua nhung luot IN_PROGRESS con expiresAt tuong lai (A4 live expiresAt)', async () => {
    const examId = 'exam_a4_live_' + ctx.suffix;
    const questionId = 'question_a4_live_' + ctx.suffix;
    const now = new Date();
    const closesAt = new Date(now.getTime() - 10 * 60_000);
    const opensAt = new Date(now.getTime() - 60 * 60_000);
    const windowClosesAt = new Date(now.getTime() + 30 * 60_000);
    // closesAt da qua nhung luot IN_PROGRESS van con expiresAt tuong lai => dap an chua mo.
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De A4 live',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt,
        closesAt,
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi A4 live',
                type: 'SINGLE',
                points: 5,
                options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
              },
            },
          },
        },
      },
    });
    await prisma.attempt.create({
      data: {
        id: 'attempt_a4_live_' + ctx.suffix,
        examId,
        studentId: ctx.studentId,
        attemptNumber: 1,
        seed: 'seed-a4-live',
        allowReview: false,
        status: 'IN_PROGRESS',
        startedAt: new Date(now.getTime() - 5 * 60_000),
        expiresAt: new Date(now.getTime() + 10 * 60_000),
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt,
        maxScore: 5,
      },
    });

    const formData = new FormData();
    formData.set('examId', examId);
    formData.set('title', 'De A4 live gia han');
    formData.set('durationMinutes', '30');
    formData.set('maxAttempts', '1');
    formData.set('opensAt', '2026-01-01T00:00');
    formData.set('closesAt', '2099-01-01T00:00');
    formData.append('questionIds', questionId);

    const result = await saveExamAction(initialActionState, formData);
    expect(result).toMatchObject({ ok: true });

    const exam = await prisma.exam.findUniqueOrThrow({
      where: { id: examId },
      select: { closesAt: true, title: true },
    });
    expect(exam.closesAt.getTime()).toBeGreaterThan(closesAt.getTime());
    expect(exam.title).toBe('De A4 live gia han');
  });

  it('khong cho gia han khi mot lan luu khac vua rut ngan closesAt sau lan doc ngoai transaction (A3 A4)', async () => {
    const examId = 'exam_a3_a4_race_' + ctx.suffix;
    const questionId = 'question_a3_a4_race_' + ctx.suffix;
    const initialClosesAt = new Date('2099-01-01T00:00:00.000Z');
    const shortenedClosesAt = new Date('2020-01-01T00:00:00.000Z');
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De A3 A4',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2000-01-01T00:00:00.000Z'),
        closesAt: initialClosesAt,
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi A3 A4',
                type: 'SINGLE',
                points: 5,
                options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
              },
            },
          },
        },
      },
    });

    const offset = prisma.$transaction.bind(prisma) as (...args: unknown[]) => Promise<unknown>;
    let injected = false;
    const spy = vi.spyOn(prisma, '$transaction').mockImplementation(((...args: unknown[]) => {
      if (injected) return offset(...args);
      injected = true;
      return prisma.exam
        .update({ where: { id: examId }, data: { closesAt: shortenedClosesAt } })
        .then(() => offset(...args));
    }) as unknown as typeof prisma.$transaction);

    const formData = new FormData();
    formData.set('examId', examId);
    formData.set('title', 'De A3 A4 gia han');
    formData.set('durationMinutes', '30');
    formData.set('maxAttempts', '1');
    formData.set('opensAt', '2000-01-01T07:00');
    formData.set('closesAt', '2098-01-01T07:00');
    formData.append('questionIds', questionId);

    const result = await (async () => {
      try {
        return await saveExamAction(initialActionState, formData);
      } finally {
        spy.mockRestore();
      }
    })();

    expect(injected).toBe(true);
    expect(result).toMatchObject({ ok: false });
    expect(result.message).toContain('gia h\u1ea1n');

    const exam = await prisma.exam.findUniqueOrThrow({
      where: { id: examId },
      select: { closesAt: true, title: true },
    });
    expect(exam.closesAt.toISOString()).toBe(shortenedClosesAt.toISOString());
    expect(exam.title).toBe('De A3 A4');
  });

  it('hai lan luu dong thoi rut ngan va gia han khong de closesAt cu thang (A3 A4 Serializable)', async () => {
    const examId = 'exam_a3_a4_parallel_' + ctx.suffix;
    const questionId = 'question_a3_a4_parallel_' + ctx.suffix;
    const shortenedClosesAt = new Date('2020-01-01T00:00:00.000Z');
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: ctx.teacherId,
        title: 'De A3 A4 song song',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2000-01-01T00:00:00.000Z'),
        closesAt: new Date('2099-01-01T00:00:00.000Z'),
        questions: {
          create: {
            sortOrder: 0,
            question: {
              create: {
                id: questionId,
                authorId: ctx.teacherId,
                text: 'Cau hoi A3 A4 song song',
                type: 'SINGLE',
                points: 5,
                options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
              },
            },
          },
        },
      },
    });

    const formFor = (title: string, closesAt: string) => {
      const formData = new FormData();
      formData.set('examId', examId);
      formData.set('title', title);
      formData.set('durationMinutes', '30');
      formData.set('maxAttempts', '1');
      formData.set('opensAt', '2000-01-01T07:00');
      formData.set('closesAt', closesAt);
      formData.append('questionIds', questionId);
      return formData;
    };

    const original = prisma.$transaction.bind(prisma) as (...args: unknown[]) => Promise<unknown>;
    const pending: Array<{
      args: unknown[];
      resolve: (value: unknown) => void;
      reject: (reason: unknown) => void;
    }> = [];
    let calls = 0;
    let releaseAll!: () => void;
    const bothEntered = new Promise<void>((resolve) => {
      releaseAll = resolve;
    });
    const spy = vi.spyOn(prisma, '$transaction').mockImplementation(((...args: unknown[]) => {
      calls += 1;
      if (calls > 2) return original(...args);
      return new Promise((resolve, reject) => {
        pending.push({ args, resolve, reject });
        if (pending.length === 2) releaseAll();
      });
    }) as unknown as typeof prisma.$transaction);

    try {
      const shortenPromise = saveExamAction(
        initialActionState,
        formFor('De A3 A4 rut ngan', '2020-01-01T07:00'),
      );
      const extendPromise = saveExamAction(
        initialActionState,
        formFor('De A3 A4 gia han', '2098-01-01T07:00'),
      );
      await bothEntered;
      for (const item of pending) {
        original(...item.args).then(item.resolve, item.reject);
      }

      const [shortenResult, extendResult] = await Promise.all([shortenPromise, extendPromise]);
      expect(shortenResult).toMatchObject({ ok: true });
      expect(extendResult.ok === true || extendResult.ok === false).toBe(true);

      const exam = await prisma.exam.findUniqueOrThrow({
        where: { id: examId },
        select: { closesAt: true },
      });
      expect(exam.closesAt.toISOString()).toBe(shortenedClosesAt.toISOString());
    } finally {
      spy.mockRestore();
    }
  });
});
