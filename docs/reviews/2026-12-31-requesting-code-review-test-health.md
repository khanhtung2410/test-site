# Code review — Test hygiene: duplicate tests, tautological assertions, project classification, deprecation (2026-12-31)

- **Skill:** requesting-code-review (general review agent scan) + receiving-code-review (mỗi phát hiện được đọc lại source thật trước khi sửa)
- **Phạm vi:** toàn bộ test suite (`src/**/*.test.ts(x)`, `scripts/**/*.test.ts`, `e2e/**/*.spec.ts` + 2 `e2e/**/*.test.ts`), `vitest.config.ts`, `playwright.config.ts`, output CI run `52921252164`, và deprecation của dependency. Không đổi mã nguồn sản phẩm.
- **Base:** `1f87b1ae5b0a3631c502a50da5a4386a4c9a99ff` (main, merge PR #150) | **Head:** `19c7973f30ddfb40879b3a6082708b0acf68bbbe`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - Bug hunt test: bỏ test E2E trùng, sửa test tautology, phân loại integration và rà deprecation`; và mentor review B1-B6 (mục B4 trùng với đợt này).

## Phương pháp

- Chạy script Node quét tất cả file test/spec, đối chiếu include/exclude của hai Vitest project, phát hiện tiêu đề trùng trong từng file; chạy `npx playwright test --list` qua `spawnSync` UTF-8 (không dùng PowerShell redirection vì làm mojibake tiếng Việt) để đếm test theo project và tiêu đề trùng.
- Review agent đọc các suite quan trọng (attempts, scoring, questions, e2e) và quét body trùng, assertion yếu, API deprecated, file mồ côi, hằng số copy từ production.
- Mọi phát hiện được đối chiếu lại với source thật và ngữ cảnh trước khi chấp nhận; một số đề xuất bị từ chối hoặc hoãn vì chưa đủ bằng chứng an toàn.
- Chạy test đơn vị/integration chịu ảnh hưởng trước, rồi chạy lại toàn bộ check set từ trạng thái sạch (`rm -rf .next`, `npm ci`, ...).

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| TH-01 | Important · `e2e/attempt-edge-cases.spec.ts:95-137` và `:226-276` (bản cũ) | Hai test ẩn đề khi nộp bài trùng seed, `initialClock`, `hideExam`, listener `/clock`, submit + dialog, URL `/exams`, `clockRequests === []`, alert y nguyên và row `IN_PROGRESS/null/null`; bản thứ hai chỉ thêm JSDoc. Chạy thừa 2 lượt browser mỗi CI (chromium + pixel7). Mentor B4 nêu cùng vấn đề. | **Accepted (sửa trong PR này)** — xóa bản thứ hai, giữ bản đầu cùng nhóm hidden-exam. |
| TH-02 | Important · `src/features/shared/class-validation.test.ts:59-78` | Block snapshot một object literal do chính test khai báo; không gọi action/mapper nào, nên không thể đỏ khi ActionState thật đổi. | **Accepted (sửa trong PR này)** — xóa block giả; siết test integration `classes/actions.integration.test.ts` "ten rong tra loi" assert đúng `message` + `fieldErrors.name` từ `createClassAction` (`src/features/classes/actions.ts:41-42`). |
| TH-03 | Important · `src/features/attempts/lib/attempt-time.test.ts:17-29` | Cột `examSettingAfterStart` không được truyền vào hàm; `expect(examSettingAfterStart).not.toBe(allowReviewAtStart)` luôn đúng theo bảng số liệu (tautology). | **Accepted (sửa trong PR này)** — bỏ cột/tautology, viết lại describe `canReviewAttempt` với 3 case biên (tắt review, trước mốc mở, từ mốc mở). |
| TH-03b | Important (phủ sâu) · `attempt-service.ts:175`, `queries.ts:178` | Chưa có integration test lật `Exam.allowReview` sau khi start để chứng minh Attempt giữ giá trị snapshot. | **Accepted (hoãn sang nhánh `test/review-snapshot-flip`)** — không thêm trong PR dọn test này để tránh test integration dễ trùng/phụ thuộc fixture; snapshot đã được phủ tại lúc ghi (`attempt-service.ts:175`), ràng buộc cột trong `attempt-schema.integration.test.ts`, lúc đọc (`queries.ts:178`) và bộ test mốc mở đáp án A1 (`queries.integration.test.ts:523-629`). |
| TH-04 | Minor · `src/app/api/attempts/[attemptId]/answers/route.test.ts:47-61` | Case 401 với `attemptId: 'missing-attempt'` đi vào cùng nhánh `getSession() === null` trước khi dùng id; trùng case `:34-45`. | **Accepted (sửa trong PR này)** — xóa case trùng; nhánh unknown id đã có test 404 `:63-73`. |
| TH-05 | Minor · `src/features/classes/actions.integration.test.ts:210-221` | Test "them lai" chỉ chứng minh idempotent khi test "them hoc vien" chạy trước; chạy lẻ nó thành first-add và vẫn xanh. | **Accepted (sửa trong PR này)** — tự gọi add một lần tạo precondition rồi add lại; assert count vẫn là 1. |
| TH-06 | Minor · `scripts/repair-attempt-submitted-at.test.ts:7` | Test cần `DATABASE_URL` + `pg.Client` nhưng nằm trong project `unit` (chỉ loại `*.integration.test.ts`), nên `npm run test:unit` local âm thầm skip (1 file/2 test). | **Accepted (sửa trong PR này)** — đổi tên thành `*.integration.test.ts` để vào project integration (`fileParallelism: false`, có DB trong CI). |
| TH-07 | Minor · `e2e/csv-import.spec.ts:241`, `queries.integration.test.ts:599` | `toBeTruthy()` cho boolean `ok()` và cho message lỗi dù đã có chuỗi hợp đồng chính xác. | **Accepted (sửa trong PR này)** — assert `status()` 200 + `ok()` true; assert đúng `"Không thể gia hạn thời điểm đóng sau khi đáp án đã được mở."` (`exams/actions.ts:153`). |
| TH-08 | Minor · `timer.test.ts:14,31` | Hai tiêu đề giống nhau nhưng test hai hàm khác nhau (`remainingSeconds` vs `remainingSecondsFromOffset`) trong hai describe. | **Accepted (sửa trong PR này)** — không xóa; đổi tên case thứ hai thành `remainingSecondsFromOffset không trả số âm hoặc NaN`. |
| TH-09 | Minor · `e2e/class-management.spec.ts:75`, `e2e/admin-classes.spec.ts:66` | `waitForTimeout(500)` sau khi chấp nhận dialog xóa, trước `page.goto`; agent đề xuất xóa vì assertion count tự retry. | **Accepted (hoãn sang nhánh `test/harden-delete-waits`)** — xóa thẳng có thể để `goto` hủy request Server Action xóa đang bay; cần thay bằng chờ response/UI và chạy lại E2E. |
| TH-10 | Minor · nhiều file | Helper `hasHorizontalOverflow`/`expectNoHorizontalScroll` copy ở 3 spec; `defaultLimits` permissive copy ở 3 unit; hằng số auth `5/20`, điểm fixture `5/10`, `Demo@12345` lặp nhiều nơi. | **Accepted (hoãn sang nhánh `test/dedupe-test-helpers`)** — refactor nhiều file, tách khỏi PR sửa lỗi/trùng lặp. |
| TH-11 | Minor · `package.json:60` | `@testing-library/user-event` không file nào import (mọi tương tác dùng `fireEvent`). | **Accepted (hoãn sang PR `chore/deps-cleanup`)** — gộp với rà dependency. |
| TH-12 | Important (dependency) · CI log run `52921252164` | `eslint@9.39.5` bị npm deprecate (dòng 9 EOL; latest 10.17.0); `@lhci/cli@0.15.x` kéo `rimraf@3`, `glob@7`, `inflight@1`, `uuid@8` deprecated; `actions/download-artifact` phát `DEP0005 Buffer()`. | **Accepted (PR chore riêng)** — không nâng major ESLint/TypeScript/Prisma trong PR test; cần kiểm tra tương thích `eslint-config-next` (hiện 16.5.1, latest 16.5.3, peer `eslint >=9`) và chạy đầy đủ. |
| TH-13 | Thông tin · `roles.test.ts:9`, `statuses.test.ts:35` | Tiêu đề `guard chỉ nhận giá trị hợp lệ` giống nhau ở hai module. | **Rejected (không phải trùng)** — test guard của hai hàm/module khác nhau, phủ song song có chủ đích. |
| TH-14 | Thông tin · Playwright projects | 122 test = 61 × 2 project. | **Rejected (không phải trùng)** — matrix chromium + pixel7 là yêu cầu responsive/a11y của dự án. |
| TH-15 | Thông tin · CI log | Cảnh báo `initdb trust`, `no transaction in progress`, locale, git init hint. | **Rejected (nhiễu hạ tầng)** — từ Postgres service container và actions/checkout, không phải mã dự án. |
| B4-phần-còn-lại | Minor · `e2e/teacher-question-stats.spec.ts` | `toContainText('0%')` khớp cả `100%`; mentor B4 yêu cầu so khớp chính xác tỉ lệ. | **Chuyển sang PR mentor B1-B6** — PR này đã chạy full E2E trước khi có góp ý mới; thêm thay đổi E2E sau khi chạy sẽ làm lệch bằng chứng, nên xử lý cùng đợt B1-B6 và chạy lại E2E. |

## Không đánh giá

- Chưa chạy bug hunt toàn bộ ứng dụng với dữ liệu thật/trang đang chạy; vòng này giới hạn ở test suite, CI và dependency.
- Chưa kiểm chứng Vercel API thật cho bước domain/promote của PR #150 (thiếu `VERCEL_TOKEN`).
- Các đề xuất hoãn (TH-03b, TH-09, TH-10, TH-11, TH-12) chưa thực hiện trong PR này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Không có test file nào chạy hai project Vitest hoặc mồ côi | Script quét: 93 file = 56 unit + 23 integration + 14 spec; 0 overlap, 0 orphan | Đạt |
| Playwright không có test trùng ngoài matrix | `playwright test --list` UTF-8: 122 dòng = chromium 61 + pixel7 61; 0 tiêu đề trùng cùng project/file | Đạt |
| Test đơn vị/integration chịu ảnh hưởng xanh | 4 file unit 42 tests EXIT=0; 3 file integration 35 tests EXIT=0 (DATABASE_URL=exam_test) | Đạt |
| Toàn bộ check set từ trạng thái sạch | `ci.txt` 161.6s, `db-generate.txt` 7.1s, `lint.txt` 42.9s, `typecheck.txt` 11.0s, `test.txt` 107.4s (79 files/734 tests), `format-check.txt` 6.5s, `check-language.txt` 3.1s, `build.txt` 33.8s, `e2e-migrate-deploy.txt` 3.8s, `e2e-seed.txt` 5.4s, `e2e.txt` 294.0s (120 tests); mọi file `EXIT=0` | Đạt |
| Không có ký tự lạ/mojibake trong văn bản commit | `check-language` EXIT=0; scan U+FFFD = 0 | Đạt |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm `EXIT=` của từng lệnh được dán trong PR body theo AGENTS rule 12. File output trong thư mục tạm: `ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`; bằng chứng chạy riêng `run-targeted-unit.cjs` (42 passed) và `run-targeted-int.cjs` (35 passed); kết quả quét trùng trong `dup-test-scan.cjs` và `pw-list-capture.cjs`.

## Giới hạn

- Số test giảm đúng như dự kiến: unit/integration 735 -> 734 (xóa 2 test, thêm 3 case canReview); E2E 122 -> 120 (xóa 1 test × 2 project).
- Dependency/deprecation chưa nâng trong PR này.
- Các nhánh follow-up nêu trên mới được đặt tên trong review, chưa tạo PR.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - Bug hunt test: bỏ test E2E trùng, sửa test tautology, phân loại integration và rà deprecation`.
