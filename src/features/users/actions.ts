'use server';

import { hash } from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { requireRole } from '@/features/auth/session';
import type { ActionState } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import {
  createUserSchema,
  getFieldErrors,
  resetPasswordSchema,
  updateUserSchema,
} from '@/features/shared/validation';

export async function createUserAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = createUserSchema.safeParse({
    name: formData.get('name'),
    username: formData.get('username'),
    password: formData.get('password'),
    role: formData.get('role'),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin tài khoản.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await getPrisma().user.create({
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        passwordHash,
        role: parsed.data.role,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        ok: false,
        message: 'Tên đăng nhập đã được sử dụng.',
        fieldErrors: { username: ['Tên đăng nhập đã được sử dụng.'] },
      };
    }
    throw error;
  }

  revalidatePath('/admin/users');
  return { ok: true, message: 'Đã tạo tài khoản.', fieldErrors: {} };
}

export async function updateUserAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = updateUserSchema.safeParse({
    userId: formData.get('userId'),
    name: formData.get('name'),
    role: formData.get('role'),
    locked: formData.get('locked') === 'true',
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin tài khoản.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  let allowed: boolean;
  try {
    allowed = await getPrisma().$transaction(
      async (transaction) => {
        const current = await transaction.user.findUnique({
          where: { id: input.userId },
          select: { id: true, role: true, locked: true },
        });
        if (!current) notFound();

        const removesActiveAdmin =
          current.role === 'ADMIN' && !current.locked && (input.role !== 'ADMIN' || input.locked);
        if (removesActiveAdmin) {
          const activeAdmins = await transaction.user.count({
            where: { role: 'ADMIN', locked: false },
          });
          if (activeAdmins <= 1) return false;
        }

        const accessChanged = current.role !== input.role || current.locked !== input.locked;
        await transaction.user.update({
          where: { id: current.id },
          data: {
            name: input.name,
            role: input.role,
            locked: input.locked,
            ...(accessChanged ? { sessionVersion: { increment: 1 } } : {}),
          },
        });
        return true;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      return {
        ok: false,
        message: 'Cập nhật đang bị tranh chấp, thử lại.',
        fieldErrors: {},
      };
    }
    throw error;
  }
  if (!allowed) {
    return {
      ok: false,
      message: 'Không thể khóa hoặc hạ vai trò admin cuối cùng.',
      fieldErrors: {},
    };
  }

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${input.userId}`);
  return { ok: true, message: 'Đã cập nhật tài khoản.', fieldErrors: {} };
}

export async function resetUserPasswordAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole('ADMIN');
  const parsed = resetPasswordSchema.safeParse({
    userId: formData.get('userId'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Mật khẩu mới phải dài từ 8 đến 72 ký tự.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const passwordHash = await hash(parsed.data.password, 12);
  const updated = await getPrisma().user.updateMany({
    where: { id: parsed.data.userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
  });
  if (!updated.count) notFound();

  revalidatePath('/admin/users');
  revalidatePath(`/admin/users/${parsed.data.userId}`);
  return { ok: true, message: 'Đã đặt lại mật khẩu và kết thúc các phiên cũ.', fieldErrors: {} };
}
