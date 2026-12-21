'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { z } from 'zod';
import { requireRole } from '@/features/auth/session';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import {
  adminClassSchema,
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

const assignSchema = z.object({
  classId: z.string().min(1),
  examId: z.string().min(1),
});

function revalidate(classId?: string) {
  revalidatePath('/admin/classes');
  revalidatePath('/teacher/classes');
  revalidatePath('/teacher/exams');
  if (classId) {
    revalidatePath(`/admin/classes/${classId}`);
    revalidatePath(`/teacher/classes/${classId}`);
  }
}

export async function adminCreateClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = adminClassSchema.safeParse({
    name: formData.get('name'),
    ownerId: formData.get('ownerId'),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const owner = await getPrisma().user.findFirst({
    where: { id: parsed.data.ownerId, role: 'TEACHER' },
    select: { id: true },
  });
  if (!owner) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: { ownerId: ['Không tìm thấy giáo viên.'] },
    };
  }

  try {
    await getPrisma().class.create({
      data: { ownerId: owner.id, name: parsed.data.name },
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

  revalidate();
  return { ok: true, message: 'Đã tạo lớp.', fieldErrors: {} };
}

export async function adminRenameClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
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
  const result = await renameClass({}, classId.data.classId, name.data);
  if (result.ok) revalidate(classId.data.classId);
  return result;
}

export async function adminDeleteClassAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = classIdSchema.safeParse({ classId: formData.get('classId') });
  if (!parsed.success) notFound();
  const result = await deleteClass({}, parsed.data.classId);
  if (result.ok) revalidate(parsed.data.classId);
  return result;
}

export async function adminAddClassMemberAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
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
  const result = await addClassMember({}, parsed.data.classId, parsed.data.username);
  if (result.ok) revalidate(parsed.data.classId);
  return result;
}

export async function adminRemoveClassMemberAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = removeClassMemberSchema.safeParse({
    classId: formData.get('classId'),
    studentId: formData.get('studentId'),
  });
  if (!parsed.success) notFound();
  const result = await removeClassMember({}, parsed.data.classId, parsed.data.studentId);
  if (result.ok) revalidate(parsed.data.classId);
  return result;
}

export async function adminAssignExamAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = assignSchema.safeParse({
    classId: formData.get('classId'),
    examId: formData.get('examId'),
  });
  if (!parsed.success) notFound();

  try {
    await getPrisma().$transaction(async (tx) => {
      const [cls, exam] = await Promise.all([
        tx.class.findUnique({ where: { id: parsed.data.classId }, select: { id: true } }),
        tx.exam.findUnique({ where: { id: parsed.data.examId }, select: { id: true } }),
      ]);
      if (!cls || !exam) notFound();
      await tx.examClass.createMany({
        data: [{ classId: cls.id, examId: exam.id }],
        skipDuplicates: true,
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      notFound();
    }
    throw error;
  }
  revalidate(parsed.data.classId);
  return { ok: true, message: 'Đã gán đề vào lớp.', fieldErrors: {} };
}

export async function adminUnassignExamAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = assignSchema.safeParse({
    classId: formData.get('classId'),
    examId: formData.get('examId'),
  });
  if (!parsed.success) notFound();

  const deleted = await getPrisma().examClass.deleteMany({
    where: { classId: parsed.data.classId, examId: parsed.data.examId },
  });
  if (deleted.count === 0) notFound();
  revalidate(parsed.data.classId);
  return { ok: true, message: 'Đã gỡ đề khỏi lớp.', fieldErrors: {} };
}
