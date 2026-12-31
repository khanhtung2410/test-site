import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from 'pg';
import { loginAsTeacher, loginAsUsername } from './helpers/auth';
import { installCapture } from './helpers/k1-capture';
import { deferFixtureCleanup } from './helpers/fixture-cleanup';

const TEMPLATE_QUESTION_1 = 'Thủ đô của Việt Nam là gì?';
const TEMPLATE_QUESTION_2 = 'Chọn các số nguyên tố.';

let clientPromise: Promise<Client> | undefined;

function getClient(): Promise<Client> {
  if (!clientPromise) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL chưa được đặt cho E2E');
    const client = new Client({ connectionString });
    clientPromise = client.connect().then(() => client);
  }
  return clientPromise;
}

async function deleteTemplateQuestions(): Promise<void> {
  const client = await getClient();
  await client.query(
    `DELETE FROM "ExamQuestion"
     WHERE "questionId" IN (
       SELECT id FROM "Question"
       WHERE text = ANY($1::text[])
         AND "authorId" = (SELECT id FROM "User" WHERE username = 'teacher')
     )`,
    [[TEMPLATE_QUESTION_1, TEMPLATE_QUESTION_2]],
  );
  await client.query(
    `DELETE FROM "Question"
     WHERE text = ANY($1::text[])
       AND "authorId" = (SELECT id FROM "User" WHERE username = 'teacher')`,
    [[TEMPLATE_QUESTION_1, TEMPLATE_QUESTION_2]],
  );
}

type ImportedExamFixture = {
  studentUsername: string;
  attemptId: string;
  cleanup: () => Promise<void>;
};

async function createExamForImportedQuestions(): Promise<ImportedExamFixture> {
  const client = await getClient();
  const now = new Date();
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const id = `e2e_csv_${stamp}`;
  const teacherId = (
    await client.query<{ id: string }>('SELECT id FROM "User" WHERE username = $1', ['teacher'])
  ).rows[0]?.id;
  if (!teacherId) throw new Error('Không tìm thấy teacher');

  const qRows = await client.query<{ id: string; text: string }>(
    `SELECT id, text FROM "Question"
     WHERE "authorId" = $1 AND "archivedAt" IS NULL AND text = ANY($2::text[])
     ORDER BY text`,
    [teacherId, [TEMPLATE_QUESTION_1, TEMPLATE_QUESTION_2]],
  );
  if (qRows.rows.length !== 2) {
    throw new Error(`Cần đúng 2 câu hỏi mẫu, tìm thấy ${qRows.rows.length}`);
  }

  const studentId = `${id}_student`;
  const examId = `${id}_exam`;
  const attemptId = `${id}_attempt`;
  const { hashSync } = await import('bcryptjs');
  const hash = hashSync('Demo@12345', 4);
  const ts = now.toISOString();
  const studentUsername = `csv_${stamp}`;
  const questionIds = qRows.rows.map((r) => r.id);

  try {
    await client.query(
      'INSERT INTO "User" (id, username, name, "passwordHash", role, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [studentId, studentUsername, 'Học viên CSV E2E', hash, 'STUDENT', ts, ts],
    );
    await client.query(
      `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "allowReview", "hiddenFromStudents", "createdAt", "updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        examId,
        teacherId,
        `Đề CSV ${stamp}`,
        30,
        2,
        new Date(now.getTime() - 3600_000).toISOString(),
        new Date(now.getTime() + 7200_000).toISOString(),
        false,
        false,
        ts,
        ts,
      ],
    );

    for (const [index, questionId] of questionIds.entries()) {
      await client.query(
        'INSERT INTO "ExamQuestion" ("examId", "questionId", "sortOrder") VALUES ($1,$2,$3)',
        [examId, questionId, index],
      );
    }

    const optionsByQuestion = new Map<
      string,
      { id: string; text: string; isCorrect: boolean; sortOrder: number }[]
    >();
    for (const questionId of questionIds) {
      const opt = await client.query<{
        id: string;
        text: string;
        isCorrect: boolean;
        sortOrder: number;
      }>(
        'SELECT id, text, "isCorrect", "sortOrder" FROM "QuestionOption" WHERE "questionId" = $1 ORDER BY "sortOrder"',
        [questionId],
      );
      optionsByQuestion.set(questionId, opt.rows);
    }

    await client.query(
      `INSERT INTO "Attempt" (id, "examId", "studentId", "attemptNumber", status, seed, "startedAt", "expiresAt", "submittedAt", score, "maxScore", "allowReview", "durationSeconds", "extraSeconds", "windowClosesAt", "createdAt", "updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        attemptId,
        examId,
        studentId,
        1,
        'IN_PROGRESS',
        `seed-${id}`,
        new Date(now.getTime() - 60_000).toISOString(),
        new Date(now.getTime() + 1800_000).toISOString(),
        null,
        null,
        3,
        false,
        1800,
        0,
        new Date(now.getTime() + 7200_000).toISOString(),
        ts,
        ts,
      ],
    );

    for (const [index, row] of qRows.rows.entries()) {
      const aqId = `${id}_aq_${index}`;
      const opts = optionsByQuestion.get(row.id) ?? [];
      const points = row.text === TEMPLATE_QUESTION_1 ? 2 : 1;
      await client.query(
        `INSERT INTO "AttemptQuestion" (id, "attemptId", "sourceQuestionId", text, type, points, "sortOrder", "awardedPoints", "isCorrect")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          aqId,
          attemptId,
          row.id,
          row.text,
          opts.filter((o) => o.isCorrect).length > 1 ? 'MULTI' : 'SINGLE',
          points,
          index,
          null,
          null,
        ],
      );
      for (const [optIndex, opt] of opts.entries()) {
        await client.query(
          `INSERT INTO "AttemptOption" (id, "attemptQuestionId", "sourceOptionId", text, "isCorrect", "sortOrder")
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [`${id}_ao_${index}_${optIndex}`, aqId, opt.id, opt.text, opt.isCorrect, opt.sortOrder],
        );
      }
    }
  } catch (error) {
    await client.query('DELETE FROM "User" WHERE id = $1', [studentId]).catch(() => undefined);
    await client.query('DELETE FROM "Exam" WHERE id = $1', [examId]).catch(() => undefined);
    throw error;
  }

  return {
    studentUsername,
    attemptId,
    cleanup: async () => {
      deferFixtureCleanup({ kind: 'attempt', examId, questionIds, userIds: [studentId] });
    },
  };
}

async function setCsvFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer } | string,
) {
  const input = page.getByLabel('File CSV', { exact: true });
  const expectedName = typeof file === 'string' ? path.basename(file) : file.name;
  const escaped = expectedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(async () => {
    await input.setInputFiles(file);
    await expect(input).toHaveValue(new RegExp(escaped));
  }).toPass({ timeout: 5_000 });
}

test.afterAll(async () => {
  if (!clientPromise) return;
  const client = await clientPromise;
  await client.end();
  clientPromise = undefined;
});

test.describe.serial('FR-24 import CSV', () => {
  test('giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    // Hai project chromium va pixel7 chay cung spec nay song song tren cung
    // tai khoan teacher; khoa advisory tuan tu hoa de mot project xoa/nhap
    // khong lam project kia thay 2 cau mau la trung.
    const client = await getClient();
    await client.query(`SELECT pg_advisory_lock(hashtextextended('e2e_csv_import_template', 0))`);
    let importedExam: ImportedExamFixture | null = null;

    try {
      await deleteTemplateQuestions();
      await loginAsTeacher(page);
      await page.goto('/teacher/questions');
      await expect(page.getByRole('heading', { name: 'Ngân hàng câu hỏi' })).toBeVisible();

      // Axe trên trang danh sách có nút nhập
      const listAxe = await new AxeBuilder({ page }).analyze();
      expect(listAxe.violations).toEqual([]);

      await page.getByRole('link', { name: 'Nhập từ CSV' }).click();
      await expect(page).toHaveURL(/\/teacher\/questions\/import$/);
      await expect(page.getByRole('heading', { name: 'Nhập câu hỏi từ CSV' })).toBeVisible();

      // Tải file mẫu về (kiểm tra BOM và dòng tiêu đề)
      const templateResponse = await page.request.get('/templates/mau-nhap-cau-hoi.csv');
      expect(templateResponse.status()).toBe(200);
      expect(templateResponse.ok()).toBe(true);
      const templateBody = await templateResponse.body();
      expect(Array.from(templateBody.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const templateText = templateBody.subarray(3).toString('utf8');
      expect(templateText.split(/\r?\n/)[0]).toBe(
        'noi_dung,diem,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung,the',
      );

      // Axe + bàn phím + 360px trên trang import
      const importAxe = await new AxeBuilder({ page }).analyze();
      expect(importAxe.violations).toEqual([]);

      await page.setViewportSize({ width: 360, height: 740 });
      await expect(page.getByLabel('File CSV', { exact: true })).toBeVisible();
      await expect(page.getByLabel('Chỉ kiểm tra, chưa lưu')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Nhập CSV' })).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 900 });

      // Bàn phím: tab tới checkbox và bật bằng Space
      await page.getByLabel('Chỉ kiểm tra, chưa lưu').focus();
      await page.keyboard.press('Space');
      await expect(page.getByLabel('Chỉ kiểm tra, chưa lưu')).toBeChecked();
      await page.keyboard.press('Space');
      await expect(page.getByLabel('Chỉ kiểm tra, chưa lưu')).not.toBeChecked();

      // Tải chính file mẫu lên
      await setCsvFile(page, {
        name: 'mau-nhap-cau-hoi.csv',
        mimeType: 'text/csv',
        buffer: templateBody,
      });
      await page.getByRole('button', { name: 'Nhập CSV' }).click();
      await expect(page.getByRole('status')).toContainText('Đã nhập 2 dòng.');

      // Hai câu xuất hiện trong danh sách
      await page.goto('/teacher/questions');
      await expect(
        page
          .getByRole('link', { name: TEMPLATE_QUESTION_1, exact: true })
          .filter({ visible: true }),
      ).toBeVisible();
      await expect(
        page
          .getByRole('link', { name: TEMPLATE_QUESTION_2, exact: true })
          .filter({ visible: true }),
      ).toBeVisible();

      // Tải lại cùng file thì mọi dòng bị bỏ qua vì trùng
      await page.goto('/teacher/questions/import');
      await setCsvFile(page, {
        name: 'mau-nhap-cau-hoi.csv',
        mimeType: 'text/csv',
        buffer: templateBody,
      });
      await page.getByRole('button', { name: 'Nhập CSV' }).click();
      await expect(page.getByRole('status')).toContainText('Đã nhập 0 dòng.');
      await expect(page.getByRole('status')).toContainText('Bỏ qua 2 dòng trùng.');

      // File có một dòng lỗi thì các dòng tốt vẫn được lưu và lỗi báo đúng số dòng
      const mixedCsv = [
        'noi_dung,diem,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung,the',
        'Câu hợp lệ E2E CSV,,Đáp án A,Đáp án B,,,1,e2e-csv',
        'Câu lỗi E2E CSV,,Đáp án A,Đáp án B,,,9,e2e-csv',
      ].join('\n');
      await setCsvFile(page, {
        name: 'mixed.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(mixedCsv, 'utf8'),
      });
      await page.getByRole('button', { name: 'Nhập CSV' }).click();
      await expect(page.getByRole('status')).toContainText('Đã nhập 1 dòng.');
      await expect(page.getByText('Dòng 3')).toBeVisible();
      await expect(page.getByText(/dap_an_dung/)).toBeVisible();

      // File dùng dấu chấm phẩy được nhận
      const semicolonCsv = [
        'noi_dung;diem;dap_an_1;dap_an_2;dap_an_3;dap_an_4;dap_an_dung;the',
        'Câu chấm phẩy E2E;;Lựa chọn 1;Lựa chọn 2;;;1;e2e-semicolon',
      ].join('\n');
      await setCsvFile(page, {
        name: 'semicolon.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(semicolonCsv, 'utf8'),
      });
      await page.getByRole('button', { name: 'Nhập CSV' }).click();
      await expect(page.getByRole('status')).toContainText(
        'Đã nhập 1 dòng. Bỏ qua 0 dòng trùng. 0 dòng lỗi.',
      );

      // File bảng mã Windows-1258 hiện hướng dẫn lưu bằng CSV UTF-8
      const windows1258 = Buffer.from([
        // header in ASCII
        ...Buffer.from('noi_dung,diem,dap_an_1,dap_an_2,dap_an_dung\n', 'ascii'),
        // Byte Windows-1258/không phải UTF-8 (0xE0, 0xF4 là ký tự tiếng Việt trong Windows-1258)
        0x48,
        0xe0,
        0x20,
        0x4e,
        0xf4,
        0x69,
        0xff,
        ...Buffer.from(',1,A,B,1\n', 'ascii'),
      ]);
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'csv-import-'));
      const badEncodingPath = path.join(tmpDir, 'windows1258.csv');
      fs.writeFileSync(badEncodingPath, windows1258);
      await expect(async () => {
        await setCsvFile(page, badEncodingPath);
        await page.getByRole('button', { name: 'Nhập CSV' }).click();
        const fileAlert = page.getByRole('alert').filter({ hasText: 'UTF-8' });
        await expect(fileAlert).toBeVisible({ timeout: 5_000 });
      }).toPass({ timeout: 20_000 });
      await expect(page.getByRole('alert').filter({ hasText: 'UTF-8' })).toContainText('CSV UTF-8');
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Windows có thể giữ handle file tạm sau khi upload; dọn sau là đủ.
      }

      // Câu đã nhập hiện đúng văn bản và đáp án trong trang làm bài của học viên và không lộ đáp án đúng
      importedExam = await createExamForImportedQuestions();
      // Cài capture trước khi đăng nhập để chặn các prefetch RSC của trang đăng nhập
      // và trang /exams; nếu cài sau, điều hướng kế tiếp có thể hủy body đang bay.
      const capture = installCapture(page);
      await page.context().clearCookies();
      await loginAsUsername(page, importedExam.studentUsername);
      await capture.settle();
      const beforeOpen = capture.count();
      await page.goto(`/attempts/${importedExam.attemptId}`);
      // Câu hỏi được sắp theo thứ tự text; câu "Chọn các số nguyên tố." đứng trước.
      await expect(page.getByText(TEMPLATE_QUESTION_2)).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('checkbox', { name: '2' })).toBeVisible();
      await page.getByRole('button', { name: /Câu 2/ }).click();
      await expect(page.getByText(TEMPLATE_QUESTION_1)).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText('Hà Nội')).toBeVisible();
      await expect(page.getByText('Huế')).toBeVisible();
      await expect(page.getByText('Đà Nẵng')).toBeVisible();
      await capture.expectCaptured(
        'attempt-open',
        new RegExp(`/attempts/${importedExam.attemptId}`),
        beforeOpen,
      );

      await capture.scan(
        page,
        'csv-import-attempt',
        ['isCorrect', 'correctOptionId', 'correctAnswer', '"correct":', '"isCorrect":'],
        { since: beforeOpen },
      );
    } finally {
      await importedExam?.cleanup().catch(() => undefined);
      // Clean up extra questions created by this test (mixed/semicolon) to avoid polluting teacher bank
      await client
        .query(
          `DELETE FROM "Question"
         WHERE "authorId" = (SELECT id FROM "User" WHERE username = 'teacher')
           AND text IN ($1, $2, $3)`,
          ['Câu hợp lệ E2E CSV', 'Câu lỗi E2E CSV', 'Câu chấm phẩy E2E'],
        )
        .catch(() => undefined);
      await deleteTemplateQuestions().catch(() => undefined);
      await client
        .query(`SELECT pg_advisory_unlock(hashtextextended('e2e_csv_import_template', 0))`)
        .catch(() => undefined);
    }
  });
});
