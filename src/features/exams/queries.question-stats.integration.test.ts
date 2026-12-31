import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

vi.mock('server-only', () => ({}));
const nav = vi.hoisted(() => {
  const notFoundError = new Error('NEXT_NOT_FOUND');
  const redirectError = new Error('NEXT_REDIRECT');
  const notFound = vi.fn(() => {
    throw notFoundError;
  });
  const redirect = vi.fn(() => {
    throw redirectError;
  });
  return { notFoundError, redirectError, notFound, redirect };
});
vi.mock('next/navigation', () => ({ notFound: nav.notFound, redirect: nav.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', async () => {
  const mod = await import('@/test/session-fixture');
  return { cookies: async () => mod.sessionCookieJar.adapter() };
});

vi.stubEnv('AUTH_SECRET', testAuthSecret);

import { Prisma } from '@/generated/prisma/client';
import type { QuestionType } from '@/constants/statuses';
import { finalizeAttempt, saveAnswer, startAttempt } from '@/features/attempts/lib/attempt-service';
import { getTeacherExamQuestionStats } from '@/features/exams/queries';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'qstats_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
const ownerId = 'user_' + suffix + '_owner';
const otherTeacherId = 'user_' + suffix + '_other_teacher';
const adminId = 'user_' + suffix + '_admin';
const student1Id = 'user_' + suffix + '_student1';
const student2Id = 'user_' + suffix + '_student2';
const student3Id = 'user_' + suffix + '_student3';
const userNames: Record<string, string> = {
  [ownerId]: 'Giáo viên sở hữu',
  [otherTeacherId]: 'Giáo viên khác',
  [adminId]: 'Quản trị viên',
  [student1Id]: 'Học viên một',
  [student2Id]: 'Học viên hai',
  [student3Id]: 'Học viên ba',
};

async function cleanup() {
  const pattern = '%' + suffix + '%';
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptOption" WHERE "attemptQuestionId" IN (SELECT id FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1))',
    pattern,
  );
  await prisma.$executeRawUnsafe(
    'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Attempt" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "ExamQuestion" WHERE "examId" LIKE $1', pattern);
  await prisma.$executeRawUnsafe(
    'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE id LIKE $1)',
    pattern,
  );
  await prisma.$executeRawUnsafe('DELETE FROM "Question" WHERE id LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "Exam" WHERE id LIKE $1', pattern);
  await prisma.$executeRawUnsafe('DELETE FROM "User" WHERE id LIKE $1', pattern);
}

async function setSession(userId: string) {
  sessionCookieJar.clear();
  const token = await signSessionFor({ id: userId, sessionVersion: 0 });
  sessionCookieJar.setToken(token);
}

async function seedExam(name: string, durationMinutes = 60, authorId = ownerId) {
  const examId = 'exam_' + suffix + '_' + name;
  await prisma.exam.create({
    data: {
      id: examId,
      authorId,
      title: 'Đề ' + name,
      durationMinutes,
      maxAttempts: 20,
      opensAt: new Date('2000-01-01T00:00:00.000Z'),
      closesAt: new Date('2099-01-01T00:00:00.000Z'),
    },
  });
  return examId;
}

async function seedQuestion(
  examId: string,
  name: string,
  input: {
    text: string;
    type?: QuestionType;
    points?: number;
    order: number;
    options: { text: string; isCorrect: boolean }[];
  },
) {
  const questionId = 'question_' + suffix + '_' + name;
  const question = await prisma.question.create({
    data: {
      id: questionId,
      authorId: ownerId,
      text: input.text,
      type: input.type ?? 'SINGLE',
      points: input.points ?? 2,
      options: {
        create: input.options.map((option, index) => ({
          text: option.text,
          isCorrect: option.isCorrect,
          sortOrder: index,
        })),
      },
    },
    include: { options: true },
  });
  await prisma.examQuestion.create({
    data: { examId, questionId, sortOrder: input.order },
  });
  return question;
}

async function loadSnapshot(attemptId: string, sourceQuestionId: string) {
  return prisma.attemptQuestion.findFirstOrThrow({
    where: { attemptId, sourceQuestionId },
    include: { options: true },
  });
}

async function answer(
  attemptId: string,
  studentId: string,
  snapshot: { id: string; options: { id: string; text: string }[] },
  optionTexts: string[],
  at: Date,
  clientSeq = 1,
) {
  const optionIds = optionTexts.map((text) => {
    const option = snapshot.options.find((item) => item.text === text);
    if (!option) throw new Error('Không tìm thấy phương án ' + text);
    return option.id;
  });
  const result = await saveAnswer({
    attemptId,
    studentId,
    questionId: snapshot.id,
    optionIds,
    clientSeq,
    clientId: 'test',
    clock: () => at,
  });
  expect(result).toEqual({ status: 'saved' });
}

async function submit(attemptId: string, at: Date) {
  const status = await prisma.$transaction((transaction) =>
    finalizeAttempt(transaction, attemptId, 'SUBMITTED', at),
  );
  expect(status).toBe('SUBMITTED');
}

async function expire(attemptId: string, at: Date) {
  const status = await prisma.$transaction((transaction) =>
    finalizeAttempt(transaction, attemptId, 'EXPIRED', at),
  );
  expect(status).toBe('EXPIRED');
}

beforeAll(async () => {
  await cleanup();
  await prisma.user.createMany({
    data: [
      {
        id: ownerId,
        username: 'owner_' + suffix,
        name: userNames[ownerId],
        passwordHash: 'hash',
        role: 'TEACHER',
        sessionVersion: 0,
      },
      {
        id: otherTeacherId,
        username: 'other_' + suffix,
        name: userNames[otherTeacherId],
        passwordHash: 'hash',
        role: 'TEACHER',
        sessionVersion: 0,
      },
      {
        id: adminId,
        username: 'admin_' + suffix,
        name: userNames[adminId],
        passwordHash: 'hash',
        role: 'ADMIN',
        sessionVersion: 0,
      },
      {
        id: student1Id,
        username: 'student1_' + suffix,
        name: userNames[student1Id],
        passwordHash: 'hash',
        role: 'STUDENT',
        sessionVersion: 0,
      },
      {
        id: student2Id,
        username: 'student2_' + suffix,
        name: userNames[student2Id],
        passwordHash: 'hash',
        role: 'STUDENT',
        sessionVersion: 0,
      },
      {
        id: student3Id,
        username: 'student3_' + suffix,
        name: userNames[student3Id],
        passwordHash: 'hash',
        role: 'STUDENT',
        sessionVersion: 0,
      },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

describe('getTeacherExamQuestionStats quyền truy cập và trạng thái rỗng', () => {
  it('chuyển đăng nhập khi thiếu phiên và trả cùng một lỗi 404 cho mọi trường hợp không có quyền', async () => {
    const examId = await seedExam('quyen');
    const adminOwnedExam = await seedExam('quyen-admin', 60, adminId);
    const studentOwnedExam = await seedExam('quyen-student', 60, student1Id);

    sessionCookieJar.clear();
    await expect(getTeacherExamQuestionStats(examId)).rejects.toBe(nav.redirectError);

    await setSession(student1Id);
    await expect(getTeacherExamQuestionStats(examId)).rejects.toBe(nav.notFoundError);
    await expect(getTeacherExamQuestionStats(studentOwnedExam)).rejects.toBe(nav.notFoundError);

    await setSession(adminId);
    await expect(getTeacherExamQuestionStats(examId)).rejects.toBe(nav.notFoundError);
    await expect(getTeacherExamQuestionStats(adminOwnedExam)).rejects.toBe(nav.notFoundError);

    await setSession(otherTeacherId);
    await expect(getTeacherExamQuestionStats(examId)).rejects.toBe(nav.notFoundError);

    await setSession(ownerId);
    await expect(getTeacherExamQuestionStats('exam_khong_ton_tai_' + suffix)).rejects.toBe(
      nav.notFoundError,
    );

    await expect(getTeacherExamQuestionStats(examId)).resolves.toStrictEqual({
      summary: { terminal: 0, submitted: 0, expired: 0, students: 0 },
      questions: [],
    });
  });

  it('giữ summary khi đề chưa có câu hoặc lượt kết thúc không có câu snapshot', async () => {
    await setSession(ownerId);
    const examId = await seedExam('khong-cau');

    expect(await getTeacherExamQuestionStats(examId)).toStrictEqual({
      summary: { terminal: 0, submitted: 0, expired: 0, students: 0 },
      questions: [],
    });

    await prisma.attempt.create({
      data: {
        id: 'attempt_' + suffix + '_no_question',
        examId,
        studentId: student1Id,
        attemptNumber: 1,
        status: 'SUBMITTED',
        seed: 'seed',
        startedAt: new Date('2026-12-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T01:00:00.000Z'),
        submittedAt: new Date('2026-12-01T00:10:00.000Z'),
        score: 0,
        maxScore: 0,
        allowReview: false,
        durationSeconds: 3600,
        extraSeconds: 0,
        windowClosesAt: new Date('2099-01-01T00:00:00.000Z'),
      },
    });

    expect(await getTeacherExamQuestionStats(examId)).toStrictEqual({
      summary: { terminal: 1, submitted: 1, expired: 0, students: 1 },
      questions: [],
    });
  });
});

describe('getTeacherExamQuestionStats tổng hợp từ snapshot', () => {
  it('tính đúng đúng/sai/bỏ trống, MULTI, phương án, nhiều lượt nhiều học viên và loại lượt đang làm', async () => {
    const examId = await seedExam('tong-hop');
    const q1 = await seedQuestion(examId, 'q1', {
      text: 'Thủ đô nào đúng',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
        { text: 'C', isCorrect: false },
      ],
    });
    const q2 = await seedQuestion(examId, 'q2', {
      text: 'Chọn các số chẵn',
      type: 'MULTI',
      order: 1,
      points: 5,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: true },
        { text: 'C', isCorrect: false },
        { text: 'D', isCorrect: false },
      ],
    });

    const attemptIds: string[] = [];

    const a1 = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-mot',
      clock: () => new Date('2026-12-01T01:00:00.000Z'),
    });
    attemptIds.push(a1.id);
    await answer(
      a1.id,
      student1Id,
      await loadSnapshot(a1.id, q1.id),
      ['A'],
      new Date('2026-12-01T01:05:00.000Z'),
    );
    await answer(
      a1.id,
      student1Id,
      await loadSnapshot(a1.id, q2.id),
      ['A', 'B'],
      new Date('2026-12-01T01:06:00.000Z'),
    );
    await submit(a1.id, new Date('2026-12-01T01:20:00.000Z'));

    const a2 = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-hai',
      clock: () => new Date('2026-12-01T01:30:00.000Z'),
    });
    attemptIds.push(a2.id);
    await answer(
      a2.id,
      student1Id,
      await loadSnapshot(a2.id, q1.id),
      ['B'],
      new Date('2026-12-01T01:35:00.000Z'),
    );
    await answer(
      a2.id,
      student1Id,
      await loadSnapshot(a2.id, q2.id),
      ['A'],
      new Date('2026-12-01T01:36:00.000Z'),
    );
    await submit(a2.id, new Date('2026-12-01T01:45:00.000Z'));

    const a3 = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-ba',
      clock: () => new Date('2026-12-01T02:00:00.000Z'),
    });
    attemptIds.push(a3.id);
    await answer(
      a3.id,
      student2Id,
      await loadSnapshot(a3.id, q2.id),
      ['A', 'C'],
      new Date('2026-12-01T02:05:00.000Z'),
    );
    await submit(a3.id, new Date('2026-12-01T02:15:00.000Z'));

    const a4 = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-bon',
      clock: () => new Date('2026-12-01T02:30:00.000Z'),
    });
    attemptIds.push(a4.id);
    await answer(
      a4.id,
      student2Id,
      await loadSnapshot(a4.id, q1.id),
      [],
      new Date('2026-12-01T02:35:00.000Z'),
    );
    await answer(
      a4.id,
      student2Id,
      await loadSnapshot(a4.id, q2.id),
      [],
      new Date('2026-12-01T02:35:00.000Z'),
    );
    await expire(a4.id, new Date('2026-12-01T03:30:00.000Z'));

    const live = await startAttempt({
      examId,
      studentId: student3Id,
      seed: 'seed-live',
      clock: () => new Date(Date.now() - 60_000),
    });
    await answer(live.id, student3Id, await loadSnapshot(live.id, q1.id), ['A'], new Date());

    const storedScores = await prisma.attempt.findMany({
      where: { id: { in: attemptIds } },
      select: { id: true, score: true },
    });
    const scoreById = new Map(storedScores.map((item) => [item.id, item.score]));
    expect(attemptIds.map((id) => scoreById.get(id))).toEqual([7, 0, 0, 0]);

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(result.summary).toStrictEqual({
      terminal: 4,
      submitted: 3,
      expired: 1,
      students: 2,
    });
    expect(result.questions).toStrictEqual([
      {
        key: expect.stringMatching(/^question:/),
        questionNumber: 1,
        text: 'Thủ đô nào đúng',
        type: 'SINGLE',
        points: 2,
        versionIndex: 1,
        versionCount: 1,
        sourceDeleted: false,
        attempts: 4,
        correct: 1,
        wrong: 1,
        blank: 2,
        correctRate: 0.25,
        options: [
          { text: 'A', isCorrect: true, picks: 1, rate: 0.25 },
          { text: 'B', isCorrect: false, picks: 1, rate: 0.25 },
          { text: 'C', isCorrect: false, picks: 0, rate: 0 },
        ],
        topWrong: { texts: ['B'], picks: 1, rate: 0.25 },
      },
      {
        key: expect.stringMatching(/^question:/),
        questionNumber: 2,
        text: 'Chọn các số chẵn',
        type: 'MULTI',
        points: 5,
        versionIndex: 1,
        versionCount: 1,
        sourceDeleted: false,
        attempts: 4,
        correct: 1,
        wrong: 2,
        blank: 1,
        correctRate: 0.25,
        options: [
          { text: 'A', isCorrect: true, picks: 3, rate: 0.75 },
          { text: 'B', isCorrect: true, picks: 1, rate: 0.25 },
          { text: 'C', isCorrect: false, picks: 1, rate: 0.25 },
          { text: 'D', isCorrect: false, picks: 0, rate: 0 },
        ],
        topWrong: { texts: ['C'], picks: 1, rate: 0.25 },
      },
    ]);

    const statsScore =
      result.questions[0].correct * result.questions[0].points +
      result.questions[1].correct * result.questions[1].points;
    expect(statsScore).toBe(storedScores.reduce((total, item) => total + (item.score ?? 0), 0));

    const liveStored = await prisma.attempt.findUniqueOrThrow({
      where: { id: live.id },
      select: { status: true },
    });
    expect(liveStored.status).toBe('IN_PROGRESS');

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(student1Id);
    expect(serialized).not.toContain(student2Id);
    expect(serialized).not.toContain(userNames[student1Id]);
    for (const attemptId of attemptIds) {
      expect(serialized).not.toContain(attemptId);
    }
  });

  it('tách phiên bản khi đổi đề, sắp latestAt theo startedAt, giữ snapshot K5 và đánh dấu câu gốc đã xóa', async () => {
    const examId = await seedExam('phien-ban', 180);
    const q1 = await seedQuestion(examId, 'v-q1', {
      text: 'Câu một bản cũ',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const q2 = await seedQuestion(examId, 'v-q2', {
      text: 'Câu hai giữ lại',
      order: 1,
      points: 3,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const q3 = await seedQuestion(examId, 'v-q3', {
      text: 'Câu ba sẽ bỏ',
      order: 2,
      points: 4,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });

    const oldAttempt = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-cu',
      clock: () => new Date('2026-12-01T10:00:00.000Z'),
    });
    await answer(
      oldAttempt.id,
      student1Id,
      await loadSnapshot(oldAttempt.id, q1.id),
      ['A'],
      new Date('2026-12-01T10:05:00.000Z'),
    );
    await answer(
      oldAttempt.id,
      student1Id,
      await loadSnapshot(oldAttempt.id, q3.id),
      ['B'],
      new Date('2026-12-01T10:06:00.000Z'),
    );
    await submit(oldAttempt.id, new Date('2026-12-01T12:30:00.000Z'));

    await prisma.question.update({
      where: { id: q1.id },
      data: { text: 'Câu một bản mới' },
    });
    await prisma.examQuestion.deleteMany({ where: { examId, questionId: q3.id } });

    const newAttempt = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-moi',
      clock: () => new Date('2026-12-01T11:00:00.000Z'),
    });
    await answer(
      newAttempt.id,
      student2Id,
      await loadSnapshot(newAttempt.id, q1.id),
      ['A'],
      new Date('2026-12-01T11:05:00.000Z'),
    );
    await answer(
      newAttempt.id,
      student2Id,
      await loadSnapshot(newAttempt.id, q2.id),
      ['B'],
      new Date('2026-12-01T11:06:00.000Z'),
    );
    await submit(newAttempt.id, new Date('2026-12-01T11:30:00.000Z'));

    await setSession(ownerId);
    const before = await getTeacherExamQuestionStats(examId);

    expect(before.questions.map((item) => item.text)).toEqual([
      'Câu một bản mới',
      'Câu một bản cũ',
      'Câu hai giữ lại',
      'Câu ba sẽ bỏ',
    ]);
    const [newVersion, oldVersion, q2Before, q3Before] = before.questions;
    expect(newVersion).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + q1.id + ':')),
      questionNumber: 1,
      text: 'Câu một bản mới',
      type: 'SINGLE',
      points: 2,
      versionIndex: 1,
      versionCount: 2,
      sourceDeleted: false,
      attempts: 1,
      correct: 1,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: true, picks: 1, rate: 1 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
    expect(oldVersion).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + q1.id + ':')),
      questionNumber: 1,
      text: 'Câu một bản cũ',
      type: 'SINGLE',
      points: 2,
      versionIndex: 2,
      versionCount: 2,
      sourceDeleted: false,
      attempts: 1,
      correct: 1,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: true, picks: 1, rate: 1 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
    expect(oldVersion.key).not.toBe(newVersion.key);
    expect(q2Before).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + q2.id + ':')),
      questionNumber: 2,
      text: 'Câu hai giữ lại',
      type: 'SINGLE',
      points: 3,
      versionIndex: 1,
      versionCount: 1,
      sourceDeleted: false,
      attempts: 2,
      correct: 0,
      wrong: 1,
      blank: 1,
      correctRate: 0,
      options: [
        { text: 'A', isCorrect: true, picks: 0, rate: 0 },
        { text: 'B', isCorrect: false, picks: 1, rate: 0.5 },
      ],
      topWrong: { texts: ['B'], picks: 1, rate: 0.5 },
    });
    expect(q3Before).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + q3.id + ':')),
      questionNumber: 3,
      text: 'Câu ba sẽ bỏ',
      type: 'SINGLE',
      points: 4,
      versionIndex: 1,
      versionCount: 1,
      sourceDeleted: false,
      attempts: 1,
      correct: 0,
      wrong: 1,
      blank: 0,
      correctRate: 0,
      options: [
        { text: 'A', isCorrect: true, picks: 0, rate: 0 },
        { text: 'B', isCorrect: false, picks: 1, rate: 1 },
      ],
      topWrong: { texts: ['B'], picks: 1, rate: 1 },
    });

    await prisma.question.update({
      where: { id: q1.id },
      data: { text: 'Câu một bị sửa sau nộp' },
    });
    await prisma.questionOption.updateMany({
      where: { questionId: q1.id },
      data: { text: 'Phương án nguồn đã sửa' },
    });
    await prisma.examQuestion.deleteMany({ where: { examId, questionId: q2.id } });
    await prisma.question.delete({ where: { id: q2.id } });

    const after = await getTeacherExamQuestionStats(examId);
    expect(after.questions).toHaveLength(4);
    expect(after.questions.some((item) => item.text.includes('bị sửa sau nộp'))).toBe(false);
    expect(after.questions.find((item) => item.text === 'Câu một bản mới')).toStrictEqual(
      newVersion,
    );
    expect(after.questions.find((item) => item.text === 'Câu một bản cũ')).toStrictEqual(
      oldVersion,
    );
    const q2After = after.questions.find((item) => item.text === 'Câu hai giữ lại');
    expect(q2After).toStrictEqual({
      ...q2Before,
      questionNumber: 3,
      key: expect.stringMatching(/^deleted:/),
      sourceDeleted: true,
    });
    expect(after.questions.find((item) => item.text === 'Câu ba sẽ bỏ')).toStrictEqual({
      ...q3Before,
      questionNumber: 2,
    });
  });

  it('đọc summary, câu và phương án trong một giao dịch RepeatableRead', async () => {
    const examId = await seedExam('snapshot-doc');
    await setSession(ownerId);

    const originalTransaction = prisma.$transaction.bind(prisma) as (
      ...args: unknown[]
    ) => Promise<unknown>;
    let observedBatchSize = 0;
    let observedOptions: { isolationLevel?: unknown } | undefined;
    const transactionSpy = vi.spyOn(prisma, '$transaction').mockImplementation(((
      ...args: unknown[]
    ) => {
      observedBatchSize = Array.isArray(args[0]) ? args[0].length : 0;
      observedOptions = args[1] as { isolationLevel?: unknown } | undefined;
      return originalTransaction(...args);
    }) as unknown as typeof prisma.$transaction);

    let result: Awaited<ReturnType<typeof getTeacherExamQuestionStats>>;
    try {
      result = await getTeacherExamQuestionStats(examId);
    } finally {
      transactionSpy.mockRestore();
    }

    expect(result).toStrictEqual({
      summary: { terminal: 0, submitted: 0, expired: 0, students: 0 },
      questions: [],
    });
    expect(observedBatchSize).toBe(2);
    expect(observedOptions?.isolationLevel).toBe(Prisma.TransactionIsolationLevel.RepeatableRead);
  });

  it('sắp phiên bản theo startedAt lớn nhất của từng phiên bản', async () => {
    const examId = await seedExam('latest-at-max');
    const question = await seedQuestion(examId, 'latest-max-q', {
      text: 'Câu theo startedAt',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });

    for (const [seed, studentId, time] of [
      ['seed-v1-som', student1Id, '2026-12-05T10:00:00.000Z'],
      ['seed-v1-muon', student2Id, '2026-12-05T10:30:00.000Z'],
    ] as const) {
      const startedMs = new Date(time).getTime();
      const attempt = await startAttempt({
        examId,
        studentId,
        seed,
        clock: () => new Date(startedMs),
      });
      await answer(
        attempt.id,
        studentId,
        await loadSnapshot(attempt.id, question.id),
        ['A'],
        new Date(startedMs + 60_000),
      );
      await submit(attempt.id, new Date(startedMs + 120_000));
    }

    await prisma.question.update({ where: { id: question.id }, data: { points: 3 } });
    const middle = await startAttempt({
      examId,
      studentId: student3Id,
      seed: 'seed-v2-giua',
      clock: () => new Date('2026-12-05T10:15:00.000Z'),
    });
    await answer(
      middle.id,
      student3Id,
      await loadSnapshot(middle.id, question.id),
      ['A'],
      new Date('2026-12-05T10:16:00.000Z'),
    );
    await submit(middle.id, new Date('2026-12-05T10:17:00.000Z'));

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(
      result.questions.map((item) => [
        item.points,
        item.attempts,
        item.versionIndex,
        item.questionNumber,
      ]),
    ).toEqual([
      [2, 2, 1, 1],
      [3, 1, 2, 1],
    ]);
  });

  it('tự chốt lượt hết hạn và chỉ tính đáp án lưu trước expiresAt', async () => {
    const examId = await seedExam('het-han', 60);
    const qAfter = await seedQuestion(examId, 'late-after', {
      text: 'Lưu sau hạn',
      order: 0,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const qEqual = await seedQuestion(examId, 'late-equal', {
      text: 'Lưu đúng mốc hạn',
      order: 1,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const qBefore = await seedQuestion(examId, 'late-before', {
      text: 'Lưu trước hạn',
      order: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });

    const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const started = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-het-han',
      clock: () => startedAt,
    });
    const expiresAt = started.expiresAt;
    const snapAfter = await loadSnapshot(started.id, qAfter.id);
    const snapEqual = await loadSnapshot(started.id, qEqual.id);
    const snapBefore = await loadSnapshot(started.id, qBefore.id);

    await prisma.attemptAnswer.create({
      data: {
        attemptId: started.id,
        attemptQuestionId: snapAfter.id,
        selectedOptionIds: [snapAfter.options.find((item) => item.text === 'A')!.id],
        savedAt: new Date(expiresAt.getTime() + 1000),
      },
    });
    await prisma.attemptAnswer.create({
      data: {
        attemptId: started.id,
        attemptQuestionId: snapEqual.id,
        selectedOptionIds: [snapEqual.options.find((item) => item.text === 'A')!.id],
        savedAt: expiresAt,
      },
    });
    await answer(started.id, student1Id, snapBefore, ['A'], new Date(expiresAt.getTime() - 1));

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(result.summary).toStrictEqual({
      terminal: 1,
      submitted: 0,
      expired: 1,
      students: 1,
    });
    expect(result.questions.map((item) => item.text)).toEqual([
      'Lưu sau hạn',
      'Lưu đúng mốc hạn',
      'Lưu trước hạn',
    ]);
    expect(result.questions[0]).toMatchObject({
      attempts: 1,
      correct: 0,
      wrong: 0,
      blank: 1,
      correctRate: 0,
      options: [
        { text: 'A', isCorrect: true, picks: 0, rate: 0 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
    expect(result.questions[1]).toMatchObject({
      attempts: 1,
      correct: 0,
      wrong: 0,
      blank: 1,
      correctRate: 0,
      options: [
        { text: 'A', isCorrect: true, picks: 0, rate: 0 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
    expect(result.questions[2]).toMatchObject({
      attempts: 1,
      correct: 1,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: true, picks: 1, rate: 1 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });

    const storedAttempt = await prisma.attempt.findUniqueOrThrow({
      where: { id: started.id },
      select: { status: true, submittedAt: true },
    });
    expect(storedAttempt.status).toBe('EXPIRED');
    expect(storedAttempt.submittedAt?.toISOString()).toBe(expiresAt.toISOString());
    const storedQuestions = await prisma.attemptQuestion.findMany({
      where: { id: { in: [snapAfter.id, snapEqual.id, snapBefore.id] } },
      select: { id: true, isCorrect: true },
    });
    const correctById = new Map(storedQuestions.map((item) => [item.id, item.isCorrect]));
    expect(correctById.get(snapAfter.id)).toBe(false);
    expect(correctById.get(snapEqual.id)).toBe(false);
    expect(correctById.get(snapBefore.id)).toBe(true);
  });

  it('gộp cùng phiên bản khi sourceOptionId đổi nhưng nội dung không đổi', async () => {
    const examId = await seedExam('doi-option-id');
    const question = await seedQuestion(examId, 'opt-q', {
      text: 'Câu giữ nguyên nội dung',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });

    const first = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-opt-mot',
      clock: () => new Date('2026-12-01T04:00:00.000Z'),
    });
    await answer(
      first.id,
      student1Id,
      await loadSnapshot(first.id, question.id),
      ['A'],
      new Date('2026-12-01T04:05:00.000Z'),
    );
    await submit(first.id, new Date('2026-12-01T04:10:00.000Z'));

    await prisma.$transaction(async (transaction) => {
      await transaction.questionOption.deleteMany({ where: { questionId: question.id } });
      await transaction.questionOption.createMany({
        data: [
          { questionId: question.id, text: 'B', isCorrect: false, sortOrder: 1 },
          { questionId: question.id, text: 'A', isCorrect: true, sortOrder: 0 },
        ],
      });
    });

    const second = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-opt-hai',
      clock: () => new Date('2026-12-01T04:30:00.000Z'),
    });
    await answer(
      second.id,
      student2Id,
      await loadSnapshot(second.id, question.id),
      ['A'],
      new Date('2026-12-01T04:35:00.000Z'),
    );
    await submit(second.id, new Date('2026-12-01T04:40:00.000Z'));

    const displayOrder = (snapshot: Awaited<ReturnType<typeof loadSnapshot>>) =>
      [...snapshot.options]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((option) => option.text)
        .join('');
    const firstSnapshot = await loadSnapshot(first.id, question.id);
    const secondSnapshot = await loadSnapshot(second.id, question.id);
    await prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`
        UPDATE "AttemptOption"
        SET "sortOrder" = "sortOrder" + 100
        WHERE "attemptQuestionId" = ${firstSnapshot.id}
      `;
      await transaction.$executeRaw`
        UPDATE "AttemptOption"
        SET "sortOrder" = CASE text WHEN 'A' THEN 0 ELSE 1 END
        WHERE "attemptQuestionId" = ${firstSnapshot.id}
      `;
      await transaction.$executeRaw`
        UPDATE "AttemptOption"
        SET "sortOrder" = "sortOrder" + 100
        WHERE "attemptQuestionId" = ${secondSnapshot.id}
      `;
      await transaction.$executeRaw`
        UPDATE "AttemptOption"
        SET "sortOrder" = CASE text WHEN 'A' THEN 1 ELSE 0 END
        WHERE "attemptQuestionId" = ${secondSnapshot.id}
      `;
    });
    expect(displayOrder(await loadSnapshot(first.id, question.id))).toBe('AB');
    expect(displayOrder(await loadSnapshot(second.id, question.id))).toBe('BA');

    const sourceOptionIds = await prisma.attemptOption.findMany({
      where: { attemptQuestion: { sourceQuestionId: question.id } },
      select: { sourceOptionId: true },
    });
    expect(new Set(sourceOptionIds.map((item) => item.sourceOptionId)).size).toBe(4);

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]).toMatchObject({
      text: 'Câu giữ nguyên nội dung',
      versionCount: 1,
      attempts: 2,
      correct: 2,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: true, picks: 2, rate: 1 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
  });

  it('tách phiên bản khi chỉ đổi đáp án đúng của phương án', async () => {
    const examId = await seedExam('doi-phuong-an');
    const question = await seedQuestion(examId, 'opt-version-q', {
      text: 'Câu giữ nguyên văn bản',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
        { text: 'C', isCorrect: false },
      ],
    });

    const first = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-opt-v1',
      clock: () => new Date('2026-12-02T08:00:00.000Z'),
    });
    await answer(
      first.id,
      student1Id,
      await loadSnapshot(first.id, question.id),
      ['A'],
      new Date('2026-12-02T08:05:00.000Z'),
    );
    await submit(first.id, new Date('2026-12-02T08:10:00.000Z'));

    await prisma.questionOption.updateMany({
      where: { questionId: question.id, text: 'A' },
      data: { isCorrect: false },
    });
    await prisma.questionOption.updateMany({
      where: { questionId: question.id, text: 'B' },
      data: { isCorrect: true },
    });

    const second = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-opt-v2',
      clock: () => new Date('2026-12-02T09:00:00.000Z'),
    });
    await answer(
      second.id,
      student2Id,
      await loadSnapshot(second.id, question.id),
      ['B'],
      new Date('2026-12-02T09:05:00.000Z'),
    );
    await submit(second.id, new Date('2026-12-02T09:10:00.000Z'));

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(result.questions).toHaveLength(2);
    const [newest, oldest] = result.questions;
    expect(newest.key).not.toBe(oldest.key);
    expect(newest).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + question.id + ':')),
      questionNumber: 1,
      text: 'Câu giữ nguyên văn bản',
      type: 'SINGLE',
      points: 2,
      versionIndex: 1,
      versionCount: 2,
      sourceDeleted: false,
      attempts: 1,
      correct: 1,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: false, picks: 0, rate: 0 },
        { text: 'B', isCorrect: true, picks: 1, rate: 1 },
        { text: 'C', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
    expect(oldest).toStrictEqual({
      key: expect.stringMatching(new RegExp('^question:' + question.id + ':')),
      questionNumber: 1,
      text: 'Câu giữ nguyên văn bản',
      type: 'SINGLE',
      points: 2,
      versionIndex: 2,
      versionCount: 2,
      sourceDeleted: false,
      attempts: 1,
      correct: 1,
      wrong: 0,
      blank: 0,
      correctRate: 1,
      options: [
        { text: 'A', isCorrect: true, picks: 1, rate: 1 },
        { text: 'B', isCorrect: false, picks: 0, rate: 0 },
        { text: 'C', isCorrect: false, picks: 0, rate: 0 },
      ],
      topWrong: null,
    });
  });

  it('tách phiên bản khi đổi riêng từng trường nội dung của câu hoặc phương án', async () => {
    const examId = await seedExam('fingerprint-fields');
    const pointsQuestion = await seedQuestion(examId, 'fp-points', {
      text: 'Đổi điểm',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const typeQuestion = await seedQuestion(examId, 'fp-type', {
      text: 'Đổi loại',
      type: 'SINGLE',
      order: 1,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const optionTextQuestion = await seedQuestion(examId, 'fp-option-text', {
      text: 'Đổi chữ phương án',
      order: 2,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const addOptionQuestion = await seedQuestion(examId, 'fp-add-option', {
      text: 'Thêm phương án',
      order: 3,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const removeOptionQuestion = await seedQuestion(examId, 'fp-remove-option', {
      text: 'Bỏ phương án',
      order: 4,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const questions = [
      pointsQuestion,
      typeQuestion,
      optionTextQuestion,
      addOptionQuestion,
      removeOptionQuestion,
    ];

    const first = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-fp-v1',
      clock: () => new Date('2026-12-06T08:00:00.000Z'),
    });
    for (const question of questions) {
      await answer(
        first.id,
        student1Id,
        await loadSnapshot(first.id, question.id),
        ['A'],
        new Date('2026-12-06T08:05:00.000Z'),
      );
    }
    await submit(first.id, new Date('2026-12-06T08:10:00.000Z'));

    await prisma.question.update({
      where: { id: pointsQuestion.id },
      data: { points: 3 },
    });
    await prisma.question.update({
      where: { id: typeQuestion.id },
      data: { type: 'MULTI' },
    });
    await prisma.questionOption.updateMany({
      where: { questionId: optionTextQuestion.id, text: 'B' },
      data: { text: 'B đổi' },
    });
    await prisma.questionOption.create({
      data: {
        questionId: addOptionQuestion.id,
        text: 'C',
        isCorrect: false,
        sortOrder: 2,
      },
    });
    await prisma.questionOption.deleteMany({
      where: { questionId: removeOptionQuestion.id, text: 'B' },
    });

    const second = await startAttempt({
      examId,
      studentId: student2Id,
      seed: 'seed-fp-v2',
      clock: () => new Date('2026-12-06T09:00:00.000Z'),
    });
    for (const question of questions) {
      await answer(
        second.id,
        student2Id,
        await loadSnapshot(second.id, question.id),
        ['A'],
        new Date('2026-12-06T09:05:00.000Z'),
      );
    }
    await submit(second.id, new Date('2026-12-06T09:10:00.000Z'));

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);

    expect(result.questions).toHaveLength(10);
    const versionsOf = (questionId: string) =>
      result.questions.filter((item) => item.key.startsWith(`question:${questionId}:`));
    for (const question of questions) {
      const versions = versionsOf(question.id);
      expect(versions).toHaveLength(2);
      expect(versions.map((item) => item.versionIndex)).toEqual([1, 2]);
      expect(versions.map((item) => item.versionCount)).toEqual([2, 2]);
      expect(versions.map((item) => item.attempts)).toEqual([1, 1]);
    }

    const [pointsNew, pointsOld] = versionsOf(pointsQuestion.id);
    expect([pointsNew.points, pointsOld.points]).toEqual([3, 2]);
    const [typeNew, typeOld] = versionsOf(typeQuestion.id);
    expect([typeNew.type, typeOld.type]).toEqual(['MULTI', 'SINGLE']);
    const [optionTextNew, optionTextOld] = versionsOf(optionTextQuestion.id);
    expect(optionTextNew.options.map((item) => item.text)).toEqual(['A', 'B đổi']);
    expect(optionTextOld.options.map((item) => item.text)).toEqual(['A', 'B']);
    const [addNew, addOld] = versionsOf(addOptionQuestion.id);
    expect(addNew.options.map((item) => item.text)).toEqual(['A', 'B', 'C']);
    expect(addOld.options.map((item) => item.text)).toEqual(['A', 'B']);
    const [removeNew, removeOld] = versionsOf(removeOptionQuestion.id);
    expect(removeNew.options.map((item) => item.text)).toEqual(['A']);
    expect(removeOld.options.map((item) => item.text)).toEqual(['A', 'B']);
  });

  it('DTO không chứa mã/tên học viên hay mã lượt và có hình dạng ổn định', async () => {
    const examId = await seedExam('dto');
    const question = await seedQuestion(examId, 'dto-q', {
      text: 'Câu DTO',
      order: 0,
      points: 2,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });

    const attempt = await startAttempt({
      examId,
      studentId: student1Id,
      seed: 'seed-dto',
      clock: () => new Date('2026-12-03T08:00:00.000Z'),
    });
    await answer(
      attempt.id,
      student1Id,
      await loadSnapshot(attempt.id, question.id),
      ['A'],
      new Date('2026-12-03T08:05:00.000Z'),
    );
    await submit(attempt.id, new Date('2026-12-03T08:10:00.000Z'));

    await setSession(ownerId);
    const result = await getTeacherExamQuestionStats(examId);
    expect(Object.keys(result)).toEqual(['summary', 'questions']);
    expect(Object.keys(result.questions[0])).toEqual([
      'key',
      'questionNumber',
      'text',
      'type',
      'points',
      'versionIndex',
      'versionCount',
      'sourceDeleted',
      'attempts',
      'correct',
      'wrong',
      'blank',
      'correctRate',
      'options',
      'topWrong',
    ]);

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(student1Id);
    expect(serialized).not.toContain(userNames[student1Id]);
    expect(serialized).not.toContain(attempt.id);
    expect(serialized).not.toContain(ownerId);

    expect({
      ...result,
      questions: result.questions.map((item) => ({ ...item, key: '<key>' })),
    }).toMatchInlineSnapshot(`
      {
        "questions": [
          {
            "attempts": 1,
            "blank": 0,
            "correct": 1,
            "correctRate": 1,
            "key": "<key>",
            "options": [
              {
                "isCorrect": true,
                "picks": 1,
                "rate": 1,
                "text": "A",
              },
              {
                "isCorrect": false,
                "picks": 0,
                "rate": 0,
                "text": "B",
              },
            ],
            "points": 2,
            "questionNumber": 1,
            "sourceDeleted": false,
            "text": "Câu DTO",
            "topWrong": null,
            "type": "SINGLE",
            "versionCount": 1,
            "versionIndex": 1,
            "wrong": 0,
          },
        ],
        "summary": {
          "expired": 0,
          "students": 1,
          "submitted": 1,
          "terminal": 1,
        },
      }
    `);
  });

  it('xử lý 100 lượt x 50 câu trong ngưỡng sanity của integration test', async () => {
    const examId = await seedExam('hieu-nang');
    const baseTime = new Date('2026-12-04T10:00:00.000Z');
    const attempts: Prisma.AttemptCreateManyInput[] = Array.from({ length: 100 }, (_, index) => ({
      id: 'attempt_' + suffix + '_perf_' + index,
      examId,
      studentId: student1Id,
      attemptNumber: index + 1,
      status: index % 2 === 0 ? 'SUBMITTED' : 'EXPIRED',
      seed: 'perf-' + index,
      startedAt: new Date(baseTime.getTime() + index * 1000),
      expiresAt: new Date(baseTime.getTime() + index * 1000 + 3_600_000),
      submittedAt: new Date(baseTime.getTime() + index * 1000 + 1_800_000),
      score: 50,
      maxScore: 100,
      allowReview: false,
      durationSeconds: 3600,
      extraSeconds: 0,
      windowClosesAt: new Date('2099-01-01T00:00:00.000Z'),
    }));
    await prisma.attempt.createMany({ data: attempts });

    await prisma.$executeRaw`
        INSERT INTO "AttemptQuestion"
          (id, "attemptId", "sourceQuestionId", text, type, "points", "sortOrder", "awardedPoints", "isCorrect")
        SELECT
          a.id || '_q_' || g.q,
          a.id,
          NULL,
          'Câu ' || g.q,
          'SINGLE',
          2,
          g.q - 1,
          CASE WHEN (a."attemptNumber" + g.q) % 2 = 0 THEN 2 ELSE 0 END,
          (a."attemptNumber" + g.q) % 2 = 0
        FROM "Attempt" a
        CROSS JOIN generate_series(1, 50) AS g(q)
        WHERE a."examId" = ${examId}
      `;

    await prisma.$executeRaw`
        INSERT INTO "AttemptOption"
          (id, "attemptQuestionId", "sourceOptionId", text, "isCorrect", "sortOrder")
        SELECT
          aq.id || '_o_' || g.o,
          aq.id,
          NULL,
          CASE g.o WHEN 1 THEN 'A' WHEN 2 THEN 'B' WHEN 3 THEN 'C' ELSE 'D' END,
          g.o = 1,
          g.o - 1
        FROM "AttemptQuestion" aq
        JOIN "Attempt" a ON a.id = aq."attemptId"
        CROSS JOIN generate_series(1, 4) AS g(o)
        WHERE a."examId" = ${examId}
      `;

    await prisma.$executeRaw`
        INSERT INTO "AttemptAnswer"
          (id, "attemptId", "attemptQuestionId", "selectedOptionIds", "savedAt", "clientSeq", "clientId")
        SELECT
          aq.id || '_ans',
          aq."attemptId",
          aq.id,
          ARRAY[
            CASE
              WHEN (a."attemptNumber" + aq."sortOrder" + 1) % 2 = 0 THEN aq.id || '_o_1'
              ELSE aq.id || '_o_2'
            END
          ],
          a."startedAt" + interval '5 minutes',
          1,
          'perf'
        FROM "AttemptQuestion" aq
        JOIN "Attempt" a ON a.id = aq."attemptId"
        WHERE a."examId" = ${examId}
      `;

    await setSession(ownerId);
    const startedAt = performance.now();
    const result = await getTeacherExamQuestionStats(examId);
    const elapsedMs = performance.now() - startedAt;

    expect(result.summary).toStrictEqual({
      terminal: 100,
      submitted: 50,
      expired: 50,
      students: 1,
    });
    expect(result.questions).toHaveLength(50);
    expect(result.questions.map((item) => item.questionNumber)).toEqual(
      Array.from({ length: 50 }, (_, index) => index + 1),
    );
    for (const item of result.questions) {
      expect(item).toMatchObject({
        attempts: 100,
        correct: 50,
        wrong: 50,
        blank: 0,
        correctRate: 0.5,
        sourceDeleted: true,
        versionIndex: 1,
        versionCount: 1,
        options: [
          { text: 'A', isCorrect: true, picks: 50, rate: 0.5 },
          { text: 'B', isCorrect: false, picks: 50, rate: 0.5 },
          { text: 'C', isCorrect: false, picks: 0, rate: 0 },
          { text: 'D', isCorrect: false, picks: 0, rate: 0 },
        ],
        topWrong: { texts: ['B'], picks: 50, rate: 0.5 },
      });
    }
    // Sanity bound; tránh test treo vô hạn và chứng minh truy vấn chạy xong.
    expect(elapsedMs).toBeLessThan(5_000);
  }, 60_000);
});
