import 'server-only';
import { notFound } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';

export type ClassScope = { ownerId?: string };

function where(scope: ClassScope, classId: string) {
  return { id: classId, ...(scope.ownerId ? { ownerId: scope.ownerId } : {}) };
}

export async function renameClass(
  scope: ClassScope,
  classId: string,
  name: string,
): Promise<ActionState> {
  try {
    const updated = await getPrisma().class.updateMany({
      where: where(scope, classId),
      data: { name },
    });
    if (updated.count === 0) notFound();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        ok: false,
        message: 'Kiểm tra lại thông tin lớp.',
        fieldErrors: { name: ['Tên lớp đã tồn tại.'] },
      };
    }
    throw error;
  }
  return { ok: true, message: 'Đã đổi tên lớp.', fieldErrors: {} };
}

export async function deleteClass(scope: ClassScope, classId: string): Promise<ActionState> {
  try {
    const deleted = await getPrisma().class.deleteMany({ where: where(scope, classId) });
    if (deleted.count === 0) notFound();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return {
        ok: false,
        message: 'Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.',
        fieldErrors: {},
      };
    }
    throw error;
  }
  return { ok: true, message: 'Đã xóa lớp.', fieldErrors: {} };
}

export async function addClassMember(
  scope: ClassScope,
  classId: string,
  username: string,
): Promise<ActionState> {
  try {
    return await getPrisma().$transaction(async (tx): Promise<ActionState> => {
      const found = await tx.class.findFirst({
        where: where(scope, classId),
        select: { id: true },
      });
      if (!found) notFound();

      const student = await tx.user.findUnique({
        where: { username },
        select: { id: true, role: true },
      });
      if (!student || student.role !== 'STUDENT') {
        return {
          ok: false,
          message: 'Không tìm thấy học viên.',
          fieldErrors: { username: ['Không tìm thấy học viên.'] },
        };
      }

      await tx.classMember.createMany({
        data: [{ classId: found.id, studentId: student.id }],
        skipDuplicates: true,
      });
      return { ok: true, message: 'Đã thêm học viên.', fieldErrors: {} };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      notFound();
    }
    throw error;
  }
}

export async function removeClassMember(
  scope: ClassScope,
  classId: string,
  studentId: string,
): Promise<ActionState> {
  const found = await getPrisma().class.findFirst({
    where: where(scope, classId),
    select: { id: true },
  });
  if (!found) notFound();

  await getPrisma().classMember.deleteMany({
    where: { classId: found.id, studentId },
  });
  return { ok: true, message: 'Đã bớt học viên.', fieldErrors: {} };
}
