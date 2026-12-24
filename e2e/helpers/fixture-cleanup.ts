import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

export const FIXTURE_CLEANUP_DIR = path.resolve(process.cwd(), 'test-results');
export const FIXTURE_CLEANUP_PREFIX = 'e2e-cleanup-';

export type FixtureCleanupRecord =
  | { kind: 'attempt'; examId: string; questionIds: string[]; userIds: string[] }
  | { kind: 'class'; teacherId: string; userIds: string[] }
  | { kind: 'question'; questionId: string; tagId: string };

/**
 * Ghi việc dọn fixture vào file riêng của worker để global teardown xoá sau khi
 * toàn bộ test kết thúc. Không xoá ngay trong từng test vì các test chạy song
 * song cùng đọc danh sách đề/lớp/câu hỏi dùng chung; xoá giữa chừng làm truy
 * vấn quan hệ trả về null (ví dụ exam.author hoặc exam.questions[].question).
 */
export function deferFixtureCleanup(record: FixtureCleanupRecord): void {
  mkdirSync(FIXTURE_CLEANUP_DIR, { recursive: true });
  const worker = process.env.TEST_WORKER_INDEX ?? String(process.pid);
  const file = path.join(FIXTURE_CLEANUP_DIR, `${FIXTURE_CLEANUP_PREFIX}${worker}.jsonl`);
  appendFileSync(file, `${JSON.stringify(record)}\n`, 'utf8');
}
