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

import { getPrisma } from '@/features/shared/db';
import {
  AttemptStartError,
  saveAnswer,
  startAttempt,
} from '@/features/attempts/lib/attempt-service';
import { listStudentExams } from '@/features/attempts/queries';

const prisma = getPrisma();
const suffix = ctx.suffix;
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const outsiderId = 'user_' + suffix + '_outsider';
const classAId = 'class_' + suffix + '_a';
const classBId = 'class_' + suffix + '_b';
const questionId = 'question_' + suffix;

const examAId = 'exam_' + suffix + '_a';
const examBId = 'exam_' + suffix + '_b';
const publicExamId = 'exam_' + suffix + '_public';
const removalExamId = 'exam_' + suffix + '_removal';

const opensAt = new Date('2026-01-01T00:00:00.000Z');
const closesAt = new Date('2099-01-01T00:00:00.000Z');

async function cleanup() {
  const examIds = [examAId, examBId, publicExamId, removalExamId];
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
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, studentId, outsiderId] } } });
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

  it('da bat dau truoc khi bi xoa khoi lop van luu duoc dap an', async () => {
    ctx.currentId = studentId;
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
  });
});

describe('AttemptStartError', () => {
  it('giu ma NOT_FOUND cho ngoai lop', () => {
    const error = new AttemptStartError('NOT_FOUND');
    expect(error.code).toBe('NOT_FOUND');
  });
});
