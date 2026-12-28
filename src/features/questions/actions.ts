'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getFieldErrors, questionSchema } from '@/features/shared/validation';
import type { ActionState, CsvImportReport } from '@/features/shared/action-state';
import { getPrisma } from '@/features/shared/db';
import { getCsvImportLimits } from '@/features/questions/lib/csv-config';
import {
  draftRowToQuestionInput,
  parseQuestionCsv,
  validateCsvDraftRow,
} from '@/features/questions/lib/csv-import';
import type { CsvDraftRow } from '@/features/questions/lib/csv-import';
import { duplicateKey } from '@/features/questions/lib/question-duplicates';

function questionInput(formData: FormData) {
  const questionId = String(formData.get('questionId') ?? '').trim();
  return {
    questionId: questionId || undefined,
    text: formData.get('text'),
    type: formData.get('type'),
    points: formData.get('points'),
    options: formData.getAll('options').map(String),
    correctIndexes: formData.getAll('correctIndexes').map(Number),
    tags: String(formData.get('tags') ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  };
}

export async function saveQuestionAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const parsed = questionSchema.safeParse(questionInput(formData));
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Kiểm tra lại thông tin câu hỏi.',
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const prisma = getPrisma();
  await prisma.$transaction(async (transaction) => {
    if (input.questionId) {
      const question = await transaction.question.findFirst({
        where: { id: input.questionId, authorId: session.id },
        select: { id: true },
      });
      if (!question) notFound();
      await transaction.question.update({
        where: { id: question.id },
        data: {
          text: input.text,
          type: input.type,
          points: input.points,
          options: {
            deleteMany: {},
            create: input.options.map((text, sortOrder) => ({
              text,
              sortOrder,
              isCorrect: input.correctIndexes.includes(sortOrder),
            })),
          },
        },
      });
      await transaction.questionTag.deleteMany({ where: { questionId: question.id } });
      const tags = await Promise.all(
        [...new Set(input.tags)].map((name) =>
          transaction.tag.upsert({ where: { name }, update: {}, create: { name } }),
        ),
      );
      if (tags.length) {
        await transaction.questionTag.createMany({
          data: tags.map((tag) => ({ questionId: question.id, tagId: tag.id })),
        });
      }
      return;
    }

    const question = await transaction.question.create({
      data: {
        authorId: session.id,
        text: input.text,
        type: input.type,
        points: input.points,
        options: {
          create: input.options.map((text, sortOrder) => ({
            text,
            sortOrder,
            isCorrect: input.correctIndexes.includes(sortOrder),
          })),
        },
      },
    });
    const tags = await Promise.all(
      [...new Set(input.tags)].map((name) =>
        transaction.tag.upsert({ where: { name }, update: {}, create: { name } }),
      ),
    );
    if (tags.length) {
      await transaction.questionTag.createMany({
        data: tags.map((tag) => ({ questionId: question.id, tagId: tag.id })),
      });
    }
  });

  revalidatePath('/teacher/questions');
  return { ok: true, message: 'Đã lưu câu hỏi.', fieldErrors: {} };
}

export async function archiveQuestionAction(questionId: string): Promise<void> {
  const session = await requireRole('TEACHER');
  const question = await getPrisma().question.findFirst({
    where: { id: questionId, authorId: session.id },
    select: { id: true },
  });
  if (!question) notFound();
  await getPrisma().question.update({
    where: { id: question.id },
    data: { archivedAt: new Date() },
  });
  revalidatePath('/teacher/questions');
  revalidatePath(`/teacher/questions/${question.id}`);
}

const IMPORT_ERROR_PREVIEW = 50;
const IMPORT_BUSY_MESSAGE = 'Đang có lần nhập khác chạy, hãy thử lại sau ít giây';
const IMPORT_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 } as const;

const IMPORT_BUSY_CODES = new Set(['P2028', 'P2034', '40P01', '55P03']);

function hasImportBusyCode(value: unknown, depth = 0): boolean {
  if (depth > 4 || typeof value !== 'object' || value === null) return false;
  const candidate = value as {
    code?: unknown;
    originalCode?: unknown;
    meta?: unknown;
    cause?: unknown;
    driverAdapterError?: unknown;
  };
  if (
    (typeof candidate.code === 'string' && IMPORT_BUSY_CODES.has(candidate.code)) ||
    (typeof candidate.originalCode === 'string' && IMPORT_BUSY_CODES.has(candidate.originalCode))
  ) {
    return true;
  }
  return (
    hasImportBusyCode(candidate.meta, depth + 1) ||
    hasImportBusyCode(candidate.driverAdapterError, depth + 1) ||
    hasImportBusyCode(candidate.cause, depth + 1)
  );
}

function isImportBusyError(error: unknown): boolean {
  if (hasImportBusyCode(error)) return true;
  if (error instanceof Error) {
    return /P2028|P2034|40P01|55P03|Transaction API error|Unable to start a transaction|transaction.*(?:expired|timeout|closed)|lock timeout|deadlock/i.test(
      error.message,
    );
  }
  return false;
}

function buildImportMessage(report: CsvImportReport): string {
  if (report.dryRun) {
    return `Kiểm tra xong. ${report.importedCount} dòng hợp lệ sẽ được nhập, ${report.skippedDuplicates.length} dòng trùng sẽ bị bỏ qua, ${report.errorCount} lỗi.`;
  }
  return `Đã nhập ${report.importedCount} dòng. Bỏ qua ${report.skippedDuplicates.length} dòng trùng. ${report.errorCount} dòng lỗi.`;
}

function previewErrors(errors: CsvImportReport['errors']): CsvImportReport['errors'] {
  return errors.slice(0, IMPORT_ERROR_PREVIEW);
}

export async function importQuestionsFromCsvAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireRole('TEACHER');
  const rawFile = formData.get('file');
  const dryRunValue = formData.get('dryRun');
  const dryRun = dryRunValue === 'true' || dryRunValue === 'on' || dryRunValue === '1';

  if (!(rawFile instanceof File) || rawFile.size === 0) {
    return {
      ok: false,
      message: 'Vui lòng chọn file CSV.',
      fieldErrors: { file: ['Vui lòng chọn file CSV.'] },
    };
  }

  const fileName = rawFile.name.toLowerCase();
  if (!fileName.endsWith('.csv')) {
    return {
      ok: false,
      message: 'File phải có định dạng .csv.',
      fieldErrors: { file: ['File phải có định dạng .csv.'] },
    };
  }

  const limits = getCsvImportLimits();
  if (rawFile.size > limits.maxBytes) {
    const report: CsvImportReport = {
      importedCount: 0,
      skippedDuplicates: [],
      errors: [
        {
          lineNumber: 0,
          message: `Kích thước file vượt giới hạn ${limits.maxBytes} byte.`,
        },
      ],
      errorCount: 1,
      ignoredColumns: [],
      dryRun,
    };
    return {
      ok: false,
      message: 'File vượt kích thước cho phép.',
      fieldErrors: { file: [report.errors[0].message] },
      importReport: report,
    };
  }

  const bytes = Buffer.from(await rawFile.arrayBuffer());
  const parsed = parseQuestionCsv(bytes, limits);

  if (!parsed.ok) {
    const errors = parsed.errors;
    const report: CsvImportReport = {
      importedCount: 0,
      skippedDuplicates: [],
      errors: previewErrors(errors),
      errorCount: errors.length,
      ignoredColumns: [],
      dryRun,
    };
    return {
      ok: false,
      message: errors[0]?.message ?? 'File CSV không hợp lệ.',
      fieldErrors: { file: [errors[0]?.message ?? 'File CSV không hợp lệ.'] },
      importReport: report,
    };
  }

  const rowErrors = [...parsed.rowErrors];
  const validRows: CsvDraftRow[] = [];
  for (const row of parsed.rows) {
    const errors = validateCsvDraftRow(row);
    if (errors.length > 0) {
      rowErrors.push(...errors);
      continue;
    }
    validRows.push(row);
  }

  const prisma = getPrisma();
  let result: {
    importedCount: number;
    skippedDuplicates: CsvImportReport['skippedDuplicates'];
  };
  try {
    result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('lock_timeout', ${`${IMPORT_TRANSACTION_OPTIONS.timeout}ms`}, true)`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`csv-import:${session.id}`}, 0))`;

      const existing = await tx.question.findMany({
        where: { authorId: session.id, archivedAt: null },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          text: true,
          options: { select: { text: true } },
        },
      });

      const existingKeyToId = new Map<string, string>();
      for (const question of existing) {
        const key = duplicateKey({ questionText: question.text, options: question.options });
        if (!existingKeyToId.has(key)) {
          existingKeyToId.set(key, question.id);
        }
      }

      const seenInFile = new Map<string, number>();
      const skippedDuplicates: CsvImportReport['skippedDuplicates'] = [];
      const rowsToImport: typeof validRows = [];

      for (const row of validRows) {
        const key = duplicateKey(row);
        const duplicateLine = seenInFile.get(key);
        if (duplicateLine !== undefined) {
          skippedDuplicates.push({ lineNumber: row.lineNumber, duplicateOfLine: duplicateLine });
          continue;
        }
        const existingQuestionId = existingKeyToId.get(key);
        if (existingQuestionId) {
          skippedDuplicates.push({ lineNumber: row.lineNumber, existingQuestionId });
          continue;
        }
        seenInFile.set(key, row.lineNumber);
        rowsToImport.push(row);
      }

      if (!dryRun && rowsToImport.length > 0) {
        const questionRows = rowsToImport.map((row) => {
          const input = draftRowToQuestionInput(row);
          return {
            id: randomUUID(),
            authorId: session.id,
            text: input.text,
            type: input.type,
            points: input.points,
          };
        });

        const optionRows: {
          questionId: string;
          text: string;
          sortOrder: number;
          isCorrect: boolean;
        }[] = [];
        for (let index = 0; index < rowsToImport.length; index += 1) {
          const row = rowsToImport[index];
          const questionId = questionRows[index].id;
          row.options.forEach((option, sortOrder) => {
            optionRows.push({
              questionId,
              text: option.text,
              sortOrder,
              isCorrect: option.isCorrect,
            });
          });
        }

        await tx.question.createMany({ data: questionRows });
        await tx.questionOption.createMany({ data: optionRows });

        const uniqueTagNames = [...new Set(rowsToImport.flatMap((row) => row.tags))];
        const tagIdByName = new Map<string, string>();
        for (const name of uniqueTagNames) {
          const tag = await tx.tag.upsert({
            where: { name },
            update: {},
            create: { name },
            select: { id: true, name: true },
          });
          tagIdByName.set(tag.name, tag.id);
        }

        const questionTagPairs = new Map<string, { questionId: string; tagId: string }>();
        for (let index = 0; index < rowsToImport.length; index += 1) {
          const questionId = questionRows[index].id;
          for (const tagName of rowsToImport[index].tags) {
            const tagId = tagIdByName.get(tagName);
            if (!tagId) continue;
            const pairKey = `${questionId}:${tagId}`;
            if (!questionTagPairs.has(pairKey)) {
              questionTagPairs.set(pairKey, { questionId, tagId });
            }
          }
        }

        const questionTagRows = [...questionTagPairs.values()];
        if (questionTagRows.length > 0) {
          await tx.questionTag.createMany({ data: questionTagRows });
        }
      }

      return {
        importedCount: rowsToImport.length,
        skippedDuplicates,
      };
    }, IMPORT_TRANSACTION_OPTIONS);
  } catch (error) {
    if (isImportBusyError(error)) {
      return { ok: false, message: IMPORT_BUSY_MESSAGE, fieldErrors: {} };
    }
    throw error;
  }

  const report: CsvImportReport = {
    importedCount: result.importedCount,
    skippedDuplicates: result.skippedDuplicates,
    errors: previewErrors(rowErrors),
    errorCount: rowErrors.length,
    ignoredColumns: parsed.ignoredColumns,
    dryRun,
  };

  if (!dryRun && report.importedCount > 0) {
    revalidatePath('/teacher/questions');
  }

  return {
    ok: true,
    message: buildImportMessage(report),
    fieldErrors: {},
    importReport: report,
  };
}
