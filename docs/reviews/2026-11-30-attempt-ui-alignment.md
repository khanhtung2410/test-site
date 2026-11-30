# Code review — đối chiếu giao diện làm bài (2026-11-30)

- **Skill:** requesting-code-review (final whole-plan review trong luồng subagent-driven)
- **Phạm vi:** `bc76929..dc4b513`: bỏ dấu kiểm và hover trong lưới câu, màn hình `LockedResultScreen`, AI_LOG và kiểm chứng.
- **Base:** `bc769291e3c19faf7cb58ea2809ae443beb9662c` | **Head:** `dc4b5135a32540d1d535da1ab659b05d6cad789c`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-11-30 11:55:42 +07:00`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `AI_LOG.md:23` | Entry nói design doc vẫn ghi `chờ duyệt`, trong khi Head đã là `đã duyệt`. | **Accepted** — sửa trong `65ccf4d`, ghi rõ sửa bởi controller ngoài phạm vi task. |
| I2 | Important · `AI_LOG.md:35` | Limitation nói prompt được dựng lại, mâu thuẫn với heading `Prompt nguyên văn`. | **Accepted** — thay bằng ghi chú prompt đã được khôi phục trong `dc4b513`. |
| I3 | Important · PR body temp `pr-attempt-ui-body.md` | Transcript gắn HEAD `702156d`, cũ hơn HEAD docs-only `dc4b513`. | **Accepted** — chạy lại bộ check từ sạch ở Head cuối và thay transcript. |
| M1 | Minor · `e2e/shared-layout.spec.ts:162-163` | Đề xuất regex không phân biệt hoa/thường. | **Rejected** — văn bản bắt buộc của D6 chứa "Đáp án đúng chỉ mở sau…"; regex `/Đúng|Sai/i` sẽ khớp chính copy đó và làm E2E fail. Giữ assertion phân biệt hoa/thường. |
| M2 | Minor · `LockedResultScreen.tsx` | Hàm `formatSubmittedAt` trùng với `ResultSummary.tsx`. | **Accepted** — lên lịch follow-up trên nhánh `refactor/shared-date-helper`; không mở rộng PR này. |
| M3 | Minor · plan line 95 | Đường dẫn body PR trong plan cũ. | **Accepted** — đổi thành `pr-attempt-ui-body.md`. |

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc design doc, plan, ledger và một review package duy nhất chứa commit list, stat và full diff. Không đẩy, không merge, không sửa working tree.

## Không đánh giá

- Pixel parity D6/S7 và axe/full browser comparison: ngoài phạm vi, design §7 loại trừ.
- K1-K8, scoring, timer, snapshot, phân quyền: không đổi trong phạm vi này.
- Figma MCP hết quota: thuộc plan đổi design system khác.

## Output kiểm chứng

Bộ check từ trạng thái sạch ở Head cuối `65ccf4d` (Node `spawnSync`, UTF-8, `NO_COLOR=1`):

```text
$ rm -rf .next
EXIT=0
$ npm ci

added 403 packages, and audited 410 packages in 1m

154 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0

$ npm run lint

> test-site@0.1.0 lint
> eslint

EXIT=0

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0

$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0

$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  3 passed (3)
      Tests  13 passed (13)
   Start at  12:30:51
   Duration  654ms (transform 53%, import 33%, worker 7%, tests 6%)

EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 46ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 7.1s
  Running TypeScript ...
  Finished TypeScript in 5.2s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 1195ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ - /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ ○ /exams
├ ○ /login
├ - /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ - /teacher/questions
└   /teacher/questions/[questionId]
  └ ◐ /teacher/questions/[questionId]


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
-  (Dynamic)            server-rendered on demand

EXIT=0

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 12 tests using 4 workers

  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.5s)
  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (1.6s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (2.3s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (2.3s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (1.3s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (1.3s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (1.1s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (1.1s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (1.7s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (1.1s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:50:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (1.1s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:68:1 › /attempts/a-1/result?state=locked shows the locked answer screen (912ms)

  12 passed (8.1s)
[WebServer] (node:16456) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:11008) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17064) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4780) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
$ rg -n "#[0-9a-fA-F]{3,8}" -g "*.tsx" .
EXIT=1 (không có kết quả)
```

Link entry AI_LOG: `AI_LOG.md` mục `2026-11-30 11:55:42 +07:00 - Đối chiếu giao diện làm bài và kiểm chứng cuối PR #20`.
