import { expect, test, type Page } from '@playwright/test';
import { Client } from 'pg';
import { loginAsTeacher } from './helpers/auth';
import { deferFixtureCleanup } from './helpers/fixture-cleanup';

const SEEDED_QUESTION_ID = 'seed_question_single';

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

type QuestionFixture = {
  id: string;
  originalText: string;
  editedText: string;
  tagName: string;
  optionTexts: string[];
  cleanup: () => Promise<void>;
};

function questionLink(page: Page, text: string) {
  return page.getByRole('link', { name: text, exact: true }).filter({ visible: true });
}

async function readSeedQuestionTexts(): Promise<{ activeText: string; archivedTexts: string[] }> {
  const client = await getClient();
  const active = await client.query<{ text: string }>('SELECT text FROM "Question" WHERE id = $1', [
    SEEDED_QUESTION_ID,
  ]);
  const archived = await client.query<{ text: string }>(
    'SELECT text FROM "Question" WHERE "archivedAt" IS NOT NULL',
  );
  const activeText = active.rows[0]?.text;
  if (!activeText) throw new Error('Không tìm thấy câu hỏi seed đang hoạt động');
  return { activeText, archivedTexts: archived.rows.map((row) => row.text) };
}

async function createQuestionFixture(suffix: string): Promise<QuestionFixture> {
  const client = await getClient();
  const id = `e2e_question_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const tagId = `e2e_tag_${id}`;
  const runLabel = id.slice(-6);
  const originalText = `Câu hỏi E2E ${suffix} ${runLabel} ban đầu`;
  const editedText = `Câu hỏi E2E ${suffix} ${runLabel} đã sửa`;
  const tagName = `e2e-${Date.now().toString(36).slice(-6)}-${Math.random().toString(36).slice(2, 6)}`;
  const optionTexts = [`Đáp án E2E ${suffix} A`, `Đáp án E2E ${suffix} B`];
  const timestamp = new Date().toISOString();

  const author = await client.query<{ id: string }>('SELECT id FROM "User" WHERE username = $1', [
    'teacher',
  ]);
  const authorId = author.rows[0]?.id;
  if (!authorId) throw new Error('Không tìm thấy tài khoản teacher trong seed');

  try {
    await client.query(
      'INSERT INTO "Question" (id, "authorId", text, type, points, "createdAt", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, authorId, originalText, 'SINGLE', 4, timestamp, timestamp],
    );
    for (const [index, text] of optionTexts.entries()) {
      await client.query(
        'INSERT INTO "QuestionOption" (id, "questionId", text, "isCorrect", "sortOrder") VALUES ($1,$2,$3,$4,$5)',
        [`${id}_o${index}`, id, text, index === 0, index],
      );
    }
    await client.query('INSERT INTO "Tag" (id, name) VALUES ($1,$2)', [tagId, tagName]);
    await client.query('INSERT INTO "QuestionTag" ("questionId", "tagId") VALUES ($1,$2)', [
      id,
      tagId,
    ]);
  } catch (error) {
    await client.query('DELETE FROM "Question" WHERE id = $1', [id]);
    await client.query('DELETE FROM "Tag" WHERE id = $1', [tagId]);
    throw error;
  }

  return {
    id,
    originalText,
    editedText,
    tagName,
    optionTexts,
    cleanup: async () => {
      deferFixtureCleanup({ kind: 'question', questionId: id, tagId });
    },
  };
}

test.afterAll(async () => {
  if (!clientPromise) return;
  const client = await clientPromise;
  await client.end();
  clientPromise = undefined;
});

test('teacher thấy danh sách câu hỏi thật từ seed', async ({ page }) => {
  const { activeText, archivedTexts } = await readSeedQuestionTexts();
  await loginAsTeacher(page);
  await expect(page).toHaveURL(/\/teacher\/questions$/);
  await expect(page.getByRole('heading', { name: 'Ngân hàng câu hỏi' })).toBeVisible();
  await expect(questionLink(page, activeText)).toBeVisible();
  for (const archivedText of archivedTexts) {
    await expect(page.getByText(archivedText)).toHaveCount(0);
  }
});

test('teacher mở câu hỏi, sửa và lưu thật vào máy chủ', async ({ page }, testInfo) => {
  const fixture = await createQuestionFixture(testInfo.project.name.replace(/\W+/g, ''));
  try {
    await loginAsTeacher(page);
    await questionLink(page, fixture.originalText).click();
    await expect(page).toHaveURL(new RegExp(`/teacher/questions/${fixture.id}$`));
    await expect(page.getByRole('heading', { name: 'Sửa câu hỏi' })).toBeVisible();

    await expect(page.getByLabel('Nội dung câu hỏi')).toHaveValue(fixture.originalText);
    await expect(page.getByLabel('Loại câu hỏi')).toHaveValue('SINGLE');
    await expect(page.getByLabel('Điểm')).toHaveValue('4');
    await expect(page.getByLabel('Tag, cách nhau bằng dấu phẩy')).toHaveValue(fixture.tagName);
    await expect(page.getByLabel('Nội dung đáp án 1')).toHaveValue(fixture.optionTexts[0]);
    await expect(page.getByLabel('Nội dung đáp án 2')).toHaveValue(fixture.optionTexts[1]);
    await expect(page.getByLabel('Đáp án 1 đúng')).toBeChecked();
    await expect(page.getByLabel('Đáp án 2 đúng')).not.toBeChecked();

    await page.getByLabel('Nội dung câu hỏi').fill(fixture.editedText);
    await page.getByLabel('Điểm').fill('7');
    await page.getByRole('button', { name: 'Lưu câu hỏi' }).click();
    await expect(page.getByRole('status')).toContainText('Đã lưu câu hỏi.');

    await page.reload();
    await expect(page.getByLabel('Nội dung câu hỏi')).toHaveValue(fixture.editedText);
    await expect(page.getByLabel('Điểm')).toHaveValue('7');

    await page.goto('/teacher/questions');
    await expect(questionLink(page, fixture.editedText)).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
