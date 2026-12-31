# Code review — Mentor review B3: theo dõi prefetch K1 theo từng request (2026-12-31)

- **Skill:** `test-driven-development`, `systematic-debugging`, self-review theo `superpowers`
- **Phạm vi:** `e2e/helpers/k1-capture.ts`, `e2e/helpers/k1-capture.test.ts`, `e2e/shared-layout.spec.ts` (sửa race hydrate phát hiện khi chạy đủ bộ kiểm tra); đối chiếu yêu cầu B3 của mentor.
- **Base:** `a6d27243c42a175477acbd8a9ab1792c807b8588` (merge PR #153) | **Head:** `94f0ba1a02c736965c222d51d117e3562f033016`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - Mentor review B3: theo dõi prefetch K1 theo từng request`.

## Phương pháp

- Đọc toàn bộ `e2e/helpers/k1-capture.ts` và `e2e/helpers/k1-capture.test.ts`; đối chiếu nhánh `bufferedRscUrls` trong source.
- Load skill `test-driven-development` và `systematic-debugging`; viết ca hồi quy trong `k1-capture.test.ts` trước, chạy RED trên code cũ, rồi sửa helper và chạy GREEN.
- Kiểm tra giả định của Playwright rằng `route.request()` và `response.request()` là cùng một object bằng script Node với `playwright-core` 1.65.2 trên Chromium thật (`same identity: true`, cùng `_guid`).
- Chạy bộ kiểm tra đầy đủ từ trạng thái sạch bằng runner Node ghi UTF-8; lần đầu `b3` có 1 test E2E đỏ ngoài phạm vi B3, sửa xong chạy lại `b3b` toàn bộ `EXIT=0`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| B3 | Important · `e2e/helpers/k1-capture.ts:67-70`, `:84`, `:99` | Code cũ lưu URL vào `bufferedRscUrls` sau khi `route.fetch()` thành công và không xóa. Nếu cùng URL được tải lần hai với request mới mà `route.fetch()` lỗi, listener `response` thấy URL đã có trong set nên `return` im lặng, phản hồi thứ hai chứa `isCorrect` không được lưu và `scan()` vẫn qua. Ca mới `cùng URL tải lần hai mà route.fetch() lỗi thì phản hồi thứ hai vẫn bị quét` đỏ trên code cũ (`promise resolved "undefined" instead of rejecting`). | **Accepted (sửa trong PR này)** — thay `Set<string>` URL bằng `WeakSet<Request> bufferedPrefetchRequests`; chỉ thêm `route.request()` khi `route.fetch()` đọc body thành công; listener `response` bỏ qua đúng khi `bufferedPrefetchRequests.has(response.request())`. Request mới cùng URL không có trong set nên vẫn được quét. |
| B3-t | Important · `e2e/helpers/k1-capture.test.ts:1-60` | Fake route và fake response cũ tạo hai object request khác nhau; nếu chỉ đổi helper sang `WeakSet<Request>` thì fake không đại diện hành vi Playwright thật và test prefetch cũ sẽ sai. | **Accepted (sửa trong PR này)** — thêm `createFakeRequest`, truyền chung một `request` cho `createFakeRoute` và `createFakeResponse`, thêm `continue` cho fake route; ca prefetch cũ cập nhật dùng chung request. Đã xác nhận Playwright thật trả cùng object cho `route.request()` và `response.request()`. |
| B3-s | Minor · `e2e/helpers/k1-capture.ts:70`, `:101`, `:259` | Mentor ghi `skippedPrefetchUrls` không được in ra ở spec nào. | **Rejected (không đổi)** — danh sách này chỉ ghi nhận việc chống trùng khi listener `response` gặp lại đúng request đã buffered; body của request đó đã nằm trong `captured` và được `scan()` quét, còn danh sách được assert ở unit test. Không in ra E2E để tránh nhiễu log; đã ghi rõ vai trò trong review và AI_LOG. |
| FL-01 | Important · `e2e/shared-layout.spec.ts:149-162` | Lần chạy đầy đủ đầu tiên (`b3`) đỏ 1 test: click `Câu 2` ngay sau `page.goto` có thể chạy trước khi React hydrate nên click là no-op; snapshot lúc lỗi cho thấy `Câu 2` được focus nhưng `currentIndex` vẫn ở `Câu 1`. Đây là race có sẵn của test, không do thay đổi `k1-capture`. | **Accepted (sửa trong PR này, commit `94f0ba1`)** — chờ response `/api/attempts/<id>/clock` (effect chỉ chạy sau hydrate) trước khi click, chờ `aria-label` của `Câu 2` thành `Câu 2, đang làm`, rồi assert chính xác mảng nhãn 4 câu thay vì `some(...includes)`. Không tăng timeout. |

## Không đánh giá

- Không chạy mutation testing cho `k1-capture.ts`; bằng chứng RED/GREEN nằm ở ca mới.
- Không reproduce lại race mất body thật của trình duyệt ngoài các E2E K1 hiện có; unit test dùng fake Playwright.
- Các spec K1 khác và helper fixture không đổi, chỉ chạy lại toàn bộ E2E để xác nhận không hồi quy.
- B1, B2, B4-B6: ngoài phạm vi PR này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Cùng URL tải lần hai, route.fetch lỗi, phản hồi thứ hai có `isCorrect` thì `scan()` phải reject | Ca mới trong `k1-capture.test.ts`; RED trên code cũ `EXIT=1`, GREEN sau khi sửa `EXIT=0` | đạt/pass |
| Prefetch đã buffered vẫn bỏ qua đúng một lần theo request | Ca cũ `báo số lượng prefetch bị bỏ qua` cập nhật dùng chung request, xanh trong 5 test `EXIT=0` | đạt/pass |
| Playwright thật dùng cùng object request cho route và response | Script kiểm tra Chromium thật: `same identity: true`; toàn bộ E2E K1 chạy trên production build xanh | đạt/pass |
| Race hydrate của `shared-layout.spec.ts` được sửa bằng thứ tự chờ, không tăng timeout | Targeted 58 passed `EXIT=0`; full E2E `b3b` 120 passed 4.2m | đạt/pass |
| Bộ kiểm tra đầy đủ từ trạng thái sạch | 11 bước trong `b3b/` đều `EXIT=0`; `npm test` 80 files / 742 tests; `test:e2e` 120 passed | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm `EXIT=` của từng lệnh được dán đầy đủ trong PR body theo AGENTS rule 12 và lưu ở thư mục tạm `C:/Users/Hello/AppData/Local/Temp/opencode/b3b/` (`ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`). Lần chạy đỏ đầu tiên `b3/` (1 failed, 119 passed) cũng được giữ lại làm bằng chứng.

- RED targeted trước khi sửa: `npx vitest run e2e/helpers/k1-capture.test.ts` -> `Tests 1 failed | 4 passed (5)`, `EXIT=1`.
- GREEN targeted sau khi sửa: `Tests 5 passed (5)`, `EXIT=0`; prettier/eslint/tsc trên 2 file helper `EXIT=0`.
- Targeted E2E `e2e/shared-layout.spec.ts`: 58 passed (1.4m), `EXIT=0`.
- Full clean `b3b`: cả 11 bước `EXIT=0`; unit/integration 80 files / 742 tests passed (106.5s); E2E 120 passed (4.2m).

Không dán trực tiếp output `next build` vào file markdown này vì bảng route của Next.js chứa chữ cái ngoài bảng chữ Việt/Anh và `npm run check:language` sẽ từ chối; output đầy đủ vẫn nằm trong PR body và file tạm.

## Giới hạn

- Bằng chứng RED dùng fake Playwright, không dựng được tình huống race mất body thật của trình duyệt trong CI; giả định cùng object request được kiểm tra bằng script Chromium thật một lần và bởi E2E K1 khi chạy đủ.
- `skippedPrefetchUrls` vẫn không được in trong spec E2E (chỉ dùng ở unit test); nội dung prefetch đã buffered vẫn nằm trong `captured` và được quét.
- Commit `94f0ba1` sửa race có sẵn của test `shared-layout` ngoài phạm vi B3 để bộ kiểm tra đầy đủ xanh; các test khác dùng cùng kiểu click sau `goto` chưa được rà toàn bộ trong PR này.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - Mentor review B3: theo dõi prefetch K1 theo từng request`.
