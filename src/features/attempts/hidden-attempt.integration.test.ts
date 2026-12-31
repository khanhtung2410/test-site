import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'hiddenatt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
  currentId: '',
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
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
import { saveAnswer, startAttempt, submitAttempt } from '@/features/attempts/lib/attempt-service';
import { getStudentAttempt } from '@/features/attempts/queries';
import { submitAttemptAction } from '@/features/attempts/actions';

const prisma = getPrisma();
const suffix = ctx.suffix;
const teacherId = 'user_' + suffix + '_teacher';
const studentId = 'user_' + suffix + '_student';
const classId = 'class_' + suffix;
const questionId = 'question_' + suffix;

const hideExamId = 'exam_' + suffix + '_hide';
const restoreExamId = 'exam_' + suffix + '_restore';
const openExamId = 'exam_' + suffix + '_open';
const classExamId = 'exam_' + suffix + '_class';
const expiredExamId = 'exam_' + suffix + '_expired';
const submittedExamId = 'exam_' + suffix + '_submitted';
const actionLiveExamId = 'exam_' + suffix + '_action_live';
const actionExpiredExamId = 'exam_' + suffix + '_action_expired';
const actionSubmittedExamId = 'exam_' + suffix + '_action_submitted';
const examIds = [
  hideExamId,
  restoreExamId,
  openExamId,
  classExamId,
  expiredExamId,
  submittedExamId,
  actionLiveExamId,
  actionExpiredExamId,
  actionSubmittedExamId,
];

const opensAt = new Date('2026-01-01T00:00:00.000Z');
const closesAt = new Date('2099-01-01T00:00:00.000Z');

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
  await prisma.attemptQuestion.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
  await prisma.attempt.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.examQuestion.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.examClass.deleteMany({ where: { examId: { in: examIds } } });
  await prisma.exam.deleteMany({ where: { id: { in: examIds } } });
  await prisma.questionOption.deleteMany({ where: { questionId } });
  await prisma.question.deleteMany({ where: { id: questionId } });
  await prisma.classMember.deleteMany({ where: { classId } });
  await prisma.class.deleteMany({ where: { id: classId } });
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, studentId] } } });
}

async function seedExam(id: string, title: string, withClass = false) {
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
      ...(withClass ? { classes: { create: { classId } } } : {}),
    },
  });
}

const setHidden = (examId: string, hiddenFromStudents: boolean) =>
  prisma.exam.update({ where: { id: examId }, data: { hiddenFromStudents } });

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
    ],
  });
  await prisma.class.create({ data: { id: classId, ownerId: teacherId, name: 'Lop A1' } });
  await prisma.classMember.create({ data: { classId, studentId } });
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
  await seedExam(hideExamId, 'De bi an giua luot');
  await seedExam(restoreExamId, 'De an roi hien lai');
  await seedExam(openExamId, 'De khong an');
  await seedExam(classExamId, 'De co lop', true);
  await seedExam(expiredExamId, 'De het han khi bi an');
  await seedExam(submittedExamId, 'De da nop khi bi an');
  await seedExam(actionLiveExamId, 'De action con han');
  await seedExam(actionExpiredExamId, 'De action het han');
  await seedExam(actionSubmittedExamId, 'De action da nop');
});

afterAll(async () => {
  await cleanup();
});

describe('getStudentAttempt voi de bi an', () => {
  it('de bi an giua luot vao thang URL luot dang lam nhan 404', async () => {
    const attempt = await startAttempt({ examId: hideExamId, studentId });
    await setHidden(hideExamId, true);

    await expect(getStudentAttempt(attempt.id)).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('de khong an vao URL luot dang lam van vao duoc', async () => {
    const attempt = await startAttempt({ examId: openExamId, studentId });

    const dto = await getStudentAttempt(attempt.id);

    expect(dto.attempt.id).toBe(attempt.id);
    expect(dto.attempt.status).toBe('IN_PROGRESS');
  });

  it('de bi an roi hien lai thi vao lai duoc', async () => {
    const attempt = await startAttempt({ examId: restoreExamId, studentId });
    await setHidden(restoreExamId, true);
    await expect(getStudentAttempt(attempt.id)).rejects.toThrow('NEXT_NOT_FOUND');

    await setHidden(restoreExamId, false);
    const dto = await getStudentAttempt(attempt.id);

    expect(dto.attempt.id).toBe(attempt.id);
  });

  it('bi xoa khoi lop giua luot vao thang URL luot dang lam van vao duoc', async () => {
    const attempt = await startAttempt({ examId: classExamId, studentId });
    await prisma.classMember.deleteMany({ where: { classId, studentId } });

    const dto = await getStudentAttempt(attempt.id);

    expect(dto.attempt.id).toBe(attempt.id);
    expect(dto.attempt.status).toBe('IN_PROGRESS');
  });

  it('luot het han tren de bi an van duoc chot va chuyen ve ket qua', async () => {
    // Started 31 minutes ago on a 30 minute exam, so the attempt is already past its deadline.
    const attempt = await startAttempt({
      examId: expiredExamId,
      studentId,
      clock: () => new Date(Date.now() - 31 * 60 * 1000),
    });
    await setHidden(expiredExamId, true);

    await expect(getStudentAttempt(attempt.id)).rejects.toThrow(
      'NEXT_REDIRECT:/attempts/' + attempt.id + '/result',
    );
    const stored = await prisma.attempt.findUnique({ where: { id: attempt.id } });
    expect(stored?.status).toBe('EXPIRED');
  });

  it('luot da nop tren de bi an van chuyen ve trang ket qua', async () => {
    const attempt = await startAttempt({ examId: submittedExamId, studentId });
    await submitAttempt({ attemptId: attempt.id, studentId });
    await setHidden(submittedExamId, true);

    await expect(getStudentAttempt(attempt.id)).rejects.toThrow(
      'NEXT_REDIRECT:/attempts/' + attempt.id + '/result',
    );
  });

  it('luot het han tren de bi an: saveAnswer chot EXPIRED va tra terminal, khong 404', async () => {
    await setHidden(expiredExamId, false);
    const attempt = await startAttempt({
      examId: expiredExamId,
      studentId,
      clock: () => new Date(Date.now() - 31 * 60 * 1000),
    });
    await setHidden(expiredExamId, true);
    const question = await prisma.attemptQuestion.findFirstOrThrow({
      where: { attemptId: attempt.id },
      include: { options: true },
    });

    expect(
      await saveAnswer({
        attemptId: attempt.id,
        studentId,
        questionId: question.id,
        optionIds: [question.options[0].id],
        clientSeq: 1,
        clientId: 'hidden-expired-write',
      }),
    ).toEqual({ status: 'terminal' });
    const stored = await prisma.attempt.findUnique({
      where: { id: attempt.id },
      select: { status: true },
    });
    expect(stored?.status).toBe('EXPIRED');
    expect(await submitAttempt({ attemptId: attempt.id, studentId })).toEqual({
      status: 'EXPIRED',
    });
  });

  it('submitAttemptAction tren de bi an: luot con han 404, luot het han/terminal tra terminal', async () => {
    const live = await startAttempt({ examId: actionLiveExamId, studentId });
    await setHidden(actionLiveExamId, true);
    await expect(submitAttemptAction(live.id)).rejects.toThrow('NEXT_NOT_FOUND');
    expect(
      await prisma.attempt.findUnique({
        where: { id: live.id },
        select: { status: true },
      }),
    ).toEqual({ status: 'IN_PROGRESS' });

    const expired = await startAttempt({
      examId: actionExpiredExamId,
      studentId,
      clock: () => new Date(Date.now() - 31 * 60 * 1000),
    });
    await setHidden(actionExpiredExamId, true);
    await expect(submitAttemptAction(expired.id)).resolves.toMatchObject({
      ok: false,
      terminal: true,
      message: 'Bài làm đã hết giờ.',
    });
    expect(
      await prisma.attempt.findUnique({
        where: { id: expired.id },
        select: { status: true },
      }),
    ).toEqual({ status: 'EXPIRED' });

    const submitted = await startAttempt({ examId: actionSubmittedExamId, studentId });
    expect(await submitAttempt({ attemptId: submitted.id, studentId })).toEqual({
      status: 'SUBMITTED',
    });
    await setHidden(actionSubmittedExamId, true);
    await expect(submitAttemptAction(submitted.id)).resolves.toMatchObject({
      ok: true,
      terminal: true,
    });
    expect(
      await prisma.attempt.findUnique({
        where: { id: submitted.id },
        select: { status: true },
      }),
    ).toEqual({ status: 'SUBMITTED' });
  });
});
