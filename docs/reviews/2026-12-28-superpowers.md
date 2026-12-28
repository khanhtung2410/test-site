# Code review - B1-B4 FR-27/FR-24 follow-up (2026-12-28)

- **Skill:** receiving-code-review (xử lý finding mentor) + test-driven-development (triển khai sửa lỗi)
- **Phạm vi:** B1-B4 từ review mentor sau PR #123/#124: bằng chứng mutation FR-27/FR-24, test K6 shuffle, xử lý 404 khi nộp bài thủ công, dọn fixture E2E global teardown.
- **Base:** `53035b6` (origin/main) | **Head:** `5c55953` (fix/fr27-fr24-review-b1-b4)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-28 - Sửa B1-B4 sau review FR-27/FR-24`.

## Phương pháp

- Đọc lại code/test thật: `attempt-service.ts`, `shuffle.ts`, `AttemptView.tsx`, `global-teardown.ts`, `csv-import.ts`, các test liên quan, plan/review FR-27/FR-24.
- TDD cho B2/B3/B4: viết test đỏ trước, chạy thấy đỏ, sửa tối thiểu, chạy lại xanh.
- B1: rà soát file proof/plan thực tế, thay mutation PR2(c) không chạm production bằng mutation cấu hình `csv-parse` thật (chạy đỏ/xanh), bổ sung section T6a thiếu bằng mutation thật trên `saveExamAction` (chạy đỏ/xanh), thêm provenance commit/code-under-test cho FR-24/FR-27 proof.
- Kiểm chứng sạch: xóa `.next`, `npm ci`, sau đó chạy lint/typecheck/test/format:check/check:language/build và E2E production build. Output đầy đủ có `EXIT=` được lưu ở `C:\Users\Hello\AppData\Local\Temp\opencode\full-checks.txt` và `C:\Users\Hello\AppData\Local\Temp\opencode\e2e-check2.txt`; toàn bộ output được dán trong PR body.

## Phát hiện và quyết định

| # | Mức độ & file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| B1 | Important - `docs/reviews/2026-12-25-fr27-mutation-proof.md`, `docs/reviews/2026-12-25-fr24-pr2-mutation-proof.md`, `docs/superpowers/plans/2026-12-14-class-assignment.md`, `docs/superpowers/plans/2026-12-25-import-cau-hoi-csv-plan.md` | FR-27 proof thiếu provenance commit/code-under-test và thiếu section chi tiết T6a; plan còn chỉ "dán vào PR body"; FR-24 PR2(c) đột biến helper test, không chạm production. | **Accepted (sửa trong PR này, branch `fix/fr27-fr24-review-b1-b4`)**. Thêm header provenance + mapping commit code-under-test cho FR-27; chạy lại T6a thật trên `53035b6` (đỏ `EXIT=1`, xanh `EXIT=0`) và ghi vào proof; thay PR2(c) bằng mutation config `csv-parse` thật trong `src/features/questions/lib/csv-import.ts` (đỏ/xanh có `EXIT`); thêm commit bằng chứng cho PR1/PR3/PR4; đổi plan sang ghi proof trong repo. |
| B2 | Important - `src/features/attempts/lib/attempt-service.ts:105-169`, `src/features/attempts/lib/attempt-service.integration.test.ts:882-969`, `src/features/attempts/lib/shuffle.test.ts:19-41` | K6 dựa vào seed ngẫu nhiên nên còn rủi ro flake lý thuyết `orderA != orderB != source`. | **Accepted (sửa trong PR này)**. Thêm tham số `seed` chỉ dùng cho test vào `startAttempt` (production mặc định vẫn `randomBytes`); test K6 truyền seed cố định và assert đúng thứ tự ID tính tay cho từng seed + reload giữ nguyên; bỏ assert bất đẳng thức xác suất. |
| B3 | Important - `src/features/attempts/components/AttemptView.tsx:338-405`, `src/features/attempts/components/AttemptView.test.tsx` | Nộp tay gặp 404 (đề bị ẩn/quyền mất) chỉ hiện lỗi chung và chờ poll clock tối đa 30 giây mới rời trang. | **Accepted (sửa trong PR này)**. Phát hiện lỗi not-found của Next (`NEXT_NOT_FOUND`/`NEXT_HTTP_ERROR_FALLBACK;404`), tái dùng đường `loseAccess()` hiện có để set notice + `router.replace('/exams')` ngay; thêm 2 test component cho 2 dạng lỗi và 1 test giữ hành vi lỗi mạng tạm thời. |
| B4 | Important - `e2e/global-teardown.ts`, `e2e/global-teardown.test.ts` | Global teardown dọn tất cả record trong một transaction: một nhóm lỗi có thể rollback toàn bộ, khiến DB E2E bẩn. | **Accepted (sửa trong PR này)**. Mỗi nhóm fixture dọn trong transaction riêng, lỗi thì rollback nhóm đó, log record lỗi, tiếp tục nhóm khác; file jsonl chỉ giữ lại record lỗi; thêm unit test cho helper cleanup. |

## Không đánh giá

- Không chạy mutation runner tự động (Stryker) cho toàn bộ K1-K9; chỉ chạy mutation thủ công có mục tiêu cho T6a và FR-24 PR2(c) theo B1.
- Không mở rộng B3 sang các bề mặt khác ngoài submit thủ công trong `AttemptView` vì các bề mặt attempt đã có guard 404/redirect riêng; chưa rà lại toàn bộ UI khác ngoài phạm vi B3.

## Đối chiếu checklist với bằng chứng

| Tuyến bối | Test hoặc output | Kết quả |
|---|---|---|
| B2 K6 deterministic | `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t K6` (đỏ trước khi có seed injection, xanh sau); `npx vitest run --project unit src/features/attempts/lib/shuffle.test.ts` | đạt/pass (`EXIT=0`) |
| B3 submit 404 immediate leave | `npx vitest run --project unit src/features/attempts/components/AttemptView.test.tsx` (đỏ trước fix, xanh sau) | đạt/pass (`EXIT=0`) |
| B4 teardown per-group transaction | `npx vitest run --project unit e2e/global-teardown.test.ts` (đỏ trước fix, xanh sau) | đạt/pass (`EXIT=0`) |
| B1 mutation evidence | Mutation thật T6a + FR-24 PR2(c) replacement đều có đỏ/xanh `EXIT` trong proof file; plan trỏ repo proof | đạt/pass (thủ công, có log) |
| Full clean checks | `npm ci`, `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`, `npm run test:e2e` | đạt/pass (`EXIT=0`, output đầy đủ trong PR body) |

## Output kiểm chứng

Xem PR body (đầy đủ stdout/stderr + `EXIT=` cho từng lệnh rule 7). Tóm tắt exit:

```text
npm ci -> EXIT=0
npm run db:generate -> EXIT=0
npm run lint -> EXIT=0
npm run typecheck -> EXIT=0
npm test -> EXIT=0
npm run format:check -> EXIT=0 (sau khi prettier sửa 2 file test)
npm run check:language -> EXIT=0
npm run build -> EXIT=0
npx prisma migrate deploy (exam_e2e) -> EXIT=0
npm run db:seed (exam_e2e) -> EXIT=0
npm run test:e2e -> EXIT=0
```

## Giới hạn

- Không rerun toàn bộ 24 mutation FR-27 cũ; chỉ bổ sung provenance và chạy lại mutation T6a bị thiếu section. Các mutation cũ giữ output đỏ/xanh gốc và được gắn commit bằng chứng/code-under-test.
- Không chạy Stryker/mutation runner tự động.
- Không kiểm tra UI thủ công ngoài E2E/component test cho thông báo mất quyền khi nộp bài.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-28 - Sửa B1-B4 sau review FR-27/FR-24`.
