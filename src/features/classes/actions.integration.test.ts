import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  suffix: 'classa_' + Date.now(),
  current: { id: '', role: 'TEACHER' as 'TEACHER' | 'STUDENT' | 'ADMIN' },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (ctx.current.role !== role) throw new Error('NEXT_NOT_FOUND');
    return {
      id: ctx.current.id,
      name: 'Giao vien',
      username: 'teacher_' + ctx.suffix,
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
  addClassMemberAction,
  createClassAction,
  deleteClassAction,
  removeClassMemberAction,
  renameClassAction,
} from '@/features/classes/actions';
import { getPrisma } from '@/features/shared/db';
import pg from 'pg';
import { initialActionState } from '@/features/shared/action-state';
import { waitForLockWait } from '@/test/pg-barrier';

const prisma = getPrisma();
const teacherId = 'user_' + ctx.suffix + '_teacher';
const otherTeacherId = 'user_' + ctx.suffix + '_teacher2';
const studentId = 'user_' + ctx.suffix + '_student';
const student2Id = 'user_' + ctx.suffix + '_student2';
const classRenameId = 'class_' + ctx.suffix + '_rename';
const classDeleteId = 'class_' + ctx.suffix + '_delete';
const classMembersId = 'class_' + ctx.suffix + '_members';
const classOtherId = 'class_' + ctx.suffix + '_other';
const examId = 'exam_' + ctx.suffix;

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

async function cleanup() {
  await prisma.examClass.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.exam.deleteMany({ where: { authorId: { in: [teacherId, otherTeacherId] } } });
  await prisma.classMember.deleteMany({
    where: { class: { ownerId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.class.deleteMany({ where: { ownerId: { in: [teacherId, otherTeacherId] } } });
  await prisma.user.deleteMany({
    where: { id: { in: [teacherId, otherTeacherId, studentId, student2Id] } },
  });
}

describe('class actions', () => {
  beforeAll(async () => {
    await cleanup();
    ctx.current = { id: teacherId, role: 'TEACHER' };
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
        {
          id: studentId,
          username: 'student_' + ctx.suffix,
          name: 'Hoc vien A',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
        {
          id: student2Id,
          username: 'student2_' + ctx.suffix,
          name: 'Hoc vien B',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
      ],
    });
    await prisma.class.createMany({
      data: [
        { id: classRenameId, ownerId: teacherId, name: 'Lop doi ten ' + ctx.suffix },
        { id: classDeleteId, ownerId: teacherId, name: 'Lop co de ' + ctx.suffix },
        { id: classMembersId, ownerId: teacherId, name: 'Lop thanh vien ' + ctx.suffix },
        { id: classOtherId, ownerId: otherTeacherId, name: 'Lop giao vien 2 ' + ctx.suffix },
      ],
    });
    await prisma.classMember.create({ data: { classId: classMembersId, studentId } });
    await prisma.exam.create({
      data: {
        id: examId,
        authorId: teacherId,
        title: 'De cua lop',
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
      },
    });
    await prisma.examClass.create({ data: { examId, classId: classDeleteId } });
  });

  afterAll(async () => {
    await cleanup();
  });

  it('tao lop luu ownerId', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const name = 'Lop moi ' + ctx.suffix;
    const result = await createClassAction(initialActionState, form({ name }));
    expect(result.ok).toBe(true);
    const created = await prisma.class.findFirst({ where: { ownerId: teacherId, name } });
    expect(created).not.toBeNull();
  });

  it('ten trung trong cung giao vien tra loi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const name = 'Lop trung ' + ctx.suffix;
    await createClassAction(initialActionState, form({ name }));
    const result = await createClassAction(initialActionState, form({ name }));
    expect(result.ok).toBe(false);
    expect(result.fieldErrors.name).toEqual(['Tên lớp đã tồn tại.']);
  });

  it('ten rong tra loi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await createClassAction(initialActionState, form({ name: '   ' }));
    expect(result).toMatchObject({ ok: false, message: 'Kiểm tra lại thông tin lớp.' });
    expect(result.fieldErrors.name).toEqual(['Tên lớp là bắt buộc và tối đa 100 ký tự.']);
  });

  it('giao vien khac khong doi ten duoc', async () => {
    ctx.current = { id: otherTeacherId, role: 'TEACHER' };
    await expect(
      renameClassAction(initialActionState, form({ classId: classRenameId, name: 'Bi doi' })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    const found = await prisma.class.findUniqueOrThrow({ where: { id: classRenameId } });
    expect(found.name).toBe('Lop doi ten ' + ctx.suffix);
  });

  it('doi ten voi classId rong tra 404', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    await expect(
      renameClassAction(initialActionState, form({ classId: '', name: 'Ten moi' })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
  it('doi ten lop cua minh', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const name = 'Lop da doi ten ' + ctx.suffix;
    const result = await renameClassAction(
      initialActionState,
      form({ classId: classRenameId, name }),
    );
    expect(result.ok).toBe(true);
    const found = await prisma.class.findUniqueOrThrow({ where: { id: classRenameId } });
    expect(found.name).toBe(name);
  });

  it('giao vien khac khong xoa duoc', async () => {
    ctx.current = { id: otherTeacherId, role: 'TEACHER' };
    await expect(
      deleteClassAction(initialActionState, form({ classId: classRenameId })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(await prisma.class.findUnique({ where: { id: classRenameId } })).not.toBeNull();
  });

  it('them hoc vien role STUDENT', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const username = 'student2_' + ctx.suffix;
    const result = await addClassMemberAction(
      initialActionState,
      form({ classId: classMembersId, username }),
    );
    expect(result.ok).toBe(true);
    expect(
      await prisma.classMember.count({ where: { classId: classMembersId, studentId: student2Id } }),
    ).toBe(1);
  });

  it('them lai cung hoc vien khong loi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const username = 'student2_' + ctx.suffix;
    // Tự tạo precondition để test không phụ thuộc thứ tự với case "them hoc vien".
    await addClassMemberAction(initialActionState, form({ classId: classMembersId, username }));
    const result = await addClassMemberAction(
      initialActionState,
      form({ classId: classMembersId, username }),
    );
    expect(result.ok).toBe(true);
    expect(
      await prisma.classMember.count({ where: { classId: classMembersId, studentId: student2Id } }),
    ).toBe(1);
  });

  it('khong them duoc tai khoan khong phai STUDENT', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await addClassMemberAction(
      initialActionState,
      form({ classId: classMembersId, username: 'teacher2_' + ctx.suffix }),
    );
    expect(result.ok).toBe(false);
    expect(result.fieldErrors.username).toEqual(['Không tìm thấy học viên.']);
    expect(
      await prisma.classMember.count({
        where: { classId: classMembersId, studentId: otherTeacherId },
      }),
    ).toBe(0);
  });

  it('username khong ton tai tra loi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await addClassMemberAction(
      initialActionState,
      form({ classId: classMembersId, username: 'khong_ton_tai' }),
    );
    expect(result.ok).toBe(false);
    expect(result.fieldErrors.username).toEqual(['Không tìm thấy học viên.']);
  });

  it('xoa hoc vien khoi lop', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await removeClassMemberAction(
      initialActionState,
      form({ classId: classMembersId, studentId }),
    );
    expect(result.ok).toBe(true);
    expect(await prisma.classMember.count({ where: { classId: classMembersId, studentId } })).toBe(
      0,
    );
  });

  it('xoa lop dang gan de bi chan va giu nguyen lop', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await deleteClassAction(initialActionState, form({ classId: classDeleteId }));
    expect(result.ok).toBe(false);
    expect(result.message).toBe('Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.');
    expect(await prisma.class.findUnique({ where: { id: classDeleteId } })).not.toBeNull();
  });

  it('xoa lop khong gan de', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const result = await deleteClassAction(initialActionState, form({ classId: classMembersId }));
    expect(result.ok).toBe(true);
    expect(await prisma.class.findUnique({ where: { id: classMembersId } })).toBeNull();
  });

  it('goi action bang vai tro STUDENT bi tu choi', async () => {
    ctx.current = { id: studentId, role: 'STUDENT' };
    await expect(
      createClassAction(initialActionState, form({ name: 'Lop hoc vien ' + ctx.suffix })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('goi action bang vai tro ADMIN tra 404', async () => {
    ctx.current = { id: otherTeacherId, role: 'ADMIN' };
    await expect(
      createClassAction(initialActionState, form({ name: 'Lop admin ' + ctx.suffix })),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('giao vien khac khong them hoc vien vao lop (404)', async () => {
    ctx.current = { id: otherTeacherId, role: 'TEACHER' };
    await expect(
      addClassMemberAction(
        initialActionState,
        form({ classId: classMembersId, username: 'student_' + ctx.suffix }),
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('xoa lop dung luc de duoc gan tra thong bao chan khong loi 500', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const raceClassId = 'class_' + ctx.suffix + '_race';
    const raceExamId = 'exam_' + ctx.suffix + '_race';
    await prisma.class.create({
      data: { id: raceClassId, ownerId: teacherId, name: 'Lop race ' + ctx.suffix },
    });
    await prisma.exam.create({
      data: {
        id: raceExamId,
        authorId: teacherId,
        title: 'De race ' + ctx.suffix,
        durationMinutes: 30,
        maxAttempts: 1,
        opensAt: new Date('2026-12-01T00:00:00.000Z'),
        closesAt: new Date('2026-12-31T00:00:00.000Z'),
      },
    });

    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL missing');
    const blocker = new pg.Client({ connectionString });
    const observer = new pg.Client({ connectionString });
    let deletePromise: ReturnType<typeof deleteClassAction> | undefined;
    try {
      await blocker.connect();
      await observer.connect();
      await blocker.query('BEGIN');
      await blocker.query('INSERT INTO "ExamClass" ("examId", "classId") VALUES ($1, $2)', [
        raceExamId,
        raceClassId,
      ]);

      // delete runs while the assigning transaction is still open (real pg lock/race)
      deletePromise = deleteClassAction(initialActionState, form({ classId: raceClassId }));

      // Barrier thật: action phải đang chờ khóa ở câu DELETE Class trước khi COMMIT.
      await waitForLockWait(observer, '%DELETE FROM%"%Class%');

      await blocker.query('COMMIT');
      const result = await deletePromise;
      expect(result.ok).toBe(false);
      expect(result.message).toBe('Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.');
      expect(await prisma.class.findUnique({ where: { id: raceClassId } })).not.toBeNull();
      expect(await prisma.examClass.count({ where: { classId: raceClassId } })).toBe(1);
    } finally {
      await blocker.query('ROLLBACK').catch(() => {});
      await blocker.end().catch(() => undefined);
      await observer.end().catch(() => undefined);
      await deletePromise?.catch(() => undefined);
      await prisma.examClass.deleteMany({ where: { classId: raceClassId } });
      await prisma.exam.deleteMany({ where: { id: raceExamId } });
      await prisma.class.deleteMany({ where: { id: raceClassId } });
    }
  });

  it('them hoc vien dang bi khoa van them duoc', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const lockedId = 'user_' + ctx.suffix + '_locked';
    const lockedUsername = 'locked_' + ctx.suffix;
    await prisma.user.create({
      data: {
        id: lockedId,
        username: lockedUsername,
        name: 'Hoc vien bi khoa',
        passwordHash: 'hash',
        role: 'STUDENT',
        locked: true,
        sessionVersion: 0,
      },
    });
    const result = await addClassMemberAction(
      initialActionState,
      form({ classId: classRenameId, username: lockedUsername }),
    );
    expect(result.ok).toBe(true);
    expect(
      await prisma.classMember.count({ where: { classId: classRenameId, studentId: lockedId } }),
    ).toBe(1);
    await prisma.classMember.deleteMany({ where: { studentId: lockedId } });
    await prisma.user.delete({ where: { id: lockedId } });
  });
});
