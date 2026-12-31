# Code review — Mentor review B1: hiển thị "Nộp lúc" theo Asia/Ho_Chi_Minh (2026-12-31)

- **Skill:** self-review theo `superpowers` (đọc lại source, diff, test và output kiểm tra; không dùng review agent độc lập cho thay đổi nhỏ 5 file)
- **Phạm vi:** `src/features/shared/lib/format.ts`, `src/features/shared/lib/format.test.ts`, `src/app/(student)/results/page.tsx`, `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx`, `e2e/teacher-question-stats.spec.ts`; đối chiếu yêu cầu B1 của mentor và quyết định D-10.
- **Base:** `557209c7cecf14ee9abb9fc00ba463094d4a67a1` (merge PR #151) | **Head:** `64327b2b9d231b69cdd83a66e49103fe23910eda`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - Mentor review B1: hiển thị "Nộp lúc" theo Asia/Ho_Chi_Minh`.

## Phương pháp

- Đọc lại diff đầy đủ của nhánh `fix/b1-results-timezone` so với `main` (`557209c`) và đọc toàn bộ `format.ts`, hai trang kết quả, test và E2E liên quan.
- Kiểm tra hướng dẫn Next.js trong `node_modules/next/dist/docs/` trước khi sửa trang (chỉ đụng phần render server component, không đổi API điều hướng).
- Chạy unit test đỏ trước khi có `formatDateTime` (`EXIT=1`), sau đó chạy lại targeted unit test (`EXIT=0`) và bộ check sạch đầy đủ bằng runner Node ghi UTF-8.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| B1 | Important · `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx:46` (trước sửa) | Seed `submittedAt = 2026-12-30T17:30:00.000Z`; trang giáo viên in thẳng chuỗi ISO UTC thay vì giờ Việt Nam, lệch 7 giờ so với D-10. | **Accepted (sửa trong PR này)** — trích `formatDateTime` dùng chung trong `src/features/shared/lib/format.ts`, dùng cho cả trang học viên và giáo viên; thêm assert E2E khóa `00:30 31/12/26` và cấm ISO. |
| SR-01 | Minor · `src/features/shared/lib/format.ts:19` | `formatDate` cũ không kiểm tra ngày hợp lệ: `new Date('không-phải-ngày')` cho `NaN`, `Intl.DateTimeFormat.format` ném `RangeError`, trang sẽ 500 thay vì hiển thị dấu gạch. | **Accepted (sửa trong PR này)** — thêm `Number.isNaN(date.getTime())` trả `'—'`; thêm test cho `null`, `''`, chuỗi không hợp lệ. |
| SR-02 | Thông tin · `src/features/shared/lib/format.ts:4` | `formatSubmittedAt` hiện định dạng UTC `HH:mm, DD/MM/YYYY` và đang được dùng ở chỗ khác; gộp vào `formatDateTime` sẽ đổi hành vi ngoài phạm vi B1. | **Rejected (không đổi)** — giữ nguyên `formatSubmittedAt`; chỉ thêm helper mới cho hiển thị theo `Asia/Ho_Chi_Minh`. |
| SR-03 | Thông tin · `e2e/teacher-question-stats.spec.ts:51` | Regex `^00:30 31\/12\/(?:20)?26$` cho phép cả năm 2 và 4 chữ số vì Node `vi-VN` rút gọn thành `26`, trong khi một số bản ICU có thể in `2026`. | **Accepted (giữ có chủ đích)** — regex vẫn neo toàn bộ chuỗi, khóa giờ:phút và ngày/tháng/năm; thêm `not.toContainText` chuỗi ISO. |
| CI-01 | Important · `e2e/teacher-question-stats.spec.ts:69` (trước sửa) | CI run `52958584001` (PR #152) đỏ job e2e ở project `pixel7`: axe báo vi phạm `document-title` vì Next.js 16 stream metadata sau nội dung trang động, trong khi test chạy axe ngay khi heading hiện ra; local pass do timing khác. | **Accepted (sửa trong PR này)** — thêm `await expect(page).toHaveTitle('Trắc nghiệm')` trước khi chạy axe; targeted test `pixel7` pass `EXIT=0`, full check `b1-final2` `EXIT=0`, chờ CI lại xanh trước khi merge. |

## Không đánh giá

- B2-B6: ngoài phạm vi PR này, mỗi mục sẽ có PR riêng từ `main` mới nhất.
- Giao diện các trang kết quả khác và `formatSubmittedAt`: không thay đổi.
- Kiểm chứng trên Vercel production hoặc trình duyệt ngoài Chromium/WebKit của Playwright: không có môi trường/token trong phiên này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Tách helper đúng múi giờ dùng chung cho hai trang kết quả | `src/features/shared/lib/format.test.ts` 7 passed; grep `formatDateTime` trong hai page | đạt/pass |
| Cột "Nộp lúc" của giáo viên không còn in ISO UTC | `e2e/teacher-question-stats.spec.ts` assert ô `td` thứ 4 `00:30 31/12/26`; `npm run test:e2e` 120 passed `EXIT=0` | đạt/pass |
| Ngày rỗng/không hợp lệ không làm trang lỗi | 3 case trong `format.test.ts` (`null`, `''`, `'không-phải-ngày'`) trả `'—'`; `npm test` 79 files / 737 tests `EXIT=0` | đạt/pass |
| TDD đỏ trước khi sửa | Log targeted unit test trước implementation: `EXIT=1` (`formatDateTime is not a function`); sau implementation `EXIT=0` | đạt/pass |
| Grep trước khi sửa: helper chuẩn dùng chung | `formatDateTime` được import ở cả hai page, không còn `formatDate` cục bộ | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm `EXIT=` của từng lệnh được dán đầy đủ trong PR body theo AGENTS rule 12 và lưu ở thư mục tạm `C:/Users/Hello/AppData/Local/Temp/opencode/b1-final2/` (`ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`). Tóm tắt mã thoát: cả 11 bước `EXIT=0`; unit/integration 79 files / 737 tests passed; E2E 120 passed (3.4m). Targeted `npx playwright test e2e/teacher-question-stats.spec.ts --project=pixel7` sau khi thêm wait title: 2 passed `EXIT=0`.

Không dán trực tiếp output `next build` vào file markdown này vì bảng route của Next.js chứa chữ cái ngoài bảng chữ Việt/Anh và `npm run check:language` sẽ từ chối; output đầy đủ vẫn nằm trong PR body và file tạm.

## Giới hạn

- Chưa đối chiếu với ảnh chụp production của D3; mới seed dữ liệu tái hiện `2026-12-30T17:30:00.000Z` qua fixture E2E.
- Chỉ chạy Playwright với hai project sẵn có (`chromium`, `pixel7`); chưa thử browser ngoài Playwright.
- Chưa xử lý các mục B2-B6 trong PR này.
- Chỉ thêm wait title cho spec này; các spec axe khác chưa thêm wait tương tự vì chưa thấy flake.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - Mentor review B1: hiển thị "Nộp lúc" theo Asia/Ho_Chi_Minh`.
