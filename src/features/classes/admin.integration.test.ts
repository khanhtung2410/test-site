import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'adminclass_' + Date.now(),
  current: { id: '', role: 'ADMIN' as 'TEACHER' | 'STUDENT' | 'ADMIN' },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (ctx.current.role !== role) throw new Error('NEXT_NOT_FOUND');
    return {
      id: ctx.current.id,
      name: 'User',
      username: 'u_' + ctx.suffix,
      role: ctx.current.role,
    };
  },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

import {
  adminAddClassMemberAction,
  adminAssignExamAction,
  adminCreateClassAction,
  adminDeleteClassAction,
  adminRemoveClassMemberAction,
  adminRenameClassAction,
  adminUnassignExamAction,
} from '@/features/classes/admin-actions';
import {
  getAdminClass,
  listAllClasses,
  listAssignableExams,
  listTeacherOptions,
} from '@/features/classes/admin-queries';
import { studentListedExamWhere } from '@/features/exams/lib/exam-visibility';
import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';

const prisma = getPrisma();
const adminId = 'user_' + ctx.suffix + '_admin';
const teacherId = 'user_' + ctx.suffix + '_teacher';
const teacher2Id = 'user_' + ctx.suffix + '_teacher2';
const studentId = 'user_' + ctx.suffix + '_student';
const student2Id = 'user_' + ctx.suffix + '_student2';
const classId = 'class_' + ctx.suffix + '_a';
const examId = 'exam_' + ctx.suffix;

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

async function cleanup() {
  const ownerIds = [adminId, teacherId, teacher2Id, studentId, student2Id];
  await prisma.examClass.deleteMany({
    where: { exam: { authorId: { in: [teacherId, teacher2Id] } } },
  });
  await prisma.examClass.deleteMany({ where: { class: { ownerId: { in: ownerIds } } } });
  await prisma.exam.deleteMany({ where: { authorId: { in: [teacherId, teacher2Id] } } });
  await prisma.classMember.deleteMany({
    where: { class: { ownerId: { in: ownerIds } } },
  });
  await prisma.class.deleteMany({ where: { ownerId: { in: ownerIds } } });
  await prisma.user.deleteMany({
    where: { id: { in: ownerIds } },
  });
}

describe('admin class actions', () => {
  beforeAll(async () => {
    await cleanup();
    await prisma.user.createMany({
      data: [
        {
          id: adminId,
          username: 'admin_' + ctx.suffix,
          name: 'Admin',
          passwordHash: 'hash',
          role: 'ADMIN',
          sessionVersion: 0,
        },
        {
          id: teacherId,
          username: 'teacher_' + ctx.suffix,
          name: 'Giao vien A',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: teacher2Id,
          username: 'teacher2_' + ctx.suffix,
          name: 'Giao vien B',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + ctx.suffix,
          name: 'Hoc vien',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
        {
          id: student2Id,
          username: 'student2_' + ctx.suffix,
          name: 'Hoc vien 2',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });
    await prisma.class.create({
      data: { id: classId, ownerId: teacherId, name: 'Lop A ' + ctx.suffix },
    });
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De A ' + ctx.suffix,
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-01-01T00:00:00Z'),
        closesAt: new Date('2026-12-31T00:00:00Z'),
      },
    });
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('admin tao lop chon giao vien phu trach luu ownerId', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const res = await adminCreateClassAction(
      initialActionState,
      form({ name: 'Lop moi ' + ctx.suffix, ownerId: teacher2Id }),
    );
    expect(res.ok).toBe(true);
    const created = await prisma.class.findFirst({
      where: { name: 'Lop moi ' + ctx.suffix, ownerId: teacher2Id },
    });
    expect(created?.ownerId).toBe(teacher2Id);
  });

  it('admin tao lop voi ownerId khong phai giao vien tra loi', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const res = await adminCreateClassAction(
      initialActionState,
      form({ name: 'Bad ' + ctx.suffix, ownerId: studentId }),
    );
    expect(res.ok).toBe(false);
    expect(res.fieldErrors.ownerId?.[0]).toBe('Không tìm thấy giáo viên.');
  });

  it('admin sua ten lop cua moi giao vien', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const res = await adminRenameClassAction(
      initialActionState,
      form({ classId, name: 'Lop A doi ten ' + ctx.suffix }),
    );
    expect(res.ok).toBe(true);
    const updated = await prisma.class.findUnique({ where: { id: classId } });
    expect(updated?.name).toBe('Lop A doi ten ' + ctx.suffix);
  });

  it('admin them va bot hoc vien o lop cua giao vien khac', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const add = await adminAddClassMemberAction(
      initialActionState,
      form({ classId, username: 'student_' + ctx.suffix }),
    );
    expect(add.ok).toBe(true);
    const member = await prisma.classMember.findUnique({
      where: { classId_studentId: { classId, studentId } },
    });
    expect(member).not.toBeNull();

    const remove = await adminRemoveClassMemberAction(
      initialActionState,
      form({ classId, studentId }),
    );
    expect(remove.ok).toBe(true);
    const gone = await prisma.classMember.findUnique({
      where: { classId_studentId: { classId, studentId } },
    });
    expect(gone).toBeNull();
  });

  it('admin gan va go de', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const assign = await adminAssignExamAction(initialActionState, form({ classId, examId }));
    expect(assign.ok).toBe(true);
    const link = await prisma.examClass.findUnique({
      where: { examId_classId: { examId, classId } },
    });
    expect(link).not.toBeNull();

    const unassign = await adminUnassignExamAction(initialActionState, form({ classId, examId }));
    expect(unassign.ok).toBe(true);
    const gone = await prisma.examClass.findUnique({
      where: { examId_classId: { examId, classId } },
    });
    expect(gone).toBeNull();
  });

  it('giao vien goi action admin tra 404', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    await expect(
      adminCreateClassAction(initialActionState, form({ name: 'X', ownerId: teacherId })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('hoc vien goi action admin tra 404', async () => {
    ctx.current = { id: studentId, role: 'STUDENT' };
    await expect(
      adminAssignExamAction(initialActionState, form({ classId, examId })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('admin xoa lop cua moi giao vien', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const tempId = 'class_' + ctx.suffix + '_del';
    await prisma.class.create({
      data: { id: tempId, ownerId: teacher2Id, name: 'Lop xoa ' + ctx.suffix },
    });
    const res = await adminDeleteClassAction(initialActionState, form({ classId: tempId }));
    expect(res.ok).toBe(true);
    const gone = await prisma.class.findUnique({ where: { id: tempId } });
    expect(gone).toBeNull();
  });

  it('admin gan trung de vao lop khong loi va chi co mot ban ghi', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const classB = 'class_' + ctx.suffix + '_assign';
    await prisma.class.create({
      data: { id: classB, ownerId: teacherId, name: 'Lop gan ' + ctx.suffix },
    });
    try {
      const first = await adminAssignExamAction(
        initialActionState,
        form({ classId: classB, examId }),
      );
      const second = await adminAssignExamAction(
        initialActionState,
        form({ classId: classB, examId }),
      );
      expect(first).toEqual({ ok: true, message: 'Đã gán đề vào lớp.', fieldErrors: {} });
      expect(second).toEqual({ ok: true, message: 'Đã gán đề vào lớp.', fieldErrors: {} });
      const count = await prisma.examClass.count({ where: { classId: classB, examId } });
      expect(count).toBe(1);
    } finally {
      await prisma.examClass.deleteMany({ where: { classId: classB } });
      await prisma.class.deleteMany({ where: { id: classB } });
    }
  });

  it('admin xoa lop dang gan de bi chan va giu nguyen lop', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const classB = 'class_' + ctx.suffix + '_blocked';
    await prisma.class.create({
      data: { id: classB, ownerId: teacherId, name: 'Lop chan ' + ctx.suffix },
    });
    try {
      await prisma.examClass.create({ data: { classId: classB, examId } });
      const res = await adminDeleteClassAction(initialActionState, form({ classId: classB }));
      expect(res).toEqual({
        ok: false,
        message: 'Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.',
        fieldErrors: {},
      });
      const still = await prisma.class.findUnique({ where: { id: classB }, select: { id: true } });
      expect(still).toEqual({ id: classB });
    } finally {
      await prisma.examClass.deleteMany({ where: { classId: classB } });
      await prisma.class.deleteMany({ where: { id: classB } });
    }
  });

  it('admin gan de vao lop khong ton tai tra 404', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    await expect(
      adminAssignExamAction(
        initialActionState,
        form({ classId: 'class_' + ctx.suffix + '_missing', examId }),
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('admin go de voi id khong ton tai tra 404', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    await expect(
      adminUnassignExamAction(
        initialActionState,
        form({ classId, examId: 'exam_' + ctx.suffix + '_none' }),
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('admin doi ten lop voi classId rong tra 404', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    await expect(
      adminRenameClassAction(initialActionState, form({ classId: '', name: 'Ten moi' })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('admin gan de vao lop bi xoa dung luc gan tra 404 (race P2003)', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const raceClassId = 'class_' + ctx.suffix + '_race';
    await prisma.class.create({
      data: { id: raceClassId, ownerId: teacherId, name: 'Lop race ' + ctx.suffix },
    });
    const { Client } = await import('pg');
    const { waitForLockWait } = await import('@/test/pg-barrier');
    const lock = new Client({ connectionString: process.env.DATABASE_URL });
    const observer = new Client({ connectionString: process.env.DATABASE_URL });
    let actionPromise: ReturnType<typeof adminAssignExamAction> | undefined;
    try {
      await lock.connect();
      await observer.connect();
      await lock.query('BEGIN');
      await lock.query('SELECT id FROM "Class" WHERE id = $1 FOR UPDATE', [raceClassId]);
      await lock.query('DELETE FROM "Class" WHERE id = $1', [raceClassId]);

      actionPromise = adminAssignExamAction(
        initialActionState,
        form({ classId: raceClassId, examId }),
      );

      // Barrier thật: action phải đang chờ khóa ở câu INSERT ExamClass trước khi COMMIT.
      await waitForLockWait(observer, '%INSERT INTO%"%ExamClass%');

      await lock.query('COMMIT');
      await expect(actionPromise).rejects.toThrow('NEXT_NOT_FOUND');
      const link = await prisma.examClass.findUnique({
        where: { examId_classId: { examId, classId: raceClassId } },
        select: { examId: true },
      });
      expect(link).toBeNull();
    } finally {
      await lock.query('ROLLBACK').catch(() => undefined);
      await lock.end().catch(() => undefined);
      await observer.end().catch(() => undefined);
      await actionPromise?.catch(() => undefined);
      await prisma.examClass.deleteMany({ where: { classId: raceClassId } });
      await prisma.class.deleteMany({ where: { id: raceClassId } });
    }
  });
  it('de admin gan vao lop chi hien voi thanh vien cua lop', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const classB = 'class_' + ctx.suffix + '_visible';
    await prisma.class.create({
      data: { id: classB, ownerId: teacher2Id, name: 'Lop hien ' + ctx.suffix },
    });
    try {
      await prisma.examClass.create({ data: { classId: classB, examId } });
      const added = await adminAddClassMemberAction(
        initialActionState,
        form({ classId: classB, username: 'student_' + ctx.suffix }),
      );
      expect(added.ok).toBe(true);

      const member = await prisma.exam.findMany({
        where: { id: examId, ...studentListedExamWhere(studentId) },
        select: { id: true },
      });
      const outsider = await prisma.exam.findMany({
        where: { id: examId, ...studentListedExamWhere(student2Id) },
        select: { id: true },
      });
      expect(member).toEqual([{ id: examId }]);
      expect(outsider).toEqual([]);
    } finally {
      await prisma.examClass.deleteMany({ where: { classId: classB } });
      await prisma.classMember.deleteMany({ where: { classId: classB } });
      await prisma.class.deleteMany({ where: { id: classB } });
    }
  });

  it('snapshot DTO listAllClasses, getAdminClass, listTeacherOptions, listAssignableExams', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const classB = 'class_' + ctx.suffix + '_snap';
    const examB = 'exam_' + ctx.suffix + '_snap';
    await prisma.class.create({
      data: { id: classB, ownerId: teacher2Id, name: 'Lop snapshot ' + ctx.suffix },
    });
    await prisma.exam.create({
      data: {
        id: examB,
        authorId: teacher2Id,
        title: 'De snapshot ' + ctx.suffix,
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-01-01T00:00:00Z'),
        closesAt: new Date('2026-12-31T00:00:00Z'),
      },
    });
    try {
      await prisma.classMember.create({ data: { classId: classB, studentId } });
      await prisma.examClass.create({ data: { classId: classB, examId: examB } });

      const listed = (await listAllClasses()).find((item) => item.id === classB);
      expect({ ...listed, updatedAt: 'TIME' }).toEqual({
        id: classB,
        name: 'Lop snapshot ' + ctx.suffix,
        ownerName: 'Giao vien B',
        memberCount: 1,
        examCount: 1,
        updatedAt: 'TIME',
      });
      expect(listed?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

      const detail = await getAdminClass(classB);
      expect(detail).toEqual({
        id: classB,
        name: 'Lop snapshot ' + ctx.suffix,
        owner: { id: teacher2Id, name: 'Giao vien B' },
        members: [
          {
            id: studentId,
            name: 'Hoc vien',
            username: 'student_' + ctx.suffix,
          },
        ],
        exams: [
          {
            id: examB,
            title: 'De snapshot ' + ctx.suffix,
            ownerName: 'Giao vien B',
            canOpen: false,
          },
        ],
      });

      const teachers = await listTeacherOptions();
      expect(teachers.filter((t) => t.id === teacherId || t.id === teacher2Id)).toEqual([
        { id: teacherId, name: 'Giao vien A' },
        { id: teacher2Id, name: 'Giao vien B' },
      ]);

      const exams = await listAssignableExams();
      expect(exams.find((e) => e.id === examB)).toEqual({
        id: examB,
        title: 'De snapshot ' + ctx.suffix,
        ownerName: 'Giao vien B',
      });
    } finally {
      await prisma.examClass.deleteMany({ where: { classId: classB } });
      await prisma.classMember.deleteMany({ where: { classId: classB } });
      await prisma.class.deleteMany({ where: { id: classB } });
      await prisma.exam.deleteMany({ where: { id: examB } });
    }
  });

  it('getAdminClass voi id khong ton tai tra 404', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    await expect(getAdminClass('class_' + ctx.suffix + '_none')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('giao vien va hoc vien goi query admin deu bi tu choi 404', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    await expect(listAllClasses()).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(getAdminClass(classId)).rejects.toThrow('NEXT_NOT_FOUND');

    ctx.current = { id: studentId, role: 'STUDENT' };
    await expect(listAssignableExams()).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(listTeacherOptions()).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
