import { z } from 'zod';
import { isRole, type Role } from '@/constants/roles';

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(32)
  .regex(/^[a-z0-9._-]+$/);

const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === value;
  });

export const loginSchema = z.object({
  username,
  password: z.string().min(1).max(72),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(1).max(100),
  username,
  password: z.string().min(8).max(72),
  role: z.string().refine((value): value is Role => isRole(value)),
});

export const updateUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  role: z.string().refine((value): value is Role => isRole(value)),
  locked: z.boolean(),
});

export const resetPasswordSchema = z.object({
  userId: z.string().min(1),
  password: z.string().min(8).max(72),
});

const QUESTION_MAX_OPTIONS = 6;

function parseDecimalInteger(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
}

export const questionSchema = z
  .object({
    questionId: z.string().optional(),
    text: z
      .string()
      .trim()
      .min(1, { error: 'Nội dung câu hỏi không được để trống.' })
      .max(2000, { error: 'Nội dung câu hỏi tối đa 2000 ký tự.' }),
    type: z.enum(['SINGLE', 'MULTI']),
    points: z.preprocess(
      parseDecimalInteger,
      z
        .number({ error: 'Điểm phải là số nguyên từ 1 đến 100.' })
        .int({ error: 'Điểm phải là số nguyên từ 1 đến 100.' })
        .min(1, { error: 'Điểm phải là số nguyên từ 1 đến 100.' })
        .max(100, { error: 'Điểm phải là số nguyên từ 1 đến 100.' }),
    ),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, { error: 'Đáp án không được để trống.' })
          .max(500, { error: 'Đáp án tối đa 500 ký tự.' }),
      )
      .min(2, { error: 'Câu hỏi phải có ít nhất hai đáp án.' })
      .max(QUESTION_MAX_OPTIONS, { error: 'Tối đa 6 đáp án.' }),
    correctIndexes: z
      .array(
        z.coerce
          .number({ error: 'Đáp án đúng không hợp lệ.' })
          .int({ error: 'Đáp án đúng không hợp lệ.' })
          .min(0, { error: 'Đáp án đúng không hợp lệ.' })
          .max(QUESTION_MAX_OPTIONS - 1, { error: 'Đáp án đúng không hợp lệ.' }),
      )
      .min(1, { error: 'Đáp án đúng không được để trống.' })
      .max(QUESTION_MAX_OPTIONS, { error: 'Đáp án đúng không hợp lệ.' }),
    tags: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .min(1, { error: 'Tag không được để trống.' })
          .max(30, { error: 'Tag tối đa 30 ký tự.' }),
      )
      .max(5, { error: 'Tối đa 5 tag.' }),
  })
  .superRefine((value, context) => {
    if (
      new Set(value.options.map((option) => option.toLowerCase())).size !== value.options.length
    ) {
      context.addIssue({ code: 'custom', path: ['options'], message: 'Đáp án không được trùng.' });
    }
    if (new Set(value.correctIndexes).size !== value.correctIndexes.length) {
      context.addIssue({
        code: 'custom',
        path: ['correctIndexes'],
        message: 'Đáp án đúng không được chọn trùng.',
      });
    }
    if (value.correctIndexes.some((index) => index >= value.options.length)) {
      context.addIssue({
        code: 'custom',
        path: ['correctIndexes'],
        message: 'Đáp án đúng không hợp lệ.',
      });
    }
    if (value.type === 'SINGLE' && value.correctIndexes.length > 1) {
      context.addIssue({
        code: 'custom',
        path: ['correctIndexes'],
        message: 'Câu một đáp án phải có đúng một đáp án đúng.',
      });
    }
    if (new Set(value.tags).size !== value.tags.length) {
      context.addIssue({ code: 'custom', path: ['tags'], message: 'Tag không được trùng.' });
    }
  });

export const classNameSchema = z.string().trim().min(1).max(100);

export const classIdSchema = z.object({
  classId: z.string().min(1),
});

export const classMemberSchema = z.object({
  classId: z.string().min(1),
  username,
});

export const removeClassMemberSchema = z.object({
  classId: z.string().min(1),
  studentId: z.string().min(1),
});

export const adminClassSchema = z.object({
  name: classNameSchema,
  ownerId: z.string().min(1),
});

export const examSchema = z
  .object({
    examId: z.string().optional(),
    title: z.string().trim().min(1).max(200),
    durationMinutes: z.coerce.number().int().min(1).max(480),
    maxAttempts: z.coerce.number().int().min(1).max(10),
    allowReview: z.boolean(),
    opensAt: localDateTime,
    closesAt: localDateTime,
    questionIds: z.array(z.string().min(1)).min(1).max(100),
    classIds: z.array(z.string().min(1)).max(50).default([]),
  })
  .transform((value) => ({
    ...value,
    opensAt: new Date(`${value.opensAt}:00+07:00`),
    closesAt: new Date(`${value.closesAt}:00+07:00`),
  }))
  .superRefine((value, context) => {
    if (!Number.isFinite(value.opensAt.getTime()) || !Number.isFinite(value.closesAt.getTime())) {
      context.addIssue({ code: 'custom', path: ['opensAt'], message: 'Thời gian không hợp lệ.' });
    }
    if (value.closesAt <= value.opensAt) {
      context.addIssue({
        code: 'custom',
        path: ['closesAt'],
        message: 'Thời gian đóng phải sau thời gian mở.',
      });
    }
    if (new Set(value.questionIds).size !== value.questionIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['questionIds'],
        message: 'Câu hỏi trong đề không được trùng.',
      });
    }
    if (new Set(value.classIds).size !== value.classIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['classIds'],
        message: 'Lớp được gán không được trùng.',
      });
    }
  });

export const answerSchema = z
  .object({
    attemptId: z.string().min(1),
    questionId: z.string().min(1),
    optionIds: z.array(z.string().min(1)).max(6),
    clientSeq: z.coerce.number().int().min(0).default(0),
    clientId: z.string().max(191).default(''),
  })
  .superRefine((value, context) => {
    if (new Set(value.optionIds).size !== value.optionIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['optionIds'],
        message: 'Đáp án không được chọn trùng.',
      });
    }
  });

export const answerInputSchema = z
  .object({
    questionId: z.string().min(1),
    optionIds: z.array(z.string().min(1)).max(6),
    clientSeq: z.coerce.number().int().min(0).default(0),
    clientId: z.string().max(191).default(''),
  })
  .superRefine((value, context) => {
    if (new Set(value.optionIds).size !== value.optionIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['optionIds'],
        message: 'Đáp án không được chọn trùng.',
      });
    }
  });

export function getFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string') continue;
    fieldErrors[field] ??= [];
    fieldErrors[field].push(issue.message);
  }
  return fieldErrors;
}
