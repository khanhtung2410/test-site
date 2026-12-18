import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

vi.mock('server-only', () => ({}));
const nav = vi.hoisted(() => {
  const notFoundError = new Error('NEXT_NOT_FOUND');
  const notFound = vi.fn(() => {
    throw notFoundError;
  });
  return { notFoundError, notFound };
});
vi.mock('next/navigation', () => ({ notFound: nav.notFound, redirect: vi.fn() }));
vi.mock('next/headers', async () => {
  const mod = await import('@/test/session-fixture');
  return { cookies: async () => mod.sessionCookieJar.adapter() };
});
vi.stubEnv('AUTH_SECRET', testAuthSecret);

import {
  getTeacherClass,
  listTeacherClassOptions,
  listTeacherClasses,
} from '@/features/classes/queries';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'classq_' + Date.now();
const teacherId = 'user_' + suffix + '_teacher';
const otherTeacherId = 'user_' + suffix + '_teacher2';
const studentId = 'user_' + suffix + '_student';
const student2Id = 'user_' + suffix + '_student2';
const classId = 'class_' + suffix;
const otherClassId = 'class_' + suffix + '_other';
const examId = 'exam_' + suffix;

async function signAs(userId: string) {
  sessionCookieJar.clear();
  const token = await signSessionFor({ id: userId, sessionVersion: 0 });
  sessionCookieJar.setToken(token);
}

async function cleanup() {
  await prisma.examClass.deleteMany({ where: { examId } });
  await prisma.exam.deleteMany({ where: { id: examId } });
  await prisma.classMember.deleteMany({ where: { classId: { in: [classId, otherClassId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [classId, otherClassId] } } });
  await prisma.user.deleteMany({
    where: { id: { in: [teacherId, otherTeacherId, studentId, student2Id] } },
  });
}

describe('class queries', () => {
  beforeAll(async () => {
    await cleanup();
    const now = new Date();
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + suffix,
          name: 'Giao vien lop',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: otherTeacherId,
          username: 'teacher2_' + suffix,
          name: 'Giao vien khac',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + suffix,
          name: 'Hoc vien A',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
        {
          id: student2Id,
          username: 'student2_' + suffix,
          name: 'Hoc vien B',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });
    await prisma.class.createMany({
      data: [
        { id: classId, ownerId: teacherId, name: 'Lop A', createdAt: now, updatedAt: now },
        {
          id: otherClassId,
          ownerId: otherTeacherId,
          name: 'Lop B',
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
    await prisma.classMember.createMany({
      data: [
        { classId, studentId },
        { classId, studentId: student2Id },
        { classId: otherClassId, studentId },
      ],
    });
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De theo lop',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
      },
    });
    await prisma.examClass.create({ data: { examId, classId } });
  });

  afterAll(async () => {
    await cleanup();
  });

  it('chi tra lop cua giao vien dang nhap', async () => {
    await signAs(teacherId);
    const classes = await listTeacherClasses();
    expect(classes.map((item) => item.id)).toEqual([classId]);
    expect(classes[0]).toMatchObject({ name: 'Lop A', memberCount: 2, examCount: 1 });
  });

  it('giao vien khac nhan 404', async () => {
    await signAs(otherTeacherId);
    await expect(getTeacherClass(classId)).rejects.toThrow('NEXT_NOT_FOUND');
    const classes = await listTeacherClasses();
    expect(classes.map((item) => item.id)).toEqual([otherClassId]);
  });

  it('id khong ton tai nhan 404', async () => {
    await signAs(teacherId);
    await expect(getTeacherClass('class_khong_ton_tai_' + suffix)).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
  });

  it('sai vai tro nhan 404', async () => {
    await signAs(studentId);
    await expect(getTeacherClass(classId)).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(listTeacherClasses()).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('tra dung thanh vien va de cua lop', async () => {
    await signAs(teacherId);
    const detail = await getTeacherClass(classId);
    expect(detail.members.map((member) => member.name)).toEqual(['Hoc vien A', 'Hoc vien B']);
    expect(detail.exams).toEqual([{ id: examId, title: 'De theo lop', canOpen: true }]);
  });

  it('de cua giao vien khac trong lop khong mo duoc', async () => {
    const foreignExamId = 'exam_' + suffix + '_foreign';
    await prisma.exam.create({
      data: {
        id: foreignExamId,
        authorId: otherTeacherId,
        title: 'De nguoi khac',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
      },
    });
    await prisma.examClass.create({ data: { examId: foreignExamId, classId } });
    try {
      await signAs(teacherId);
      const detail = await getTeacherClass(classId);
      const own = detail.exams.find((item) => item.id === examId);
      const foreign = detail.exams.find((item) => item.id === foreignExamId);
      expect(own).toEqual({ id: examId, title: 'De theo lop', canOpen: true });
      expect(foreign).toEqual({ id: foreignExamId, title: 'De nguoi khac', canOpen: false });
    } finally {
      await prisma.examClass.deleteMany({ where: { examId: foreignExamId } });
      await prisma.exam.deleteMany({ where: { id: foreignExamId } });
    }
  });

  it('chi tra lua chon lop cua giao vien dang nhap', async () => {
    await signAs(teacherId);
    await expect(listTeacherClassOptions()).resolves.toEqual([{ id: classId, name: 'Lop A' }]);
  });
});
