# Code review — Mentor review B4: so khớp chính xác số liệu thống kê câu (2026-12-31)

- **Skill:** `test-driven-development`, `requesting-code-review`, self-review theo `superpowers`
- **Phạm vi:** `e2e/teacher-question-stats.spec.ts`; đối chiếu yêu cầu B4 của mentor (gộp test trùng trong `e2e/attempt-edge-cases.spec.ts` và so khớp chính xác tỉ lệ trong `teacher-question-stats.spec.ts`).
- **Base:** `14114434632ded1059cffdbc3fcce5e05454caba` (merge PR #154) | **Head:** `58fe307` (commit kiểm thử); bản vá docs bổ sung sau commit này.
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - Mentor review B4: so khớp chính xác số liệu thống kê câu`.

## Phương pháp

- Đọc toàn bộ `e2e/teacher-question-stats.spec.ts` và rà `e2e/attempt-edge-cases.spec.ts` cho các test liên quan đề bị ẩn giữa lượt.
- Thay các assert `toContainText` bằng helper `expectStat(card, label, value)` đọc đúng phần tử `dd` của hàng `dt`/`dd` trong `QuestionStatsSection`, dùng `toHaveText` (so khớp toàn bộ chuỗi, không phải chuỗi con).
- Mutation proof: tạm sửa `percent()` trong `src/features/exams/components/QuestionStatsSection.tsx` để trả `100%` khi `rate === 0`, chạy lại E2E `teacher-question-stats.spec.ts` thấy assertion `Tỉ lệ đúng` của câu 2 đỏ (`EXIT=1`), sau đó hoàn nguyên và xác nhận xanh (`EXIT=0`).
- Chạy bộ kiểm tra đầy đủ từ trạng thái sạch bằng runner Node ghi UTF-8; lần đầu `b4` build đỏ do lỗi mạng tải Google Fonts, chạy lại `b4b` toàn bộ.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| B4-1 | Important · `e2e/teacher-question-stats.spec.ts:62-72`, `:95-100` | `toContainText('0%')` khớp cả chuỗi `100%`; các assert `toContainText('0')` / `toContainText('1')` cũng khớp chuỗi con (ví dụ `10`, `1/1`). Nếu thống kê sai tỉ lệ 100% thay vì 0% hoặc sai số đếm, test vẫn qua. Mutation `percent()` trả `100%` cho `rate === 0` làm test cũ sẽ qua nhưng bản mới đỏ ở `Tỉ lệ đúng` câu 2. | **Accepted (sửa trong PR này)** — thêm `expectStat(card, label, value)` dùng `getByText(label, { exact: true }).locator('..').locator('dd')` + `toHaveText(value)`. Áp dụng cho cả 4 trường (Đúng, Sai, Bỏ trống, Tỉ lệ đúng) ở câu 1 và câu 2 của fixture A, và câu 2 của fixture B. |
| B4-2 | Important · `e2e/teacher-question-stats.spec.ts:73-75`, `:98-100` | Hai dòng `Phương án sai nổi bật` còn dùng `toContainText`; chuỗi `Không có` hoặc `Đáp án 2-B` có thể khớp chuỗi con của một giá trị khác. | **Accepted (sửa trong PR này)** — đổi sang `toHaveText` với toàn bộ chuỗi `Phương án sai nổi bật: Không có` và `Phương án sai nổi bật: Đáp án 2-B (1 lượt, 100%)`. |
| B4-3 | Minor · `e2e/attempt-edge-cases.spec.ts:54-115` | Mentor ghi có hai test trùng nhau về nộp bài khi đề bị ẩn và chú thích bản thứ hai ghi ngược dạng lỗi trả về. Rà lại file sau khi PR #151 đã merge: chỉ còn 3 test `đề bị ẩn giữa lượt` không trùng (vào URL lượt đang làm nhận 404, đồng bộ `/clock` nhận 404 rồi rời sang `/exams`, nộp ngay về `/exams` trước chu kỳ clock), không còn bản trùng và chú thích không còn ghi ngược. | **Rejected (không đổi trong PR này)** — test trùng đã bị xóa trong PR #151 (đã merged); không có bản vá mới nào cho mục này ngoài xác nhận lại. |
| FL-01 | Important · `e2e/shared-layout.spec.ts:716` | Lần chạy đủ `b4b` đỏ ở chromium: sau khi click `Lưu đề thi`, sau 5 giây nút vẫn ở trạng thái `Đang lưu...` (disabled) và chưa có thông báo `Đã lưu đề thi.`; snapshot `error-context.md` cho thấy form hợp lệ và action đang chờ phản hồi máy chủ dưới tải song song. Spec này không bị PR này sửa. | **Accepted (ghi nhận, chuyển follow-up)** — lần chạy lại sạch `b4c` xanh 120/120; sẽ sửa thứ tự chờ bằng barrier phản hồi server action thay vì dựa vào timeout 5 giây mặc định trong nhánh follow-up `fix/e2e-flake-barriers` (sau B6). Không tăng timeout trong PR này. |
| FL-02 | Important · `e2e/student-attempt.spec.ts:106` | Lần chạy đủ `b4b` đỏ ở chromium: sau `context.setOffline(false)` trang đã reload sang giao diện làm bài nhưng `Trạng thái lưu` vẫn là `Chưa lưu` suốt 5 giây chờ mặc định (flush hàng đợi offline chưa hoàn tất dưới tải song song). Snapshot chỉ có status `Chưa lưu`, đáp án đã được giữ trên thiết bị. Spec này không bị PR này sửa. | **Accepted (ghi nhận, chuyển follow-up)** — lần chạy lại sạch `b4c` xanh 120/120; sẽ sửa bằng chờ phản hồi `POST /api/attempts/<id>/answers` hoặc chờ hàng đợi rỗng trước khi assert trạng thái trong nhánh follow-up `fix/e2e-flake-barriers` (sau B6). |

## Không đánh giá

- Không rà toàn bộ các spec E2E khác tìm các assert `toContainText` yếu tương tự; PR này chỉ sửa `teacher-question-stats.spec.ts` theo yêu cầu B4.
- Mutation proof chỉ thực hiện thủ công một lần (không thêm mutation runner tự động); bằng chứng nằm ở file tạm `b4-mutation.txt`.
- Lần chạy đầy đủ đầu tiên `b4` đỏ ở `build` do lỗi mạng tải Google Fonts, không phải lỗi mã; lần `b4b` xanh 10/11 bước nhưng E2E đỏ 2 spec ngoài phạm vi (FL-01, FL-02); lần chạy lại sạch `b4c` xanh toàn bộ 11 bước.
- B1-B3, B5, B6: ngoài phạm vi PR này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| `0%` không còn khớp `100%` | `expectStat(... 'Tỉ lệ đúng', '0%')` dùng `toHaveText`; mutation `percent()` trả `100%` khi rate 0 làm test đỏ `EXIT=1` | đạt/pass |
| Số đếm Đúng/Sai/Bỏ trống so khớp chính xác | `expectStat` cho cả 4 trường ở hai fixture với giá trị khác nhau (`1/1`/`0/1`, `0`/`1`, `1`/`0`, `100%`/`0%`) | đạt/pass |
| Phương án sai nổi bật so khớp chính xác | `toHaveText` toàn bộ chuỗi ở fixture A (`Không có`) và fixture B (`Đáp án 2-B (1 lượt, 100%)`) | đạt/pass |
| Test trùng đề bị ẩn đã được gộp | Rà `e2e/attempt-edge-cases.spec.ts`: 3 test `đề bị ẩn giữa lượt` không trùng; đã xóa ở PR #151 | đạt/pass |
| Bộ kiểm tra đầy đủ từ trạng thái sạch | 11 bước trong `b4c/` đều `EXIT=0`; `npm test` 80 files / 742 tests; `test:e2e` 120 passed | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm `EXIT=` của từng lệnh được dán đầy đủ trong PR body theo AGENTS rule 12 và lưu ở thư mục tạm `C:/Users/Hello/AppData/Local/Temp/opencode/b4c/` (`ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`). Các lần trước cũng được giữ lại: `b4/` (build `EXIT=1` do lỗi mạng tải font), `b4b/` (10/11 bước xanh, E2E `EXIT=1` với 2 spec FL-01/FL-02), `b4-mutation.txt`.

- Targeted E2E `e2e/teacher-question-stats.spec.ts` sau khi sửa: 4 passed (45.1s), `EXIT=0`; eslint/prettier `EXIT=0`.
- Mutation proof: `percent()` trả `100%` khi `rate === 0` -> `teacher-question-stats.spec.ts` 2 failed (chromium + pixel7), `EXIT=1`; hoàn nguyên -> 4 passed, `EXIT=0`.
- Full clean `b4c`: cả 11 bước `EXIT=0`; `npm test` 80 files / 742 tests (177.34s); `test:e2e` 120 passed (5.7m).

Không dán trực tiếp output `next build` vào file markdown này vì bảng route của Next.js chứa chữ cái ngoài bảng chữ Việt/Anh và `npm run check:language` sẽ từ chối; output đầy đủ vẫn nằm trong PR body và file tạm.

## Giới hạn

- Chỉ mutation thủ công một biến thể `percent()`; chưa chạy mutation runner tự động.
- Bằng chứng E2E chạy trên production build dựng tại máy local với PostgreSQL `exam_e2e`; CI là bước xác nhận cuối.
- Chưa rà các spec khác cho assert chuỗi con yếu ngoài phạm vi B4.
- Hai flake FL-01/FL-02 tái hiện một lần trong `b4b`, không tái hiện trong `b4c`; chưa có bằng chứng nhân quả đầy đủ ngoài snapshot và chưa được sửa trong PR này (chuyển nhánh follow-up `fix/e2e-flake-barriers`).

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - Mentor review B4: so khớp chính xác số liệu thống kê câu`.
