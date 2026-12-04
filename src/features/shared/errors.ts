import { Prisma } from '@/generated/prisma/client';
import { z } from 'zod';
import type { ActionState } from '@/features/shared/action-state';
import { getFieldErrors } from '@/features/shared/validation';

export function toActionState(error: unknown, fallback: { message: string }): ActionState {
  if (error instanceof z.ZodError) {
    return {
      ok: false,
      message: fallback.message,
      fieldErrors: getFieldErrors(error),
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return {
        ok: false,
        message: 'Tên đăng nhập đã được sử dụng.',
        fieldErrors: { username: ['Tên đăng nhập đã được sử dụng.'] },
      };
    }
    if (error.code === 'P2034') {
      return {
        ok: false,
        message: 'Lỗi đồng thời, vui lòng thử lại.',
        fieldErrors: {},
      };
    }
  }

  return {
    ok: false,
    message: fallback.message,
    fieldErrors: {},
  };
}
