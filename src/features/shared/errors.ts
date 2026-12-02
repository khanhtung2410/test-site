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
        message: 'Ten dang nhap da duoc su dung.',
        fieldErrors: { username: ['Ten dang nhap da duoc su dung.'] },
      };
    }
    if (error.code === 'P2034') {
      return {
        ok: false,
        message: 'Loi dong thoi, vui long thu lai.',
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
