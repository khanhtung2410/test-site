'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { requireRole } from '@/features/auth/session';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import {
  classIdSchema,
  classMemberSchema,
  classNameSchema,
  getFieldErrors,
  removeClassMemberSchema,
} from '@/features/shared/validation';

function isUniqueNameError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function ownedClassId(classId: string, ownerId: string): Promise<string> {
  const found = await getPrisma().class.findFirst({
    where: { id: classId, ownerId },
    select: { id: true },
  });
  if (!found) notFound();
  return found.id;
}

function revalidateClass(classId?: string) {
  revalidatePath('/teacher/classes');
  if (classId) revalidatePath(`/teacher/classes/${classId}`);
}

export async function createClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = classNameSchema.safeParse(formData.get('name'));
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: { name: ['Tên lớp là bắt buộc và tối đa 100 ký tự.'] },
    };
  }

  try {
    await getPrisma().class.create({
      data: { ownerId: session.id, name: parsed.data },
    });
  } catch (error) {
    if (isUniqueNameError(error)) {
      return {
        ok: false,
        message: 'Kiểm tra lại thông tin lớp.',
        fieldErrors: { name: ['Tên lớp đã tồn tại.'] },
      };
    }
    throw error;
  }

  revalidateClass();
  return { ok: true, message: 'Đã tạo lớp.', fieldErrors: {} };
}

export async function renameClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const classId = classIdSchema.safeParse({ classId: formData.get('classId') });
  const name = classNameSchema.safeParse(formData.get('name'));
  if (!classId.success || !name.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: name.success ? {} : { name: ['Tên lớp là bắt buộc và tối đa 100 ký tự.'] },
    };
  }

  await ownedClassId(classId.data.classId, session.id);
  try {
    await getPrisma().class.update({
      where: { id: classId.data.classId },
      data: { name: name.data },
    });
  } catch (error) {
    if (isUniqueNameError(error)) {
      return {
        ok: false,
        message: 'Kiểm tra lại thông tin lớp.',
        fieldErrors: { name: ['Tên lớp đã tồn tại.'] },
      };
    }
    throw error;
  }

  revalidateClass(classId.data.classId);
  return { ok: true, message: 'Đã đổi tên lớp.', fieldErrors: {} };
}

export async function deleteClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = classIdSchema.safeParse({ classId: formData.get('classId') });
  if (!parsed.success) notFound();

  await ownedClassId(parsed.data.classId, session.id);
  const examCount = await getPrisma().examClass.count({
    where: { classId: parsed.data.classId },
  });
  if (examCount > 0) {
    return {
      ok: false,
      message: 'Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.',
      fieldErrors: {},
    };
  }

  try {
    await getPrisma().class.delete({ where: { id: parsed.data.classId } });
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

  revalidateClass(parsed.data.classId);
  return { ok: true, message: 'Đã xóa lớp.', fieldErrors: {} };
}

export async function addClassMemberAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = classMemberSchema.safeParse({
    classId: formData.get('classId'),
    username: formData.get('username'),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại tên đăng nhập.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  await ownedClassId(parsed.data.classId, session.id);
  const student = await getPrisma().user.findUnique({
    where: { username: parsed.data.username },
    select: { id: true, role: true },
  });
  if (!student || student.role !== 'STUDENT') {
    return {
      ok: false,
      message: 'Không tìm thấy học viên.',
      fieldErrors: { username: ['Không tìm thấy học viên.'] },
    };
  }

  await getPrisma().classMember.createMany({
    data: [{ classId: parsed.data.classId, studentId: student.id }],
    skipDuplicates: true,
  });
  revalidateClass(parsed.data.classId);
  return { ok: true, message: 'Đã thêm học viên.', fieldErrors: {} };
}

export async function removeClassMemberAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = removeClassMemberSchema.safeParse({
    classId: formData.get('classId'),
    studentId: formData.get('studentId'),
  });
  if (!parsed.success) notFound();

  await ownedClassId(parsed.data.classId, session.id);
  await getPrisma().classMember.deleteMany({
    where: { classId: parsed.data.classId, studentId: parsed.data.studentId },
  });
  revalidateClass(parsed.data.classId);
  return { ok: true, message: 'Đã bớt học viên.', fieldErrors: {} };
}
