import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'clsaccess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
  currentId: '',
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (role !== 'STUDENT') throw new Error('UNEXPECTED_ROLE_' + role);
    return { id: ctx.currentId, name: 'Hoc vien', username: 'student', role: 'STUDENT' };
  },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  },
}));

import { getPrisma } from '@/features/shared/db';
import {
  AttemptStartError,
  finalizeAttempt,
  saveAnswer,
  startAttempt,
} from '@/features/attempts/lib/attempt-service';
import { submitAttempt } from '@/features/attempts/lib/attempt-service';
import { getStudentAttempt, listStudentExams } from '@/features/attempts/queries';

const prisma = getPrisma();
const suffix = ctx.suffix;
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const studentBId = 'user_' + suffix + '_student_b';
const outsiderId = 'user_' + suffix + '_outsider';
const classAId = 'class_' + suffix + '_a';
const classBId = 'class_' + suffix + '_b';
const questionId = 'question_' + suffix;

const examAId = 'exam_' + suffix + '_a';
const examBId = 'exam_' + suffix + '_b';
const publicExamId = 'exam_' + suffix + '_public';
const removalExamId = 'exam_' + suffix + '_removal';
const multiExamId = 'exam_' + suffix + '_multi';
const toggleExamId = 'exam_' + suffix + '_toggle';
const hiddenExamId = 'exam_' + suffix + '_hidden';
const publicToClassExamId = 'exam_' + suffix + '_public_to_class';

const opensAt = new Date('2026-01-01T00:00:00.000Z');
const closesAt = new Date('2099-01-01T00:00:00.000Z');

async function cleanup() {
  const examIds = [
    examAId,
    examBId,
    publicExamId,
    removalExamId,
    multiExamId,
    toggleExamId,
    hiddenExamId,
    publicToClassExamId,
  ];
  await prisma.attemptAnswer.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
  await prisma.attemptQuestion.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
  await prisma.attempt.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.examQuestion.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.examClass.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.exam.deleteMany({ where: { id: { in: examIds } } });
  await prisma.questionOption.deleteMany({ where: { questionId } });
  await prisma.question.deleteMany({ where: { id: questionId } });
  await prisma.classMember.deleteMany({ where: { classId: { in: [classAId, classBId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [classAId, classBId] } } });
  await prisma.user.deleteMany({
    where: { id: { in: [teacherId, studentId, studentBId, outsiderId] } },
  });
}

async function seedExam(id: string, title: string, classId?: string) {
  await prisma.exam.create({
    data: {
      id,
      authorId: teacherId,
      title,
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt,
      closesAt,
      questions: { create: { questionId, sortOrder: 0 } },
      ...(classId ? { classes: { create: { classId } } } : {}),
    },
  });
}

beforeAll(async () => {
  ctx.currentId = studentId;
  await cleanup();
  await prisma.user.createMany({
    data: [
      {
        id: teacherId,
        username: 'teacher_' + suffix,
        name: 'Giao vien',
        passwordHash: 'hash',
        role: 'TEACHER',
      },
      {
        id: studentId,
        username: 'student_' + suffix,
        name: 'Hoc vien',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
      {
        id: studentBId,
        username: 'studentb_' + suffix,
        name: 'Hoc vien lop Beta',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
      {
        id: outsiderId,
        username: 'outsider_' + suffix,
        name: 'Ngoai lop',
        passwordHash: 'hash',
        role: 'STUDENT',
      },
    ],
  });
  await prisma.class.createMany({
    data: [
      { id: classAId, ownerId: teacherId, name: 'Alpha' },
      { id: classBId, ownerId: teacherId, name: 'Beta' },
    ],
  });
  await prisma.classMember.createMany({
    data: [
      { classId: classAId, studentId },
      { classId: classBId, studentId },
      { classId: classBId, studentId: studentBId },
    ],
  });
  await prisma.question.create({
    data: {
      id: questionId,
      authorId: teacherId,
      text: 'Cau hoi',
      type: 'SINGLE',
      points: 5,
      options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 0 }] },
    },
  });
  await seedExam(examAId, 'De lop Alpha', classAId);
  await seedExam(examBId, 'De lop Beta', classBId);
  await seedExam(publicExamId, 'De cong khai');
  await seedExam(removalExamId, 'De xoa thanh vien', classAId);
  await seedExam(multiExamId, 'De nhieu lop');
  await prisma.examClass.createMany({
    data: [
      { examId: multiExamId, classId: classAId },
      { examId: multiExamId, classId: classBId },
    ],
  });
  await seedExam(toggleExamId, 'De doi cong khai', classAId);
  await seedExam(publicToClassExamId, 'De doi cong khai sang co lop');
  await prisma.exam.create({
    data: {
      id: hiddenExamId,
      authorId: teacherId,
      title: 'De an',
      durationMinutes: 30,
      maxAttempts: 2,
      opensAt,
      closesAt,
      hiddenFromStudents: true,
      questions: { create: { questionId, sortOrder: 0 } },
    },
  });
});

afterAll(async () => {
  await cleanup();
});

describe('listStudentExams theo lop', () => {
  it('an de co lop voi hoc vien ngoai lop', async () => {
    ctx.currentId = outsiderId;
    const exams = await listStudentExams();
    expect(exams.map((exam) => exam.id)).not.toContain(examAId);
  });

  it('hien de co lop voi thanh vien', async () => {
    ctx.currentId = studentId;
    const exams = await listStudentExams();
    expect(exams.map((exam) => exam.id)).toContain(examAId);
  });

  it('de khong gan lop van hien cho hoc vien khong thuoc lop nao', async () => {
    ctx.currentId = outsiderId;
    const exams = await listStudentExams();
    expect(exams.map((exam) => exam.id)).toContain(publicExamId);
  });

  it('hoc vien thuoc nhieu lop van thay de cua lop thu hai', async () => {
    ctx.currentId = studentId;
    const exams = await listStudentExams();
    expect(exams.map((exam) => exam.id)).toContain(examBId);
  });

  it('de an khong hien trong danh sach', async () => {
    ctx.currentId = studentId;
    const exams = await listStudentExams();
    expect(exams.map((exam) => exam.id)).not.toContain(hiddenExamId);
  });

  it('doi de tu cong khai sang co lop khi hoc vien ngoai lop dang lam: van thay lam tiep, luu/nop duoc, het luot cu thi khong bat dau moi', async () => {
    ctx.currentId = outsiderId;
    const started = await startAttempt({ examId: publicToClassExamId, studentId: outsiderId });
    const question = started.questions[0];

    await prisma.examClass.create({ data: { examId: publicToClassExamId, classId: classAId } });

    const exams = await listStudentExams();
    const listed = exams.find((exam) => exam.id === publicToClassExamId);
    expect(listed?.activeAttemptId).toBe(started.id);

    // Ngoại lệ: bị xóa khỏi lớp (đề không bị ẩn) vẫn mở thẳng URL lượt đang làm được.
    const direct = await getStudentAttempt(started.id);
    expect(direct.attempt.id).toBe(started.id);

    const resumed = await startAttempt({ examId: publicToClassExamId, studentId: outsiderId });
    expect(resumed.id).toBe(started.id);

    await saveAnswer({
      attemptId: resumed.id,
      studentId: outsiderId,
      questionId: question.id,
      optionIds: [question.options[0].id],
      clientSeq: 1,
      clientId: 'public-to-class-resume',
    });
    const submitted = await submitAttempt({ attemptId: resumed.id, studentId: outsiderId });
    expect(submitted.status).toBe('SUBMITTED');

    const after = await listStudentExams();
    const afterListed = after.find((exam) => exam.id === publicToClassExamId);
    expect(afterListed?.activeAttemptId).toBeNull();
    expect(afterListed?.latestAttemptStatus).toBe('SUBMITTED');
    expect(afterListed?.attemptsUsed).toBe(1);

    await expect(
      startAttempt({ examId: publicToClassExamId, studentId: outsiderId }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
  it('DTO listStudentExams khong lo classIds hay ten lop', async () => {
    ctx.currentId = studentId;
    const exams = await listStudentExams();
    expect(exams.length).toBeGreaterThan(0);
    const allowedKeys = [
      'id',
      'title',
      'durationMinutes',
      'questionCount',
      'maxScore',
      'maxAttempts',
      'attemptsUsed',
      'activeAttemptId',
      'latestAttemptId',
      'latestAttemptStatus',
      'openAt',
      'closeAt',
      'status',
      'windowClosesAt',
      'serverNow',
      'allowReview',
    ].sort();
    for (const exam of exams) {
      expect(Object.keys(exam).sort()).toEqual(allowedKeys);
      const json = JSON.stringify(exam);
      expect(json).not.toContain('classIds');
      expect(json).not.toContain('className');
      expect(json).not.toContain('"classes"');
      expect(json).not.toContain(classAId);
      expect(json).not.toContain(classBId);
    }
  });
  it('doi de tu co lop sang cong khai doi danh sach va giu diem cu', async () => {
    ctx.currentId = studentId;
    const attempt = await startAttempt({ examId: toggleExamId, studentId });
    const question = attempt.questions[0];
    await saveAnswer({
      attemptId: attempt.id,
      studentId,
      questionId: question.id,
      optionIds: [question.options[0].id],
      clientSeq: 1,
      clientId: 'toggle-before',
    });
    const status = await prisma.$transaction((tx) =>
      finalizeAttempt(tx, attempt.id, 'SUBMITTED', new Date()),
    );
    expect(status).toBe('SUBMITTED');
    const scoreBefore = await prisma.attempt.findUniqueOrThrow({
      where: { id: attempt.id },
      select: { score: true },
    });
    expect(scoreBefore.score).toBe(5);

    await prisma.examClass.deleteMany({ where: { examId: toggleExamId } });
    ctx.currentId = outsiderId;
    expect((await listStudentExams()).some((exam) => exam.id === toggleExamId)).toBe(true);

    await prisma.examClass.create({ data: { examId: toggleExamId, classId: classAId } });
    ctx.currentId = outsiderId;
    expect((await listStudentExams()).some((exam) => exam.id === toggleExamId)).toBe(false);

    const scoreAfter = await prisma.attempt.findUniqueOrThrow({
      where: { id: attempt.id },
      select: { score: true },
    });
    expect(scoreAfter.score).toBe(5);
  });
});

describe('startAttempt theo lop', () => {
  it('ngoai lop nem NOT_FOUND', async () => {
    ctx.currentId = outsiderId;
    await expect(startAttempt({ examId: examAId, studentId: outsiderId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('thanh vien bat dau duoc', async () => {
    ctx.currentId = studentId;
    const attempt = await startAttempt({ examId: examAId, studentId });
    expect(attempt.examId).toBe(examAId);
    expect(attempt.studentId).toBe(studentId);
  });

  it('de khong gan lop van startAttempt duoc voi nguoi ngoai', async () => {
    ctx.currentId = outsiderId;
    const attempt = await startAttempt({ examId: publicExamId, studentId: outsiderId });
    expect(attempt.examId).toBe(publicExamId);
  });

  it('startAttempt de an nem NOT_FOUND', async () => {
    ctx.currentId = studentId;
    await expect(startAttempt({ examId: hiddenExamId, studentId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep', async () => {
    ctx.currentId = studentId;
    // ensure member exists for this self-contained case
    await prisma.classMember.createMany({
      data: [{ classId: classAId, studentId }],
      skipDuplicates: true,
    });

    const attempt = await startAttempt({ examId: removalExamId, studentId });
    const question = attempt.questions[0];
    const optionId = question.options[0].id;

    await prisma.classMember.deleteMany({ where: { classId: classAId, studentId } });

    const result = await saveAnswer({
      attemptId: attempt.id,
      studentId,
      questionId: question.id,
      optionIds: [optionId],
      clientSeq: 1,
      clientId: 'after-removal',
    });
    expect(result).toEqual({ status: 'saved' });

    const exams = await listStudentExams();
    const hidden = exams.find((exam) => exam.id === removalExamId);
    expect(hidden?.activeAttemptId).toBe(attempt.id);
  });

  it('bi xoa khoi lop khi dang lam startAttempt tra luot cu va nop duoc', async () => {
    ctx.currentId = studentId;
    // self-contained: ensure in-progress attempt exists and student is outside class
    await prisma.classMember.createMany({
      data: [{ classId: classAId, studentId }],
      skipDuplicates: true,
    });
    const started = await startAttempt({ examId: removalExamId, studentId });
    await prisma.classMember.deleteMany({ where: { classId: classAId, studentId } });

    const resumed = await startAttempt({ examId: removalExamId, studentId });
    expect(resumed.id).toBe(started.id);
    expect(resumed.status).toBe('IN_PROGRESS');

    const submitted = await submitAttempt({ attemptId: resumed.id, studentId });
    expect(submitted.status).toBe('SUBMITTED');
  });

  it('bi xoa khoi lop sau khi nop khong bat dau luot moi', async () => {
    ctx.currentId = studentId;
    await prisma.classMember.createMany({
      data: [{ classId: classAId, studentId }],
      skipDuplicates: true,
    });
    const started = await startAttempt({ examId: removalExamId, studentId });
    await prisma.classMember.deleteMany({ where: { classId: classAId, studentId } });
    await submitAttempt({ attemptId: started.id, studentId });
    await expect(startAttempt({ examId: removalExamId, studentId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('thanh vien cua mot trong nhieu lop bat dau duoc de gan nhieu lop', async () => {
    ctx.currentId = studentBId;
    const attempt = await startAttempt({ examId: multiExamId, studentId: studentBId });
    expect(attempt.examId).toBe(multiExamId);
    await expect(
      startAttempt({ examId: multiExamId, studentId: outsiderId }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('AttemptStartError', () => {
  it('giu ma NOT_FOUND cho ngoai lop', () => {
    const error = new AttemptStartError('NOT_FOUND');
    expect(error.code).toBe('NOT_FOUND');
  });
});
