import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'examcls_' + Date.now(),
  currentId: '',
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (role !== 'TEACHER') throw new Error('UNEXPECTED_ROLE_' + role);
    return { id: ctx.currentId, name: 'Giao vien', username: 'teacher', role: 'TEACHER' };
  },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

import { saveExamAction } from '@/features/exams/actions';
import { getTeacherExam, listTeacherExams } from '@/features/exams/queries';
import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';

const prisma = getPrisma();
const teacherId = 'user_' + ctx.suffix + '_teacher';
const otherTeacherId = 'user_' + ctx.suffix + '_teacher2';
const classAId = 'class_' + ctx.suffix + '_a';
const classBId = 'class_' + ctx.suffix + '_b';
const otherClassId = 'class_' + ctx.suffix + '_other';
const questionId = 'question_' + ctx.suffix;

function form(options: {
  title: string;
  classIds?: string[];
  examId?: string;
  questionIds?: string[];
}) {
  const data = new FormData();
  if (options.examId) data.set('examId', options.examId);
  data.set('title', options.title);
  data.set('durationMinutes', '30');
  data.set('maxAttempts', '1');
  data.set('opensAt', '2026-12-01T00:00');
  data.set('closesAt', '2026-12-31T00:00');
  for (const question of options.questionIds ?? [questionId]) {
    data.append('questionIds', question);
  }
  for (const classId of options.classIds ?? []) data.append('classIds', classId);
  return data;
}

async function cleanup() {
  await prisma.examClass.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.examQuestion.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.exam.deleteMany({ where: { authorId: { in: [teacherId, otherTeacherId] } } });
  await prisma.questionOption.deleteMany({ where: { question: { authorId: teacherId } } });
  await prisma.question.deleteMany({ where: { authorId: teacherId } });
  await prisma.classMember.deleteMany({
    where: { class: { ownerId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.class.deleteMany({ where: { ownerId: { in: [teacherId, otherTeacherId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, otherTeacherId] } } });
}

describe('exam class assignment', () => {
  beforeAll(async () => {
    await cleanup();
    ctx.currentId = teacherId;
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + ctx.suffix,
          name: 'Giao vien',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: otherTeacherId,
          username: 'teacher2_' + ctx.suffix,
          name: 'Giao vien 2',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
      ],
    });
    await prisma.class.createMany({
      data: [
        { id: classAId, ownerId: teacherId, name: 'Alpha' },
        { id: classBId, ownerId: teacherId, name: 'Beta' },
        { id: otherClassId, ownerId: otherTeacherId, name: 'Other' },
      ],
    });
    await prisma.question.create({
      data: {
        id: questionId,
        authorId: teacherId,
        text: 'Cau hoi',
        type: 'SINGLE',
        points: 5,
        options: { create: [{ text: 'Dung', isCorrect: true, sortOrder: 1 }] },
      },
    });
  });

  afterAll(async () => {
    await cleanup();
  });

  it('tao de voi lop cua minh ghi ExamClass', async () => {
    ctx.currentId = teacherId;
    const title = 'De co lop ' + ctx.suffix;
    const result = await saveExamAction(initialActionState, form({ title, classIds: [classAId] }));
    expect(result.ok).toBe(true);
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });
    const rows = await prisma.examClass.findMany({ where: { examId: exam.id } });
    expect(rows).toEqual([{ examId: exam.id, classId: classAId }]);
  });

  it('de khong chon lop thi khong co ExamClass', async () => {
    ctx.currentId = teacherId;
    const title = 'De cong khai ' + ctx.suffix;
    const result = await saveExamAction(initialActionState, form({ title }));
    expect(result.ok).toBe(true);
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });
    expect(await prisma.examClass.count({ where: { examId: exam.id } })).toBe(0);
  });

  it('lop cua giao vien khac tra 404 va khong tao de', async () => {
    ctx.currentId = teacherId;
    const title = 'De chen lop ' + ctx.suffix;
    await expect(
      saveExamAction(initialActionState, form({ title, classIds: [otherClassId] })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(await prisma.exam.count({ where: { authorId: teacherId, title } })).toBe(0);
  });

  it('payload tron lop cua minh va lop nguoi khac tra 404 va giu lien ket cu', async () => {
    ctx.currentId = teacherId;
    const title = 'De tron lop ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classAId] }));
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });

    await expect(
      saveExamAction(
        initialActionState,
        form({ title, examId: exam.id, classIds: [classBId, otherClassId] }),
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    const rows = await prisma.examClass.findMany({ where: { examId: exam.id } });
    expect(rows).toEqual([{ examId: exam.id, classId: classAId }]);
  });

  it('lop khong ton tai tra 404', async () => {
    ctx.currentId = teacherId;
    const title = 'De lop la ' + ctx.suffix;
    await expect(
      saveExamAction(initialActionState, form({ title, classIds: ['class_khong_ton_tai'] })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(await prisma.exam.count({ where: { authorId: teacherId, title } })).toBe(0);
  });

  it('sua de thay danh sach lop dung', async () => {
    ctx.currentId = teacherId;
    const title = 'De sua lop ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classAId] }));
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });

    const result = await saveExamAction(
      initialActionState,
      form({ title, examId: exam.id, classIds: [classBId] }),
    );
    expect(result.ok).toBe(true);
    const rows = await prisma.examClass.findMany({
      where: { examId: exam.id },
      orderBy: { classId: 'asc' },
    });
    expect(rows).toEqual([{ examId: exam.id, classId: classBId }]);
  });

  it('giao vien sua de khong xoa lien ket lop cua nguoi khac', async () => {
    ctx.currentId = teacherId;
    const title = 'De giu lien ket admin ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classAId] }));
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });

    // Simulate admin assigning another teacher's class to this exam.
    await prisma.examClass.create({ data: { examId: exam.id, classId: otherClassId } });

    const result = await saveExamAction(
      initialActionState,
      form({ title, examId: exam.id, classIds: [classBId] }),
    );
    expect(result.ok).toBe(true);

    const rows = await prisma.examClass.findMany({
      where: { examId: exam.id },
      orderBy: { classId: 'asc' },
    });
    expect(rows).toEqual([
      { examId: exam.id, classId: classBId },
      { examId: exam.id, classId: otherClassId },
    ]);
  });

  it('listTeacherExams tra classIds', async () => {
    ctx.currentId = teacherId;
    const title = 'De liet ke ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classAId, classBId] }));
    const exams = await listTeacherExams();
    const found = exams.find((item) => item.title === title);
    expect(found?.classIds).toEqual([classAId, classBId]);
  });

  it('getTeacherExam tra ten lop', async () => {
    ctx.currentId = teacherId;
    const title = 'De chi tiet ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classBId] }));
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });
    const detail = await getTeacherExam(exam.id);
    expect(detail.classIds).toEqual([classBId]);
    expect(detail.classes).toEqual([{ id: classBId, name: 'Beta' }]);
  });

  it('snapshot DTO listTeacherExams va getTeacherExam', async () => {
    ctx.currentId = teacherId;
    const title = 'De snapshot ' + ctx.suffix;
    await saveExamAction(initialActionState, form({ title, classIds: [classAId] }));
    const exam = await prisma.exam.findFirstOrThrow({ where: { authorId: teacherId, title } });
    const list = await listTeacherExams();
    const listed = list.find((item) => item.id === exam.id);
    expect({
      title: listed?.title,
      classIds: listed?.classIds,
      status: listed?.status,
      allowReview: listed?.allowReview,
    }).toEqual({
      title,
      classIds: [classAId],
      status: 'open',
      allowReview: false,
    });

    const detail = await getTeacherExam(exam.id);
    expect({
      title: detail.title,
      classIds: detail.classIds,
      classes: detail.classes,
      maxScore: detail.maxScore,
    }).toEqual({
      title,
      classIds: [classAId],
      classes: [{ id: classAId, name: 'Alpha' }],
      maxScore: 5,
    });
  });
});
