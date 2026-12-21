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
import {
  addClassMember,
  deleteClass,
  removeClassMember,
  renameClass,
} from '@/features/classes/lib/class-service';

function revalidateClass(classId?: string) {
  revalidatePath('/teacher/classes');
  revalidatePath('/admin/classes');
  if (classId) {
    revalidatePath(`/teacher/classes/${classId}`);
    revalidatePath(`/admin/classes/${classId}`);
  }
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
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
  if (!classId.success) notFound();
  const name = classNameSchema.safeParse(formData.get('name'));
  if (!name.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: name.success ? {} : { name: ['Tên lớp là bắt buộc và tối đa 100 ký tự.'] },
    };
  }

  const result = await renameClass({ ownerId: session.id }, classId.data.classId, name.data);
  if (result.ok) revalidateClass(classId.data.classId);
  return result;
}

export async function deleteClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = classIdSchema.safeParse({ classId: formData.get('classId') });
  if (!parsed.success) notFound();

  const result = await deleteClass({ ownerId: session.id }, parsed.data.classId);
  if (result.ok) revalidateClass(parsed.data.classId);
  return result;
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

  const result = await addClassMember(
    { ownerId: session.id },
    parsed.data.classId,
    parsed.data.username,
  );
  if (result.ok) revalidateClass(parsed.data.classId);
  return result;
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

  const result = await removeClassMember(
    { ownerId: session.id },
    parsed.data.classId,
    parsed.data.studentId,
  );
  if (result.ok) revalidateClass(parsed.data.classId);
  return result;
}
