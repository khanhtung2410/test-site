import { loadEnvFile } from 'node:process';

for (const file of ['.env.test', '.env']) {
  try {
    loadEnvFile(file);
  } catch {
    // optional in CI or preconfigured shells
  }
}

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { z } from 'zod';

const ctx = vi.hoisted(() => ({
  suffix: 'csvimp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
  current: { id: '', role: 'TEACHER' as 'TEACHER' | 'STUDENT' | 'ADMIN' },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/session', () => ({
  requireRole: async (role: string) => {
    if (ctx.current.role !== role) throw new Error('NEXT_NOT_FOUND');
    return {
      id: ctx.current.id,
      name: 'Teacher',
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

import { importQuestionsFromCsvAction } from '@/features/questions/actions';
import { Prisma } from '@/generated/prisma/client';
import { questionSchema } from '@/features/shared/validation';
import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';
import type { ActionState } from '@/features/shared/action-state';
import { startAttempt, submitAttempt, saveAnswer } from '@/features/attempts/lib/attempt-service';
import { waitForLockWait } from '@/test/pg-barrier';

const prisma = getPrisma();
const teacherId = 'user_' + ctx.suffix + '_teacher';
const otherTeacherId = 'user_' + ctx.suffix + '_teacher2';
const studentId = 'user_' + ctx.suffix + '_student';
const adminId = 'user_' + ctx.suffix + '_admin';

function formDataFromFile(bytes: Buffer, name: string, dryRun = false): FormData {
  const data = new FormData();
  const normalized = Buffer.from(bytes);
  const file = new File([normalized], name, { type: 'text/csv' });
  data.set('file', file);
  if (dryRun) data.set('dryRun', 'true');
  return data;
}

function csv(lines: string[]): Buffer {
  return Buffer.from(lines.join('\n'), 'utf8');
}

function header() {
  return 'noi_dung,diem,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung,the';
}

function row(
  text: string,
  points: string,
  a1: string,
  a2: string,
  a3: string,
  a4: string,
  correct: string,
  tags: string,
): string {
  return [text, points, a1, a2, a3, a4, correct, tags].join(',');
}

const tagBase = `t${ctx.suffix.replace(/[^a-z0-9]/g, '').slice(-10)}`;

function tagName(suffix: string) {
  return `${tagBase}_${suffix}`.slice(0, 30);
}

async function cleanup() {
  await prisma.attemptAnswer.deleteMany({
    where: { attempt: { exam: { authorId: { in: [teacherId, otherTeacherId] } } } },
  });
  await prisma.attemptQuestion.deleteMany({
    where: { attempt: { exam: { authorId: { in: [teacherId, otherTeacherId] } } } },
  });
  await prisma.attempt.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.examQuestion.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.examClass.deleteMany({
    where: { exam: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.exam.deleteMany({ where: { authorId: { in: [teacherId, otherTeacherId] } } });
  await prisma.classMember.deleteMany({
    where: { studentId: { in: [studentId] } },
  });
  await prisma.class.deleteMany({ where: { ownerId: { in: [teacherId, otherTeacherId] } } });
  await prisma.questionTag.deleteMany({
    where: { question: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.questionOption.deleteMany({
    where: { question: { authorId: { in: [teacherId, otherTeacherId] } } },
  });
  await prisma.question.deleteMany({ where: { authorId: { in: [teacherId, otherTeacherId] } } });
  await prisma.tag.deleteMany({ where: { name: { startsWith: tagBase } } });
  await prisma.user.deleteMany({
    where: { id: { in: [teacherId, otherTeacherId, studentId, adminId] } },
  });
}

async function questionCount(authorId = teacherId) {
  return prisma.question.count({ where: { authorId } });
}

describe('importQuestionsFromCsvAction', () => {
  beforeAll(async () => {
    await cleanup();
    ctx.current = { id: teacherId, role: 'TEACHER' };
    await prisma.user.createMany({
      data: [
        {
          id: teacherId,
          username: 'teacher_' + ctx.suffix,
          name: 'Teacher',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: otherTeacherId,
          username: 'teacher2_' + ctx.suffix,
          name: 'Teacher 2',
          passwordHash: 'hash',
          role: 'TEACHER',
          sessionVersion: 0,
        },
        {
          id: studentId,
          username: 'student_' + ctx.suffix,
          name: 'Student',
          passwordHash: 'hash',
          role: 'STUDENT',
          sessionVersion: 0,
        },
        {
          id: adminId,
          username: 'admin_' + ctx.suffix,
          name: 'Admin',
          passwordHash: 'hash',
          role: 'ADMIN',
          sessionVersion: 0,
        },
      ],
    });
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('giao vien nhap CSV hop le thanh cong', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const tag = tagName('ok');
    const tag2 = tagName('2');
    const data = csv([
      header(),
      row(`Cau import ok ${ctx.suffix}?`, '2', 'Ha Noi', 'Hue', '', '', '1', tag),
      row(`Chon so nguyen to ${ctx.suffix}?`, '1', '2', '4', '7', '', '1|3', `${tag}|${tag2}`),
    ]);

    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'ok.csv'),
    );

    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(2);
    expect(result.importReport?.skippedDuplicates).toEqual([]);
    expect(result.importReport?.errorCount).toBe(0);

    const questions = await prisma.question.findMany({
      where: { authorId: teacherId, text: { contains: ctx.suffix } },
      include: { options: { orderBy: { sortOrder: 'asc' } }, tags: { include: { tag: true } } },
      orderBy: { createdAt: 'asc' },
    });
    expect(questions).toHaveLength(2);

    const q1 = questions.find((q) => q.text.includes('Cau import ok'));
    expect(q1).toBeTruthy();
    expect(q1?.authorId).toBe(teacherId);
    expect(q1?.type).toBe('SINGLE');
    expect(q1?.points).toBe(2);
    expect(
      q1?.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, sortOrder: o.sortOrder })),
    ).toEqual([
      { text: 'Ha Noi', isCorrect: true, sortOrder: 0 },
      { text: 'Hue', isCorrect: false, sortOrder: 1 },
    ]);
    expect(q1?.tags.map((t) => t.tag.name)).toEqual([tag]);

    const q2 = questions.find((q) => q.text.includes('Chon so nguyen to'));
    expect(q2).toBeTruthy();
    expect(q2?.type).toBe('MULTI');
    expect(
      q2?.options
        .filter((o) => o.isCorrect)
        .map((o) => o.text)
        .sort(),
    ).toEqual(['2', '7']);
  });

  it('hoc vien goi import nhan 404', async () => {
    ctx.current = { id: studentId, role: 'STUDENT' };
    const data = csv([header(), row(`Cau student ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', '')]);
    await expect(
      importQuestionsFromCsvAction(initialActionState, formDataFromFile(data, 'x.csv')),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('Admin goi import nhan 404', async () => {
    ctx.current = { id: adminId, role: 'ADMIN' };
    const data = csv([header(), row(`Cau admin ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', '')]);
    await expect(
      importQuestionsFromCsvAction(initialActionState, formDataFromFile(data, 'x.csv')),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('file 5 dong co 2 dong loi thi luu 3 cau va bao cao loi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `rowmix_${ctx.suffix}`;
    const before = await questionCount();
    const data = csv([
      header(),
      row(`Hop le 1 ${marker}`, '1', 'A', 'B', '', '', '1', ''),
      row(`Loi diem ${marker}`, '0', 'A', 'B', '', '', '1', ''),
      row(`Hop le 2 ${marker}`, '1', 'C', 'D', '', '', '2', ''),
      row(`Loi dap an dung ${marker}`, '1', 'A', 'B', '', '', '9', ''),
      row(`Hop le 3 ${marker}`, '1', 'E', 'F', '', '', '1', ''),
    ]);

    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'mix.csv'),
    );

    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(3);
    expect(result.importReport?.errorCount).toBe(2);
    expect(result.importReport?.errors.map((e) => e.lineNumber).sort((a, b) => a - b)).toEqual([
      3, 5,
    ]);
    const after = await questionCount();
    expect(after - before).toBe(3);
  });

  it('loi muc file: sai ma hoa khong ghi gi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const bad = Buffer.from([0xff, 0xfe, 0x41, 0x42]);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(bad, 'bad.csv'),
    );
    expect(result.ok).toBe(false);
    expect(result.importReport?.errorCount).toBe(1);
    expect(await questionCount()).toBe(before);
  });

  it('loi muc file: thieu cot bat buoc khong ghi gi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const data = csv(['diem,dap_an_1,dap_an_2,dap_an_dung', '1,A,B,1']);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'missing.csv'),
    );
    expect(result.ok).toBe(false);
    expect(result.importReport?.errors.some((e) => e.message.includes('Thiếu cột bắt buộc'))).toBe(
      true,
    );
    expect(await questionCount()).toBe(before);
  });

  it('loi muc file: vuot gioi han so dong khong ghi gi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const lines = [header()];
    for (let i = 0; i < 101; i += 1) {
      lines.push(row(`Qua dong ${i} ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''));
    }
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(csv(lines), 'many.csv'),
    );
    expect(result.ok).toBe(false);
    expect(result.importReport?.errors[0]?.message).toContain('Số dòng dữ liệu vượt giới hạn');
    expect(await questionCount()).toBe(before);
  });

  it('loi muc file: ngoac kep khong dong khong ghi gi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const data = Buffer.from(`${header()}\n"Cau loi ${ctx.suffix},1,A,B,,,1,`, 'utf8');
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'quote.csv'),
    );
    expect(result.ok).toBe(false);
    expect(result.importReport?.errors[0]?.message).toContain('Ngoặc kép không đóng');
    expect(await questionCount()).toBe(before);
  });

  it('dry-run khong ghi du lieu va bao cao giong nhap that', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `dryrun_${ctx.suffix}`;
    const data = csv([
      header(),
      row(`Dry 1 ${marker}`, '1', 'A', 'B', '', '', '1', tagName('dry')),
      row(`Dry 2 ${marker}`, '2', 'C', 'D', '', '', '2', ''),
    ]);
    const beforeQuestions = await prisma.question.count();
    const beforeOptions = await prisma.questionOption.count();
    const beforeTags = await prisma.tag.count();
    const beforeQuestionTags = await prisma.questionTag.count();

    const dry = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'dry.csv', true),
    );
    const real = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'dry.csv', false),
    );

    expect(dry.ok).toBe(true);
    expect(real.ok).toBe(true);
    expect(dry.importReport?.dryRun).toBe(true);
    expect(real.importReport?.dryRun).toBe(false);

    const normalize = (r: typeof dry.importReport) => ({
      importedCount: r?.importedCount,
      skippedDuplicates: r?.skippedDuplicates,
      errors: r?.errors,
      errorCount: r?.errorCount,
      ignoredColumns: r?.ignoredColumns,
    });
    expect(normalize(dry.importReport)).toEqual(normalize(real.importReport));

    // dry-run must not change counts; the real run happens after and is the only writer
    const afterQuestions = await prisma.question.count();
    const afterOptions = await prisma.questionOption.count();
    const afterTags = await prisma.tag.count();
    const afterQuestionTags = await prisma.questionTag.count();
    expect(afterQuestions - beforeQuestions).toBe(2);
    expect(afterOptions - beforeOptions).toBe(4);
    expect(afterTags - beforeTags).toBe(1);
    expect(afterQuestionTags - beforeQuestionTags).toBe(1);
  });

  it('tai lai cung file thi moi dong hop le bi bo qua vi trung; sua dong loi roi tai lai chi nhap dong vua sua', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `reload_${ctx.suffix}`;
    const first = csv([
      header(),
      row(`Reload 1 ${marker}`, '1', 'A', 'B', '', '', '1', ''),
      row(`Reload 2 ${marker}`, '1', 'C', 'D', '', '', '1', ''),
      row(`Reload bad ${marker}`, '1', 'E', '', '', '', '1', ''),
    ]);

    const r1 = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(first, 'reload.csv'),
    );
    expect(r1.ok).toBe(true);
    expect(r1.importReport?.importedCount).toBe(2);
    expect(r1.importReport?.errorCount).toBe(1);

    const r2 = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(first, 'reload.csv'),
    );
    expect(r2.ok).toBe(true);
    expect(r2.importReport?.importedCount).toBe(0);
    expect(r2.importReport?.skippedDuplicates).toHaveLength(2);
    expect(
      r2.importReport?.skippedDuplicates.every((d) => typeof d.existingQuestionId === 'string'),
    ).toBe(true);
    expect(r2.importReport?.errorCount).toBe(1);

    const fixed = csv([
      header(),
      row(`Reload 1 ${marker}`, '1', 'A', 'B', '', '', '1', ''),
      row(`Reload 2 ${marker}`, '1', 'C', 'D', '', '', '1', ''),
      row(`Reload fixed ${marker}`, '1', 'E', 'F', '', '', '1', ''),
    ]);
    const before = await questionCount();
    const r3 = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(fixed, 'reload.csv'),
    );
    expect(r3.ok).toBe(true);
    expect(r3.importReport?.importedCount).toBe(1);
    expect(r3.importReport?.skippedDuplicates).toHaveLength(2);
    expect(r3.importReport?.errorCount).toBe(0);
    expect((await questionCount()) - before).toBe(1);
  });

  it('trung trong file chi giu mot ban; trung voi cau cua chinh giao vien bi bo qua kem id; khac giao vien khong coi la trung; cau da luu tru khong tinh', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `dup_${ctx.suffix}`;

    const existing = await prisma.question.create({
      data: {
        authorId: teacherId,
        text: `Da co ${marker}`,
        type: 'SINGLE',
        points: 1,
        options: {
          create: [
            { text: 'A1', isCorrect: true, sortOrder: 0 },
            { text: 'B1', isCorrect: false, sortOrder: 1 },
          ],
        },
      },
      select: { id: true },
    });

    await prisma.question.create({
      data: {
        authorId: otherTeacherId,
        text: `Giong giao vien khac ${marker}`,
        type: 'SINGLE',
        points: 1,
        options: {
          create: [
            { text: 'X', isCorrect: true, sortOrder: 0 },
            { text: 'Y', isCorrect: false, sortOrder: 1 },
          ],
        },
      },
    });

    await prisma.question.create({
      data: {
        authorId: teacherId,
        text: `Da luu tru ${marker}`,
        type: 'SINGLE',
        points: 1,
        archivedAt: new Date('2026-01-01T00:00:00.000Z'),
        options: {
          create: [
            { text: 'P', isCorrect: true, sortOrder: 0 },
            { text: 'Q', isCorrect: false, sortOrder: 1 },
          ],
        },
      },
    });

    const data = csv([
      header(),
      row(`Da co ${marker}`, '1', 'A1', 'B1', '', '', '1', ''),
      row(`Trong file ${marker}`, '1', 'C1', 'D1', '', '', '1', ''),
      row(`Trong file ${marker}`, '1', 'C1', 'D1', '', '', '1', ''),
      row(`Giong giao vien khac ${marker}`, '1', 'X', 'Y', '', '', '1', ''),
      row(`Da luu tru ${marker}`, '1', 'P', 'Q', '', '', '1', ''),
    ]);

    const beforeOther = await questionCount(otherTeacherId);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'dup.csv'),
    );

    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(3);
    expect(result.importReport?.skippedDuplicates).toEqual(
      expect.arrayContaining([
        { lineNumber: 2, existingQuestionId: existing.id },
        { lineNumber: 4, duplicateOfLine: 3 },
      ]),
    );
    expect(result.importReport?.skippedDuplicates).toHaveLength(2);
    expect(await questionCount(otherTeacherId)).toBe(beforeOther);
  });

  it('CSV injection bi tu choi o cap import (T-14)', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const data = csv([
      header(),
      row(`=CMD() ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''),
      row(`+SUM(1) ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''),
      row(`-1+1 ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''),
      row(`@evil ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''),
    ]);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'inject.csv'),
    );
    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(0);
    expect(result.importReport?.errorCount).toBe(4);
    expect(
      result.importReport?.errors.every((e) =>
        e.message.includes('không được bắt đầu bằng =, +, - hoặc @'),
      ),
    ).toBe(true);
    expect(await questionCount()).toBe(before);
  });

  it('CSV injection trong tag sau dau | bi tu choi (T-14)', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const data = csv([
      header(),
      row(`Tag inject ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', 'toan|=CMD()'),
    ]);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'tag-inject.csv'),
    );
    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(0);
    expect(result.importReport?.errorCount).toBe(1);
    expect(result.importReport?.errors[0]?.column).toBe('the');
    expect(result.importReport?.errors[0]?.message).toContain(
      'không được bắt đầu bằng =, +, - hoặc @',
    );
    expect(await questionCount()).toBe(before);
  });

  it('transaction bi tu choi vi cho khoa qua thoi gian tra ve thong bao tieng Viet', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const data = csv([header(), row(`Lock timeout ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', '')]);
    const txSpy = vi
      .spyOn(prisma, '$transaction')
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError(
          'Transaction API error: Unable to start a transaction in the given time.',
          { code: 'P2028', clientVersion: 'test' },
        ),
      );
    try {
      const result = await importQuestionsFromCsvAction(
        initialActionState,
        formDataFromFile(data, 'timeout.csv'),
      );
      expect(result.ok).toBe(false);
      expect(result.message).toBe('Đang có lần nhập khác chạy, hãy thử lại sau ít giây');
      expect(result.fieldErrors).toEqual({});
    } finally {
      txSpy.mockRestore();
    }
  });

  it('advisory lock that lam transaction het han 15 giay tra thong bao ban', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL missing');
    const marker = `real_lock_${ctx.suffix}`;
    const data = csv([header(), row(`Real lock ${marker}`, '1', 'A', 'B', '', '', '1', '')]);
    const before = await questionCount();
    const blocker = new pg.Client({ connectionString });
    const observer = new pg.Client({ connectionString });
    await blocker.connect();
    await observer.connect();
    let actionPromise: Promise<ActionState> | undefined;
    try {
      await blocker.query('BEGIN');
      await blocker.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `csv-import:${teacherId}`,
      ]);
      const started = Date.now();
      actionPromise = importQuestionsFromCsvAction(
        initialActionState,
        formDataFromFile(data, 'real-lock.csv'),
      );
      await waitForLockWait(observer, '%pg_advisory_xact_lock%hashtextextended%');
      const result = await actionPromise;
      const elapsed = Date.now() - started;

      expect(result.ok).toBe(false);
      expect(result.message).toBe('Đang có lần nhập khác chạy, hãy thử lại sau ít giây');
      expect(result.fieldErrors).toEqual({});
      expect(elapsed).toBeGreaterThanOrEqual(14_000);
      expect(await questionCount()).toBe(before);
      expect(await prisma.question.count({ where: { text: { contains: marker } } })).toBe(0);
    } finally {
      await blocker.query('ROLLBACK').catch(() => {});
      await blocker.end().catch(() => {});
      await observer.end().catch(() => {});
      await actionPromise?.catch(() => {});
    }
  }, 30_000);

  it('transaction bi deadlock hoac driver adapter bao loi khoa tra ve thong bao tieng Viet', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const data = csv([header(), row(`Deadlock ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', '')]);
    const errors = [
      new Prisma.PrismaClientKnownRequestError('deadlock detected', {
        code: 'P2010',
        clientVersion: 'test',
        meta: { driverAdapterError: { cause: { originalCode: '40P01' } } },
      }),
      new Prisma.PrismaClientKnownRequestError('canceling statement due to lock timeout', {
        code: 'P2010',
        clientVersion: 'test',
        meta: { driverAdapterError: { cause: { originalCode: '55P03' } } },
      }),
    ];
    const txSpy = vi.spyOn(prisma, '$transaction');
    try {
      for (const error of errors) {
        txSpy.mockRejectedValueOnce(error);
        const result = await importQuestionsFromCsvAction(
          initialActionState,
          formDataFromFile(data, 'deadlock.csv'),
        );
        expect(result.ok).toBe(false);
        expect(result.message).toBe('Đang có lần nhập khác chạy, hãy thử lại sau ít giây');
        expect(result.fieldErrors).toEqual({});
      }
    } finally {
      txSpy.mockRestore();
    }
  });

  it('action kiểm tra lại dòng nháp bằng questionSchema ngay trước khi ghi', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const before = await questionCount();
    const data = csv([
      header(),
      row(`Revalidate schema ${ctx.suffix}`, '1', 'A', 'B', '', '', '1', ''),
    ]);
    const mutated = questionSchema.safeExtend({
      text: z.string().trim().min(1, { error: 'Nội dung câu hỏi không được để trống.' }).max(5, {
        error: 'Nội dung câu hỏi tối đa 5 ký tự.',
      }),
    });
    const original = questionSchema.safeParse.bind(questionSchema);
    let calls = 0;
    const spy = vi.spyOn(questionSchema, 'safeParse').mockImplementation((input) => {
      calls += 1;
      return calls === 1 ? original(input) : mutated.safeParse(input);
    });
    try {
      const result = await importQuestionsFromCsvAction(
        initialActionState,
        formDataFromFile(data, 'revalidate.csv'),
      );
      expect(spy).toHaveBeenCalledTimes(2);
      expect(result.ok).toBe(true);
      expect(result.importReport?.importedCount).toBe(0);
      expect(result.importReport?.errorCount).toBe(1);
      expect(result.importReport?.errors[0]).toEqual({
        lineNumber: 2,
        column: 'noi_dung',
        message: 'Nội dung câu hỏi tối đa 5 ký tự.',
      });
      expect(await questionCount()).toBe(before);
    } finally {
      spy.mockRestore();
    }
  });

  it('nguyen tu: loi ghi o buoc sau thi khong con cau nao tu lan nhap do', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `atomic_${ctx.suffix}`;
    const data = csv([
      header(),
      row(`Atomic 1 ${marker}`, '1', 'A', 'B', '', '', '1', tagName('atomic')),
      row(`Atomic 2 ${marker}`, '1', 'C', 'D', '', '', '1', ''),
    ]);
    const beforeQuestions = await questionCount();
    const beforeTags = await prisma.tag.count();

    const originalTx = prisma.$transaction.bind(prisma);
    const txSpy = vi
      .spyOn(prisma, '$transaction')
      .mockImplementationOnce(async (fn: unknown, opts: unknown) => {
        return (originalTx as (arg: unknown, options?: unknown) => Promise<unknown>)(
          async (tx: { questionTag: { createMany: (...args: unknown[]) => Promise<unknown> } }) => {
            tx.questionTag.createMany = async () => {
              throw new Error('injected failure');
            };
            return (fn as (client: unknown) => Promise<unknown>)(tx);
          },
          opts,
        );
      });
    const directSpy = vi
      .spyOn(prisma.questionTag, 'createMany')
      .mockImplementationOnce((async () => {
        throw new Error('injected failure');
      }) as unknown as typeof prisma.questionTag.createMany);

    await expect(
      importQuestionsFromCsvAction(initialActionState, formDataFromFile(data, 'atomic.csv')),
    ).rejects.toThrow('injected failure');

    expect(txSpy.mock.calls.length + directSpy.mock.calls.length).toBeGreaterThan(0);
    expect(await questionCount()).toBe(beforeQuestions);
    // tag upsert happened inside tx but tx rolled back
    expect(await prisma.tag.count()).toBe(beforeTags);
    expect(await prisma.question.count({ where: { text: { contains: marker } } })).toBe(0);

    txSpy.mockRestore();
    directSpy.mockRestore();
  });

  it('hieu nang: 100 dong, 6 dap an, 5 tag nhap trong transaction', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `perf_${ctx.suffix}`;
    const lines = [
      'noi_dung,diem,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_5,dap_an_6,dap_an_dung,the',
    ];
    const perfTags = [1, 2, 3, 4, 5].map((n) => tagName(`p${n}`)).join('|');
    for (let i = 0; i < 100; i += 1) {
      lines.push(
        [
          `Perf ${i} ${marker}`,
          '1',
          `A${i}`,
          `B${i}`,
          `C${i}`,
          `D${i}`,
          `E${i}`,
          `F${i}`,
          '1|3|6',
          perfTags,
        ].join(','),
      );
    }
    const before = await questionCount();
    const started = Date.now();
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(csv(lines), 'perf.csv'),
    );
    const elapsed = Date.now() - started;

    expect(result.ok).toBe(true);
    expect(result.importReport?.importedCount).toBe(100);
    expect(result.importReport?.errorCount).toBe(0);
    expect((await questionCount()) - before).toBe(100);
    // Sanity bound only; real bound is transaction timeout (15s). This also proves it finished.
    expect(elapsed).toBeLessThan(15_000);
  });

  it('nhap dong thoi: khoa advisory lock + pg_stat_activity, chay 3 lan lien tiep', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL missing');

    for (let run = 0; run < 3; run += 1) {
      const marker = `race_${ctx.suffix}_${run}`;
      const qText1 = `Race 1 ${marker}`;
      const qText2 = `Race 2 ${marker}`;
      const data = csv([
        header(),
        row(qText1, '1', 'A', 'B', '', '', '1', ''),
        row(qText2, '1', 'C', 'D', '', '', '2', ''),
      ]);

      const blocker = new pg.Client({ connectionString });
      const observer = new pg.Client({ connectionString });
      await blocker.connect();
      await observer.connect();
      let actionPromise: Promise<ActionState> | undefined;
      try {
        await blocker.query('BEGIN');
        await blocker.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
          `csv-import:${teacherId}`,
        ]);

        actionPromise = importQuestionsFromCsvAction(
          initialActionState,
          formDataFromFile(data, `race-${run}.csv`),
        );

        await waitForLockWait(observer, '%pg_advisory_xact_lock%hashtextextended%');

        const now = new Date().toISOString();
        const q1 = randomUUID();
        const q2 = randomUUID();
        await blocker.query(
          `INSERT INTO "Question" (id, "authorId", text, type, points, "createdAt", "updatedAt")
           VALUES ($1,$2,$3,'SINGLE',1,$5,$5),($6,$2,$4,'SINGLE',1,$5,$5)`,
          [q1, teacherId, qText1, qText2, now, q2],
        );
        await blocker.query(
          `INSERT INTO "QuestionOption" (id, "questionId", text, "isCorrect", "sortOrder")
           VALUES ($1,$2,$3,true,0),($4,$2,$5,false,1),($6,$7,$8,true,0),($9,$7,$10,false,1)`,
          [randomUUID(), q1, 'A', randomUUID(), 'B', randomUUID(), q2, 'C', randomUUID(), 'D'],
        );

        await blocker.query('COMMIT');
        const result = await actionPromise;

        expect(result.ok).toBe(true);
        expect(result.importReport?.importedCount).toBe(0);
        expect(result.importReport?.skippedDuplicates).toHaveLength(2);
        expect(
          result.importReport?.skippedDuplicates.every(
            (d) => typeof d.existingQuestionId === 'string',
          ),
        ).toBe(true);

        const stored = await prisma.question.findMany({
          where: { authorId: teacherId, text: { in: [qText1, qText2] } },
          select: { id: true },
        });
        expect(stored).toHaveLength(2);
      } finally {
        await blocker.query('ROLLBACK').catch(() => {});
        await blocker.end().catch(() => {});
        await observer.end().catch(() => {});
        await actionPromise?.catch(() => {});
      }
    }
  });

  it('cham diem: dap an dung van dung khi thu tu bi xao tron (2 hat giong)', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `score_${ctx.suffix}`;
    const data = csv([
      header(),
      row(`Score Q ${marker}`, '2', 'Dung', 'Sai 1', 'Sai 2', 'Sai 3', '1', ''),
    ]);
    const imported = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'score.csv'),
    );
    expect(imported.ok).toBe(true);
    expect(imported.importReport?.importedCount).toBe(1);

    const question = await prisma.question.findFirstOrThrow({
      where: { authorId: teacherId, text: `Score Q ${marker}` },
      include: { options: true },
    });
    const correctTexts = new Set(question.options.filter((o) => o.isCorrect).map((o) => o.text));
    expect([...correctTexts]).toEqual(['Dung']);

    const exam = await prisma.exam.create({
      data: {
        id: `exam_${ctx.suffix}_score`,
        authorId: teacherId,
        title: `Exam score ${ctx.suffix}`,
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2027-01-01T00:00:00.000Z'),
        questions: {
          create: [{ questionId: question.id, sortOrder: 0 }],
        },
      },
      select: { id: true },
    });

    const scores: number[] = [];
    for (let attemptNo = 0; attemptNo < 2; attemptNo += 1) {
      const started = await startAttempt({
        examId: exam.id,
        studentId,
        clock: () => new Date('2026-06-01T00:00:00.000Z'),
      });
      expect(started.attemptNumber).toBe(attemptNo + 1);

      const snapshot = await prisma.attemptQuestion.findFirstOrThrow({
        where: { attemptId: started.id },
        include: { options: { orderBy: { sortOrder: 'asc' } } },
      });

      const selected = snapshot.options.filter((o) => correctTexts.has(o.text)).map((o) => o.id);
      expect(selected).toHaveLength(1);

      await saveAnswer({
        attemptId: started.id,
        studentId,
        questionId: snapshot.id,
        optionIds: selected,
        clientSeq: 1,
        clientId: 'test-client',
        clock: () => new Date('2026-06-01T00:01:00.000Z'),
      });

      await submitAttempt({
        attemptId: started.id,
        studentId,
        clock: () => new Date('2026-06-01T00:02:00.000Z'),
      });

      const submitted = await prisma.attempt.findUniqueOrThrow({
        where: { id: started.id },
        select: { score: true, maxScore: true, status: true },
      });
      expect(submitted.status).toBe('SUBMITTED');
      expect(submitted.score).toBe(2);
      expect(submitted.maxScore).toBe(2);
      scores.push(submitted.score ?? 0);
    }

    expect(scores).toEqual([2, 2]);
  });

  it('cham diem MULTI nhap tu CSV: chon dung theo noi dung sau khi xao du diem, thieu 1 dap an dung thi 0 diem', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `score_multi_${ctx.suffix}`;
    const data = csv([
      header(),
      row(`Score Multi ${marker}`, '3', 'Dung 1', 'Sai 1', 'Dung 2', 'Sai 2', '1|3', ''),
    ]);
    const imported = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'score-multi.csv'),
    );
    expect(imported.ok).toBe(true);
    expect(imported.importReport?.importedCount).toBe(1);

    const question = await prisma.question.findFirstOrThrow({
      where: { authorId: teacherId, text: `Score Multi ${marker}` },
      include: { options: { orderBy: { sortOrder: 'asc' } } },
    });
    const correctTexts = new Set(question.options.filter((o) => o.isCorrect).map((o) => o.text));
    expect([...correctTexts].sort()).toEqual(['Dung 1', 'Dung 2']);

    const exam = await prisma.exam.create({
      data: {
        id: `exam_${ctx.suffix}_score_multi`,
        authorId: teacherId,
        title: `Exam score multi ${ctx.suffix}`,
        durationMinutes: 30,
        maxAttempts: 2,
        opensAt: new Date('2026-01-01T00:00:00.000Z'),
        closesAt: new Date('2027-01-01T00:00:00.000Z'),
        questions: {
          create: [{ questionId: question.id, sortOrder: 0 }],
        },
      },
      select: { id: true },
    });

    const cases: { selectedTexts: string[]; expectedScore: number }[] = [
      { selectedTexts: ['Dung 1', 'Dung 2'], expectedScore: 3 },
      { selectedTexts: ['Dung 1'], expectedScore: 0 },
    ];

    for (let index = 0; index < cases.length; index += 1) {
      const testCase = cases[index];
      const started = await startAttempt({
        examId: exam.id,
        studentId,
        clock: () => new Date('2026-06-01T00:00:00.000Z'),
      });
      expect(started.attemptNumber).toBe(index + 1);

      const snapshot = await prisma.attemptQuestion.findFirstOrThrow({
        where: { attemptId: started.id },
        include: { options: { orderBy: { sortOrder: 'asc' } } },
      });

      const selected = snapshot.options
        .filter((o) => testCase.selectedTexts.includes(o.text))
        .map((o) => o.id);
      expect(selected).toHaveLength(testCase.selectedTexts.length);

      await saveAnswer({
        attemptId: started.id,
        studentId,
        questionId: snapshot.id,
        optionIds: selected,
        clientSeq: 1,
        clientId: `test-client-${index}`,
        clock: () => new Date('2026-06-01T00:01:00.000Z'),
      });

      await submitAttempt({
        attemptId: started.id,
        studentId,
        clock: () => new Date('2026-06-01T00:02:00.000Z'),
      });

      const submitted = await prisma.attempt.findUniqueOrThrow({
        where: { id: started.id },
        select: { score: true, maxScore: true, status: true },
      });
      expect(submitted.status).toBe('SUBMITTED');
      expect(submitted.maxScore).toBe(3);
      expect(submitted.score).toBe(testCase.expectedScore);
    }
  });

  it('bao cao ActionState co snapshot on dinh va khong chua isCorrect', async () => {
    ctx.current = { id: teacherId, role: 'TEACHER' };
    const marker = `snapshot_${ctx.suffix}`;
    const data = csv([
      header(),
      row(`Snap ok ${marker}`, '1', 'A', 'B', '', '', '1', ''),
      row(`Snap bad ${marker}`, '0', 'A', 'B', '', '', '1', ''),
      row(`Snap ok ${marker}`, '1', 'A', 'B', '', '', '1', ''),
    ]);
    const result = await importQuestionsFromCsvAction(
      initialActionState,
      formDataFromFile(data, 'snap.csv'),
    );
    expect(result.ok).toBe(true);
    const report = result.importReport;
    expect(report).toBeDefined();
    expect({
      ok: result.ok,
      fieldErrors: result.fieldErrors,
      report: {
        importedCount: report?.importedCount,
        duplicateCount: report?.skippedDuplicates.length,
        duplicateHasExistingId: report?.skippedDuplicates[0]?.existingQuestionId !== undefined,
        errorCount: report?.errorCount,
        firstError: report?.errors[0],
        ignoredColumns: report?.ignoredColumns,
        dryRun: report?.dryRun,
      },
    }).toMatchInlineSnapshot(`
      {
        "fieldErrors": {},
        "ok": true,
        "report": {
          "dryRun": false,
          "duplicateCount": 1,
          "duplicateHasExistingId": false,
          "errorCount": 1,
          "firstError": {
            "column": "diem",
            "lineNumber": 3,
            "message": "Điểm phải là số nguyên từ 1 đến 100.",
          },
          "ignoredColumns": [],
          "importedCount": 1,
        },
      }
    `);
    expect(JSON.stringify(result)).not.toContain('isCorrect');
  });
});
