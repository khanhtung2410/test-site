import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'queries_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
  studentId: '',
  teacherId: '',
  otherStudentId: '',
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (...roles: string[]) => {
    const role = roles.includes('TEACHER') ? 'TEACHER' : 'STUDENT';
    return {
      id: role === 'TEACHER' ? ctx.teacherId : ctx.studentId,
      name: role,
      username: role.toLowerCase(),
      role,
    };
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  },
}));

import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';
import { saveExamAction } from '@/features/exams/actions';
import { getStudentAttempt, getStudentResult, listStudentExams } from './queries';

const prisma = getPrisma();
const suffix = ctx.suffix;
ctx.studentId = 'user_' + suffix + '_student';
ctx.teacherId = 'user_' + suffix + '_teacher';
ctx.otherStudentId = 'user_' + suffix + '_other';
const teacherId = ctx.teacherId;
const otherStudentId = ctx.otherStudentId;
const examId = 'exam_' + suffix;
const attemptId = 'attempt_' + suffix;
const openExamId = 'exam_' + suffix + '_open';
const openAttemptId = 'attempt_' + suffix + '_open';
const examPattern = examId + '%';
const sourceQuestionId = 'question_' + suffix + '_a1';
const revealExamId = 'exam_' + suffix + '_reveal';
const revealAttemptAId = 'attempt_' + suffix + '_reveal_a';
const revealAttemptBId = 'attempt_' + suffix + '_reveal_b';
const doneExamId = 'exam_' + suffix + '_done';
const doneAttemptAId = 'attempt_' + suffix + '_done_a';
const doneAttemptBId = 'attempt_' + suffix + '_done_b';
const staleExamId = 'exam_' + suffix + '_stale';
const staleAttemptId = 'attempt_' + suffix + '_stale_a';
const staleLiveAttemptId = 'attempt_' + suffix + '_stale_b';

async function cleanup() {
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    examPattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    examPattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE "authorId" = $1)',
    teacherId,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE "authorId" = $1', teacherId);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE "id" LIKE $1', examPattern);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id = ANY($1)', [
    teacherId,
    ctx.studentId,
    otherStudentId,
  ]);
}

type SeededAttempt = {
  id: string;
  attemptNumber: number;
  studentId: string;
  status: 'IN_PROGRESS' | 'SUBMITTED';
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
};

async function seedExam({
  id,
  closesAt,
  attempts,
}: {
  id: string;
  closesAt: Date;
  attempts: SeededAttempt[];
}) {
  await prisma.exam.create({
    data: {
      id,
      authorId: teacherId,
      title: 'Đề A1',
      durationMinutes: 30,
      maxAttempts: 5,
      allowReview: true,
      opensAt: new Date('2026-12-09T16:00:00.000Z'),
      closesAt,
      questions: { create: { questionId: sourceQuestionId, sortOrder: 0 } },
    },
  });
  for (const attempt of attempts) {
    const submitted = attempt.status === 'SUBMITTED';
    await prisma.attempt.create({
      data: {
        id: attempt.id,
        examId: id,
        studentId: attempt.studentId,
        attemptNumber: attempt.attemptNumber,
        seed: attempt.id,
        allowReview: true,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: submitted ? (attempt.submittedAt ?? attempt.expiresAt) : null,
        score: submitted ? 5 : null,
        maxScore: 5,
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: closesAt,
        questions: {
          create: [
            {
              id: attempt.id + '_q1',
              text: 'Câu A1',
              type: 'SINGLE',
              points: 5,
              sortOrder: 0,
              isCorrect: submitted ? true : null,
              awardedPoints: submitted ? 5 : null,
              options: {
                create: [{ id: attempt.id + '_q1_a', text: 'Đúng', isCorrect: true, sortOrder: 0 }],
              },
            },
          ],
        },
      },
    });
  }
}

beforeAll(async () => {
  await cleanup();
  const base = new Date('2026-11-01T00:00:00.000Z');
  await prisma.user.createMany({
    data: [
      {
        id: teacherId,
        username: 'teacher_' + suffix,
        name: 'Teacher',
        passwordHash: 'hash',
        role: 'TEACHER',
      },
      {
        id: ctx.studentId,
        username: 'student_' + suffix,
        name: 'Student',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
      {
        id: otherStudentId,
        username: 'other_' + suffix,
        name: 'Other Student',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
    ],
  });
  await prisma.question.create({
    data: {
      id: sourceQuestionId,
      authorId: teacherId,
      text: 'Câu A1 nguồn',
      type: 'SINGLE',
      points: 5,
      options: {
        create: [{ id: sourceQuestionId + '_a', text: 'Đúng', isCorrect: true, sortOrder: 0 }],
      },
    },
  });
  await seedExam({
    id: revealExamId,
    closesAt: new Date('2026-12-10T10:00:00.000Z'),
    attempts: [
      {
        id: revealAttemptAId,
        attemptNumber: 1,
        studentId: ctx.studentId,
        status: 'SUBMITTED',
        startedAt: new Date('2026-12-10T08:00:00.000Z'),
        expiresAt: new Date('2026-12-10T08:20:00.000Z'),
        submittedAt: new Date('2026-12-10T08:15:00.000Z'),
      },
      {
        id: revealAttemptBId,
        attemptNumber: 2,
        studentId: ctx.studentId,
        status: 'IN_PROGRESS',
        startedAt: new Date('2026-12-10T08:25:00.000Z'),
        expiresAt: new Date('2026-12-10T08:55:00.000Z'),
      },
    ],
  });
  await seedExam({
    id: doneExamId,
    closesAt: new Date('2026-12-10T10:00:00.000Z'),
    attempts: [
      {
        id: doneAttemptAId,
        attemptNumber: 1,
        studentId: ctx.studentId,
        status: 'SUBMITTED',
        startedAt: new Date('2026-12-10T08:00:00.000Z'),
        expiresAt: new Date('2026-12-10T08:20:00.000Z'),
        submittedAt: new Date('2026-12-10T08:15:00.000Z'),
      },
      {
        id: doneAttemptBId,
        attemptNumber: 2,
        studentId: ctx.studentId,
        status: 'SUBMITTED',
        startedAt: new Date('2026-12-10T08:25:00.000Z'),
        expiresAt: new Date('2026-12-10T08:55:00.000Z'),
        submittedAt: new Date('2026-12-10T08:50:00.000Z'),
      },
    ],
  });
  await seedExam({
    id: staleExamId,
    closesAt: new Date('2026-12-10T10:00:00.000Z'),
    attempts: [
      {
        id: staleAttemptId,
        attemptNumber: 1,
        studentId: ctx.studentId,
        status: 'SUBMITTED',
        startedAt: new Date('2026-12-10T08:00:00.000Z'),
        expiresAt: new Date('2026-12-10T08:20:00.000Z'),
        submittedAt: new Date('2026-12-10T08:15:00.000Z'),
      },
      {
        id: staleLiveAttemptId,
        attemptNumber: 1,
        studentId: otherStudentId,
        status: 'IN_PROGRESS',
        startedAt: new Date('2026-12-10T08:30:00.000Z'),
        expiresAt: new Date('2026-12-10T09:00:00.000Z'),
      },
    ],
  });

  await prisma.exam.create({
    data: {
      id: examId,
      authorId: teacherId,
      title: 'Đề kiểm tra kết quả',
      durationMinutes: 30,
      maxAttempts: 2,
      allowReview: true,
      opensAt: base,
      closesAt: new Date('2026-11-02T00:00:00.000Z'),
    },
  });
  await prisma.attempt.create({
    data: {
      id: attemptId,
      examId,
      studentId: ctx.studentId,
      attemptNumber: 1,
      seed: 'seed',
      allowReview: true,
      status: 'SUBMITTED',
      startedAt: new Date('2026-11-01T08:00:00.000Z'),
      expiresAt: new Date('2026-11-01T08:30:00.000Z'),
      submittedAt: new Date('2026-11-01T08:20:00.000Z'),
      score: 5,
      maxScore: 10,
      durationSeconds: 1800,
      extraSeconds: 0,
      windowClosesAt: new Date('2026-11-02T00:00:00.000Z'),
      questions: {
        create: [
          {
            id: 'aq_' + suffix + '_1',
            text: 'Giống nhau',
            type: 'SINGLE',
            points: 5,
            sortOrder: 0,
            isCorrect: true,
            awardedPoints: 5,
            options: {
              create: [
                { id: 'opt_' + suffix + '_1a', text: 'Đúng', isCorrect: true, sortOrder: 0 },
                { id: 'opt_' + suffix + '_1b', text: 'Sai', isCorrect: false, sortOrder: 1 },
              ],
            },
          },
          {
            id: 'aq_' + suffix + '_2',
            text: 'Giống nhau',
            type: 'SINGLE',
            points: 5,
            sortOrder: 1,
            isCorrect: false,
            awardedPoints: 0,
            options: {
              create: [
                { id: 'opt_' + suffix + '_2a', text: 'Đúng', isCorrect: true, sortOrder: 0 },
                { id: 'opt_' + suffix + '_2b', text: 'Sai', isCorrect: false, sortOrder: 1 },
              ],
            },
          },
        ],
      },
    },
  });
  await prisma.attemptAnswer.create({
    data: {
      attemptId,
      attemptQuestionId: 'aq_' + suffix + '_1',
      selectedOptionIds: ['opt_' + suffix + '_1a'],
      savedAt: new Date('2026-11-01T08:10:00.000Z'),
    },
  });

  await prisma.exam.create({
    data: {
      id: openExamId,
      authorId: teacherId,
      title: 'Đề đang làm',
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt: base,
      closesAt: new Date('2099-01-02T00:00:00.000Z'),
    },
  });
  await prisma.attempt.create({
    data: {
      id: openAttemptId,
      examId: openExamId,
      studentId: ctx.studentId,
      attemptNumber: 1,
      seed: 'seed-open',
      allowReview: false,
      startedAt: base,
      expiresAt: new Date('2099-01-01T00:30:00.000Z'),
      maxScore: 5,
      durationSeconds: 1800,
      extraSeconds: 0,
      windowClosesAt: new Date('2099-01-02T00:00:00.000Z'),
      questions: {
        create: [
          {
            id: 'aq_open_' + suffix,
            text: 'Câu đang làm',
            type: 'SINGLE',
            points: 5,
            sortOrder: 0,
            options: {
              create: [
                {
                  id: 'opt_open_' + suffix + '_a',
                  text: 'Đúng',
                  isCorrect: true,
                  sortOrder: 0,
                },
              ],
            },
          },
        ],
      },
    },
  });
});

afterAll(async () => {
  await cleanup();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getStudentResult', () => {
  it('trả câu hỏi theo id thật và tách prompt khỏi id', async () => {
    const result = await getStudentResult(attemptId);

    expect(result.breakdown).toHaveLength(2);
    expect(result.breakdown.map((row) => row.questionId)).toEqual([
      'aq_' + suffix + '_1',
      'aq_' + suffix + '_2',
    ]);
    expect(result.breakdown.every((row) => row.prompt === 'Giống nhau')).toBe(true);
    expect(result.breakdown[0]).toMatchObject({
      chosen: ['Đúng'],
      correctAnswers: ['Đúng'],
      correct: true,
      awarded: 5,
    });
  });

  it('điền các trường tổng hợp của Result', async () => {
    const result = await getStudentResult(attemptId);

    expect(result).toMatchObject({
      attemptId,
      status: 'SUBMITTED',
      examTitle: 'Đề kiểm tra kết quả',
      score: 5,
      maxScore: 10,
      correctCount: 1,
      wrongCount: 1,
      durationSeconds: 1200,
      canReviewAnswers: true,
    });
    expect(result.revealAt).toBe(new Date('2026-11-02T00:00:00.000Z').toISOString());
  });

  it('A1: de da nop tren de bi an van duoc xem ket qua', async () => {
    await prisma.exam.update({ where: { id: doneExamId }, data: { hiddenFromStudents: true } });
    try {
      const result = await getStudentResult(doneAttemptAId);
      expect(result.attemptId).toBe(doneAttemptAId);
    } finally {
      await prisma.exam.update({ where: { id: doneExamId }, data: { hiddenFromStudents: false } });
    }
  });
});

describe('getStudentAttempt', () => {
  it('không đưa isCorrect vào DTO gửi trình duyệt', async () => {
    const dto = await getStudentAttempt(openAttemptId);
    const serialized = JSON.stringify(dto);

    expect(serialized).not.toContain('isCorrect');
    expect(serialized).not.toContain('awardedPoints');
    expect(serialized).not.toContain('sourceOptionId');
  });

  it('A1: đề bị ẩn giữa lượt thì vào thẳng URL lượt đang làm nhận 404', async () => {
    await prisma.exam.update({ where: { id: openExamId }, data: { hiddenFromStudents: true } });
    try {
      await expect(getStudentAttempt(openAttemptId)).rejects.toThrow('NEXT_NOT_FOUND');
    } finally {
      await prisma.exam.update({ where: { id: openExamId }, data: { hiddenFromStudents: false } });
    }
  });
});

describe('listStudentExams', () => {
  it('trả attemptsUsed, cửa sổ đóng và serverNow', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-03T00:00:00.000Z'));

    const exams = await listStudentExams();
    const exam = exams.find((item) => item.id === examId);

    expect(exam).toBeDefined();
    expect(exam).toMatchObject({
      attemptsUsed: 1,
      maxAttempts: 2,
      activeAttemptId: null,
      latestAttemptId: attemptId,
      latestAttemptStatus: 'SUBMITTED',
      windowClosesAt: new Date('2026-11-02T00:00:00.000Z').toISOString(),
      status: 'closed',
    });
    expect(typeof exam?.serverNow).toBe('string');
  });

  it('không trả đề hiddenFromStudents cho học viên', async () => {
    await prisma.exam.create({
      data: {
        id: 'exam_' + suffix + '_hidden',
        authorId: teacherId,
        title: 'Đề smoke',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-11-01T00:00:00.000Z'),
        closesAt: new Date('2099-01-01T00:00:00.000Z'),
        hiddenFromStudents: true,
      },
    });
    await prisma.exam.create({
      data: {
        id: 'exam_' + suffix + '_visible',
        authorId: teacherId,
        title: 'Đề hiện',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-11-01T00:00:00.000Z'),
        closesAt: new Date('2099-01-01T00:00:00.000Z'),
        hiddenFromStudents: false,
      },
    });

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'));

    const exams = await listStudentExams();
    const titles = exams.map((exam) => exam.title);

    expect(titles).toContain('Đề hiện');
    expect(titles).not.toContain('Đề smoke');
  });
});

describe('A1 — mốc mở đáp án phải chờ lượt còn ghi được', () => {
  function shortenWindowForm(closesAtLocal: string) {
    const form = new FormData();
    form.set('examId', revealExamId);
    form.set('title', 'Đề A1');
    form.set('durationMinutes', '30');
    form.set('maxAttempts', '5');
    form.set('allowReview', 'on');
    form.set('opensAt', '2026-12-09T23:00');
    form.set('closesAt', closesAtLocal);
    form.set('questionIds', sourceQuestionId);
    return form;
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('giữ đáp án khóa khi còn lượt khác làm được dù closesAt bị rút ngắn', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T08:50:00.000Z'));

    const state = await saveExamAction(initialActionState, shortenWindowForm('2026-12-10T15:30'));
    expect(state.ok).toBe(true);
    const shortened = await prisma.exam.findUnique({
      where: { id: revealExamId },
      select: { closesAt: true },
    });
    expect(shortened?.closesAt.toISOString()).toBe('2026-12-10T08:30:00.000Z');

    const result = await getStudentResult(revealAttemptAId);

    expect(result.canReviewAnswers).toBe(false);
    expect(result.breakdown).toEqual([]);
    expect(result.revealAt).toBe('2026-12-10T08:55:00.000Z');
  });

  it('mở đáp án khi mọi lượt đã kết thúc và closesAt đã qua', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:05:00.000Z'));

    const result = await getStudentResult(doneAttemptAId);

    expect(result.canReviewAnswers).toBe(true);
    expect(result.breakdown).toHaveLength(1);
    expect(result.revealAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it('không giữ đáp án khóa vì lượt IN_PROGRESS đã quá hạn nhưng chưa chốt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:05:00.000Z'));

    const result = await getStudentResult(staleAttemptId);

    expect(result.canReviewAnswers).toBe(true);
    expect(result.breakdown).toHaveLength(1);
    expect(result.revealAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it('chặn gia hạn closesAt sau khi đáp án đã mở', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:05:00.000Z'));

    const form = new FormData();
    form.set('examId', doneExamId);
    form.set('title', 'Đề A1');
    form.set('durationMinutes', '30');
    form.set('maxAttempts', '5');
    form.set('allowReview', 'on');
    form.set('opensAt', '2026-12-09T23:00');
    form.set('closesAt', '2026-12-10T18:00');
    form.set('questionIds', sourceQuestionId);

    const state = await saveExamAction(initialActionState, form);

    expect(state.ok).toBe(false);
    expect(state.message).toBe('Không thể gia hạn thời điểm đóng sau khi đáp án đã được mở.');
    const exam = await prisma.exam.findUnique({
      where: { id: doneExamId },
      select: { closesAt: true },
    });
    expect(exam?.closesAt.toISOString()).toBe('2026-12-10T10:00:00.000Z');
  });

  it('vẫn cho gia hạn khi đáp án chưa mở vì closesAt còn ở tương lai', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:05:00.000Z'));

    const form = new FormData();
    form.set('examId', openExamId);
    form.set('title', 'Đề đang làm');
    form.set('durationMinutes', '30');
    form.set('maxAttempts', '2');
    form.set('allowReview', 'on');
    form.set('opensAt', '2026-12-09T23:00');
    form.set('closesAt', '2099-01-03T00:00');
    form.set('questionIds', sourceQuestionId);

    const state = await saveExamAction(initialActionState, form);

    expect(state.ok).toBe(true);
    const exam = await prisma.exam.findUnique({
      where: { id: openExamId },
      select: { closesAt: true },
    });
    expect(exam?.closesAt.toISOString()).toBe('2099-01-02T17:00:00.000Z');
  });

  it('Trả chosen/correctAnswers theo sortOrder cho câu MULTI', async () => {
    const multiExamId = 'exam_' + suffix + '_multi_order';
    const multiAttemptId = 'attempt_' + suffix + '_multi_order';
    const multiQId = 'q_' + suffix + '_multi_order';
    const multiAqId = 'aq_' + suffix + '_multi_order';
    const now = new Date('2026-11-02T00:00:00.000Z');
    await prisma.exam.create({
      data: {
        id: multiExamId,
        authorId: teacherId,
        title: 'Đề multi order',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-11-01T00:00:00.000Z'),
        closesAt: new Date('2026-11-01T01:00:00.000Z'),
        allowReview: true,
      },
    });
    await prisma.question.create({
      data: {
        id: multiQId,
        authorId: teacherId,
        text: 'Chọn các đáp án đúng',
        type: 'MULTI',
        points: 2,
        options: {
          create: [
            { id: multiQId + '_o_c', text: 'C', isCorrect: true, sortOrder: 2 },
            { id: multiQId + '_o_a', text: 'A', isCorrect: true, sortOrder: 0 },
            { id: multiQId + '_o_b', text: 'B', isCorrect: false, sortOrder: 1 },
          ],
        },
      },
    });
    await prisma.examQuestion.create({
      data: { examId: multiExamId, questionId: multiQId, sortOrder: 0 },
    });
    await prisma.attempt.create({
      data: {
        id: multiAttemptId,
        examId: multiExamId,
        studentId: ctx.studentId,
        attemptNumber: 1,
        seed: 'seed-multi',
        allowReview: true,
        status: 'SUBMITTED',
        startedAt: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-11-01T00:30:00.000Z'),
        submittedAt: new Date('2026-11-01T00:10:00.000Z'),
        score: 2,
        maxScore: 2,
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: new Date('2026-11-01T01:00:00.000Z'),
        questions: {
          create: [
            {
              id: multiAqId,
              text: 'Chọn các đáp án đúng',
              type: 'MULTI',
              points: 2,
              sortOrder: 0,
              awardedPoints: 2,
              isCorrect: true,
              options: {
                // Intentionally insert out of sortOrder to prove query sorts.
                create: [
                  { id: multiAqId + '_o_c', text: 'C', isCorrect: true, sortOrder: 2 },
                  { id: multiAqId + '_o_a', text: 'A', isCorrect: true, sortOrder: 0 },
                  { id: multiAqId + '_o_b', text: 'B', isCorrect: false, sortOrder: 1 },
                ],
              },
            },
          ],
        },
      },
    });
    await prisma.attemptAnswer.create({
      data: {
        id: 'ans_' + multiAttemptId,
        attemptId: multiAttemptId,
        attemptQuestionId: multiAqId,
        // Selected in non-display order; UI/result should still follow sortOrder.
        selectedOptionIds: [multiAqId + '_o_c', multiAqId + '_o_a'],
        savedAt: now,
        clientSeq: 1,
      },
    });

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-01T02:00:00.000Z'));
    const result = await getStudentResult(multiAttemptId);
    expect(result.canReviewAnswers).toBe(true);
    expect(result.breakdown).toHaveLength(1);
    expect(result.breakdown[0]).toMatchObject({
      chosen: ['A', 'C'],
      correctAnswers: ['A', 'C'],
      correct: true,
      awarded: 2,
    });
  });

  it('vẫn cho gia hạn khi còn lượt IN_PROGRESS ghi được sau mốc closesAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T08:50:00.000Z'));

    const liveExamId = 'exam_' + suffix + '_extend_live';
    await prisma.exam.create({
      data: {
        id: liveExamId,
        authorId: teacherId,
        title: 'Đề còn lượt ghi được',
        durationMinutes: 30,
        maxAttempts: 5,
        allowReview: true,
        opensAt: new Date('2026-12-10T08:00:00.000Z'),
        closesAt: new Date('2026-12-10T08:20:00.000Z'),
      },
    });
    await prisma.attempt.create({
      data: {
        id: liveExamId + '_a',
        examId: liveExamId,
        studentId: ctx.studentId,
        attemptNumber: 1,
        seed: 'seed-extend-live',
        allowReview: true,
        status: 'IN_PROGRESS',
        startedAt: new Date('2026-12-10T08:25:00.000Z'),
        expiresAt: new Date('2026-12-10T08:55:00.000Z'),
        maxScore: 5,
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: new Date('2026-12-10T10:00:00.000Z'),
      },
    });

    const form = new FormData();
    form.set('examId', liveExamId);
    form.set('title', 'Đề còn lượt ghi được');
    form.set('durationMinutes', '30');
    form.set('maxAttempts', '5');
    form.set('allowReview', 'on');
    form.set('opensAt', '2026-12-10T15:00');
    form.set('closesAt', '2026-12-10T19:00');
    form.set('questionIds', sourceQuestionId);

    const state = await saveExamAction(initialActionState, form);

    expect(state.ok).toBe(true);
    const exam = await prisma.exam.findUnique({
      where: { id: liveExamId },
      select: { closesAt: true },
    });
    expect(exam?.closesAt.toISOString()).toBe('2026-12-10T12:00:00.000Z');
  });
});
