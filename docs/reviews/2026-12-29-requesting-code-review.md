# Code review — FR-25 PR 1 bộ tổng hợp thống kê từng câu (2026-12-29)

- **Skill:** requesting-code-review
- **Phạm vi:** `src/features/exams/lib/question-stats.ts`, `src/features/exams/lib/question-stats.test.ts` (Task 1 / PR 1 của FR-25)
- **Base:** `8929429` | **Head:** `3e3458e` (commit được review; các sửa đổi sau review nằm ở commit `f7bab61` cùng nhánh)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-29 - FR-25 PR 1: bộ tổng hợp thống kê từng câu`.

## Phương pháp

- Gọi subagent reviewer độc lập (read-only) theo skill `requesting-code-review`, cung cấp đúng yêu cầu Task 1, interface dự kiến, ràng buộc K5/K8/không mã học viên và ghi chú deviation `latestAt`.
- Reviewer đọc toàn bộ file tại Head `3e3458e`, chạy lại test, eslint, prettier, check:language và tự tái hiện các điểm yếu của test.
- Sau khi nhận finding, tự đọc lại source thật, sửa theo TDD (thêm test đỏ khi cần), chạy lại test xanh, mutation proof và ghi nhận quyết định dưới đây.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `src/features/exams/lib/question-stats.test.ts:153-230` | Test thứ tự cũ có văn bản trùng chiều với `examOrder`, nên comparator bỏ `examOrder` hoặc không đẩy câu `null` xuống cuối vẫn xanh. Đã tái hiện bằng mutation (f). | **Accepted (sửa trong PR này, branch `feat/fr25-question-stats-aggregator`, commit `f7bab61`)**. Thêm test `examOrder` xung đột văn bản (`Zulu`/`Mike`/`Alpha`), câu đã bỏ nằm cuối, cùng `examOrder` xếp theo văn bản; mutation (f) đỏ `EXIT=1` trong proof file. |
| I2 | Important · `src/features/exams/lib/question-stats.test.ts:460-507` | Property test cũ dùng `<=` cho tổng chọn SINGLE, chỉ kiểm tra biên tỉ lệ và `wrong` tautology; không bắt được công thức tỉ lệ sai hoặc mất lượt chọn. | **Accepted (sửa trong PR này)**. Property test dựng lại kết quả mong đợi trực tiếp từ input (số đếm, tỉ lệ chính xác, topWrong, options), thêm `sum(picks) == attempts - blank` cho SINGLE, kiểm tra tỉ lệ chính xác và tỉ lệ 0 khi `attempts = 0`. |
| I3 | Important · `src/features/exams/lib/question-stats.ts:13,102-111,130` | `latestAt` thêm ngoài interface Task 1 nhưng chưa có tài liệu; so sánh chuỗi thô ở `mergeQuestionRow` khác `Date.parse` ở `compareVersions`; giá trị lỗi thành mốc 0; spec/plan FR-25 chưa có trong repo. | **Accepted (sửa trong PR này)**. Ghi rõ hợp đồng `latestAt = max(Attempt.startedAt)`, ISO UTC, cấm dùng `submittedAt` trong comment, spec và plan; một hàm `parseTimestamp` dùng chung, từ chối giá trị lỗi bằng `RangeError`; test offset, hòa theo fingerprint, giá trị lỗi. |
| M1 | Minor · `src/features/exams/lib/question-stats.ts:1` | Tự khai báo lại union `'SINGLE' \| 'MULTI'` thay vì dùng `QuestionType` chuẩn ở `src/constants/statuses.ts`. | **Accepted (sửa trong PR này)**. Import type `QuestionType` từ `@/constants/statuses` ở code và test. |
| M2 | Minor · `src/features/exams/lib/question-stats.ts:19,150` | Khóa phương án theo `text + isCorrect` chưa được ghi chú và chưa có test khi `sourceOptionId` đổi; dữ liệu tay có hai phương án cùng text có thể gộp làm `rate > 1`. | **Accepted một phần (sửa trong PR này)**. Ghi chú lý do khóa theo nội dung và thêm test `sourceOptionId` đổi giữa các lượt. **Rejected phần clamp/assert dữ liệu sai:** schema validate cấm trùng text (không phân biệt hoa thường) và aggregator là hàm thuần theo hợp đồng dữ liệu SQL hợp lệ; thêm clamp sẽ che lỗi SQL thay vì để integration test PR 2 bắt. |
| M3 | Minor · `src/features/exams/lib/question-stats.ts:149` | Phương án mồ côi bị bỏ qua âm thầm, không có test hay ghi chú. | **Accepted (sửa trong PR này)**. Ghi chú lý do chịu được lệch giữa hai truy vấn đọc độc lập và thêm test phương án mồ côi bị bỏ qua. |
| M4 | Minor · `src/features/exams/lib/question-stats.ts:113-132` | Nhánh gộp hàng trùng khóa chưa được test nên hành vi cộng dồn không được khóa. | **Accepted (sửa trong PR này)**. Thêm ghi chú và test gộp hàng trùng khóa (cộng số đếm, lấy `examOrder` nhỏ nhất khác null, `latestAt` lớn nhất theo thời gian thực, xếp phiên bản theo `latestAt` đã gộp). |
| M5 | Minor · `src/features/exams/lib/question-stats.ts:108-110` | Hòa `latestAt` xếp theo fingerprint là quy ước ổn định nhưng chưa được test/tài liệu. | **Accepted (sửa trong PR này)**. Ghi vào spec và thêm test hòa `latestAt` theo fingerprint. |
| M6 | Minor · `src/features/exams/lib/question-stats.test.ts` | Thiếu ca MULTI sai một phần nhưng không chọn phương án sai; cùng fingerprint khác `sourceQuestionId`; nhiều bản câu đã xóa; cùng `examOrder`. | **Accepted (sửa trong PR này)**. Thêm đủ các ca trên vào unit test. |
| M7 | Minor · tiến trình · `AI_LOG.md`, `docs/superpowers/` | Commit được review chưa có entry `AI_LOG.md` và chưa có spec/plan FR-25 trong repo. | **Accepted (sửa trong PR này)**. Thêm spec `docs/superpowers/specs/2026-12-29-thong-ke-tung-cau-design.md`, plan `docs/superpowers/plans/2026-12-29-thong-ke-tung-cau-plan.md` và entry `AI_LOG.md` cho PR này. |

## Không đánh giá

- Thứ tự hiển thị phương án theo văn bản: spec không quy định thứ tự gốc; snapshot bị xáo theo từng lượt (K6) nên không có thứ tự gốc ổn định nếu không đọc bảng `QuestionOption` hiện tại (trái K5).
- Thứ tự sắp xếp chữ theo code unit thay vì `localeCompare('vi')`: spec chỉ nói theo văn bản; code unit ổn định giữa môi trường và giữ bất biến thứ tự dòng.
- Tin số liệu SQL (`attempts`, `correct`, `blank`, `picks`): aggregator thuần không tính lại từ lượt; việc khớp `finalizeAttempt`/`scoreAttempt` và lọc lượt/lưu sau hạn thuộc integration test PR 2.
- Nhiều phiên bản của câu đã xóa cứng: `AttemptQuestion.sourceQuestionId` thành `null` do `onDelete: SetNull`, không còn khóa nối; mỗi fingerprint là mục riêng (đã ghi trong spec).
- K1, visibility, authorization, nối vào query/UI, hiệu năng: thuộc PR 2/3; diff này chưa nối vào đâu và không gửi payload cho học viên.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Bộ tổng hợp đúng các ca Task 1 | `npx vitest run --project unit src/features/exams/lib/question-stats.test.ts` (22 passed) | đạt/pass (`EXIT=0`) |
| Test thứ tự bắt lỗi bỏ `examOrder` | Mutation (f) trong `docs/reviews/2026-12-29-fr25-pr1-mutation-proof.md` | đỏ `EXIT=1`, hoàn nguyên `EXIT=0` |
| Test đếm/tỉ lệ/topWrong/chia 0 bắt lỗi | Mutation (a)-(e) trong proof file | đỏ `EXIT=1`, hoàn nguyên `EXIT=0` |
| Không thêm schema/migration, không đọc bảng `Question` | `git diff --stat 8929429..HEAD` chỉ file lib/test/docs | đạt/pass |
| Hợp đồng `latestAt` và giới hạn đã ghi | Spec FR-25 + comment trong code | đạt/pass |
| Bộ kiểm tra đầy đủ trước PR | Output đầy đủ dán trong PR body (lint, typecheck, test, format:check, check:language, build) | xem PR body |

## Output kiểm chứng

Output đầy đủ của bộ kiểm tra sạch và E2E nằm trong PR body (kèm `EXIT=` từng lệnh). Trong phạm vi review này, test mục tiêu và mutation proof đã ghi ở trên và trong `docs/reviews/2026-12-29-fr25-pr1-mutation-proof.md`.

## Giới hạn

- Chưa có integration test SQL/PostgreSQL, UI, E2E của FR-25 vì thuộc Task 2-4 theo plan.
- Chưa chạy mutation runner tự động (Stryker); chỉ mutation thủ công có mục tiêu.
- Không kiểm tra bằng tay UI (chưa có UI ở PR này).

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-29 - FR-25 PR 1: bộ tổng hợp thống kê từng câu`.
