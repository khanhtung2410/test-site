import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPrisma } from '@/features/shared/db';
import {
  studentListedExamWhere,
  studentVisibleExamWhere,
} from '@/features/exams/lib/exam-visibility';

const prisma = getPrisma();
const suffix = 'vis_' + Date.now();

const teacherId = 'user_' + suffix + '_teacher';
const studentA = 'user_' + suffix + '_a';
const studentB = 'user_' + suffix + '_b';
const classA = 'class_' + suffix + '_a';
const classB = 'class_' + suffix + '_b';
const examPublic = 'exam_' + suffix + '_public';
const examClassed = 'exam_' + suffix + '_classed';
const examHidden = 'exam_' + suffix + '_hidden';
const examHiddenClassed = 'exam_' + suffix + '_hidden_classed';
const examMulti = 'exam_' + suffix + '_multi';
const examNoMember = 'exam_' + suffix + '_nomember';
const examRemoved = 'exam_' + suffix + '_removed';

const allIds = [
  examPublic,
  examClassed,
  examHidden,
  examHiddenClassed,
  examMulti,
  examNoMember,
  examRemoved,
];

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({ where: { attempt: { examId: { in: allIds } } } });
  await prisma.attemptQuestion.deleteMany({ where: { attempt: { examId: { in: allIds } } } });
  await prisma.attempt.deleteMany({ where: { examId: { in: allIds } } });
  await prisma.examClass.deleteMany({ where: { examId: { in: allIds } } });
  await prisma.exam.deleteMany({ where: { id: { in: allIds } } });
  await prisma.classMember.deleteMany({ where: { classId: { in: [classA, classB] } } });
  await prisma.class.deleteMany({ where: { id: { in: [classA, classB] } } });
  await prisma.user.deleteMany({ where: { id: { in: [teacherId, studentA, studentB] } } });
}

describe('exam visibility where helpers', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 't_' + suffix,
          name: 'Teacher',
          passwordHash: 'h',
          role: 'TEACHER',
        },
        { id: studentA, username: 'a_' + suffix, name: 'A', passwordHash: 'h', role: 'STUDENT' },
        { id: studentB, username: 'b_' + suffix, name: 'B', passwordHash: 'h', role: 'STUDENT' },
      ],
    });
    await prisma.class.createMany({
      data: [
        { id: classA, ownerId: teacherId, name: 'Class A' },
        { id: classB, ownerId: teacherId, name: 'Class B' },
      ],
    });
    // studentA in both classes; studentB in classB only
    await prisma.classMember.createMany({
      data: [
        { classId: classA, studentId: studentA },
        { classId: classB, studentId: studentA },
        { classId: classB, studentId: studentB },
      ],
    });
    const base = {
      authorId: teacherId,
      durationMinutes: 30,
      maxAttempts: 1,
      opensAt: new Date('2026-01-01T00:00:00Z'),
      closesAt: new Date('2099-01-01T00:00:00Z'),
      hiddenFromStudents: false,
    };
    await prisma.exam.createMany({
      data: [
        { id: examPublic, ...base, title: 'Public' },
        { id: examClassed, ...base, title: 'Classed' },
        { id: examHidden, ...base, title: 'Hidden', hiddenFromStudents: true },
        { id: examHiddenClassed, ...base, title: 'HiddenClassed', hiddenFromStudents: true },
        { id: examMulti, ...base, title: 'Multi' },
        { id: examNoMember, ...base, title: 'NoMember' },
        { id: examRemoved, ...base, title: 'Removed', maxAttempts: 2 },
      ],
    });
    await prisma.examClass.createMany({
      data: [
        { examId: examClassed, classId: classA },
        { examId: examHiddenClassed, classId: classB },
        { examId: examMulti, classId: classA },
        { examId: examMulti, classId: classB },
        { examId: examNoMember, classId: classA },
        { examId: examRemoved, classId: classA },
      ],
    });
    // studentB had an attempt on examRemoved, but examRemoved is classA only
    await prisma.attempt.create({
      data: {
        id: 'att_' + suffix,
        examId: examRemoved,
        studentId: studentB,
        attemptNumber: 1,
        seed: 'seed',
        allowReview: false,
        startedAt: new Date('2026-01-02T00:00:00Z'),
        expiresAt: new Date('2026-01-02T00:30:00Z'),
        submittedAt: new Date('2026-01-02T00:10:00Z'),
        status: 'SUBMITTED',
        score: 0,
        maxScore: 0,
        durationSeconds: 1800,
        extraSeconds: 0,
        windowClosesAt: new Date('2099-01-01T00:00:00Z'),
      },
    });
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  async function visibleIds(studentId: string) {
    const rows = await prisma.exam.findMany({
      where: { id: { in: allIds }, ...studentVisibleExamWhere(studentId) },
      select: { id: true },
    });
    return rows.map((r) => r.id).sort();
  }
  async function listedIds(studentId: string) {
    const rows = await prisma.exam.findMany({
      where: { id: { in: allIds }, ...studentListedExamWhere(studentId) },
      select: { id: true },
    });
    return rows.map((r) => r.id).sort();
  }

  it('de trong thi cong khai', async () => {
    expect(await visibleIds(studentB)).toContain(examPublic);
  });

  it('de co lop va hoc vien khong co lop thi an', async () => {
    expect(await visibleIds(studentB)).not.toContain(examNoMember);
  });

  it('giao lop thi hien', async () => {
    expect(await visibleIds(studentA)).toContain(examClassed);
  });

  it('khong giao lop thi an', async () => {
    // studentB is not in classA (examClassed is classA only)
    expect(await visibleIds(studentB)).not.toContain(examClassed);
  });

  it('hoc vien thuoc nhieu lop van hien', async () => {
    expect(await visibleIds(studentA)).toContain(examMulti);
    expect(await visibleIds(studentB)).toContain(examMulti);
  });

  it('de gan nhieu lop chi can mot giao', async () => {
    expect(await visibleIds(studentB)).toContain(examMulti);
  });

  it('de an khong hien du cong khai', async () => {
    expect(await visibleIds(studentA)).not.toContain(examHidden);
  });

  it('de an khong hien du hoc vien la thanh vien', async () => {
    // examHiddenClassed is hidden and assigned to classB; studentB is in classB
    expect(await visibleIds(studentB)).not.toContain(examHiddenClassed);
    expect(await listedIds(studentB)).not.toContain(examHiddenClassed);
  });

  it('danh sach giu de da co luot du bi xoa khoi lop', async () => {
    expect(await visibleIds(studentB)).not.toContain(examRemoved);
    expect(await listedIds(studentB)).toContain(examRemoved);
  });

  it('danh sach giu de da nop du bi xoa khoi lop', async () => {
    // examRemoved attempt is SUBMITTED; studentB no longer has class access
    expect(await listedIds(studentB)).toContain(examRemoved);
  });

  it('danh sach khong giu de chua co luot khi bi xoa khoi lop', async () => {
    expect(await listedIds(studentB)).not.toContain(examNoMember);
  });
});
