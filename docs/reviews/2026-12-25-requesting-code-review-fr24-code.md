# Code review - FR-24 CSV import + Lighthouse CI (2026-12-25)

- **Skill:** requesting-code-review
- **Phạm vi:** Toàn bộ thay đổi FR-24 CSV import đã merge (PR 116-119, 121) và PR 120 Lighthouse CI trên `main`.
- **Base:** `b57cd59b871f5a7dfc9197f4f92d04532dd4836f` | **Head:** `2333c279179ebeaec4e520c14789869d505bd3d3`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-25 - Full code review FR-24 sau merge`.

## Phương pháp

- Đã load skill `requesting-code-review` và dùng template `code-reviewer.md` để dispatch 1 subagent reviewer (read-only).
- Reviewer tự đọc diff `b57cd59..2333c27`, đọc spec/plan/review trước đó và `AGENTS.md`.
- Không chạy lại lint/typecheck/test/build/E2E trong review này (read-only review); kết quả CI/PR là bằng chứng riêng.

## Phát hiện và quyết định

| # | Mức độ / file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| F1 | Important - `docs/reviews/2026-12-25-fr24-pr1-mutation-proof.md` (thiếu file) | Plan/spec FR-24 yêu cầu mutation proof cho từng PR module (PR 1 có 8 ca). Repo hiện chỉ có `docs/reviews/2026-12-25-fr24-pr2-mutation-proof.md`, `docs/reviews/2026-12-25-fr24-pr3-mutation-proof.md`, `docs/reviews/2026-12-25-fr24-pr4-mutation-proof.md`; không có file PR1. Ảnh hưởng: thiếu bằng chứng theo rule 7/2A/15 cho các guard parser (UTF-8 nghiêm ngặt, dấu phân cách, khoảng trống đáp án, `dap_an_dung` trỏ ô trống, điểm mặc định, nhãn chữ cái, giới hạn dòng, số dòng sau ô xuống dòng). | **Accepted (sửa trong PR follow-up FR-24 evidence)** - bổ sung file mutation proof PR1 với output đỏ/xanh và `EXIT=1`/`EXIT=0` cho 8 ca đã nêu trong plan; nếu không tái hiện được thì ghi rõ lý do và bằng chứng thay thế. |
| F2 | Important - `src/features/questions/lib/csv-import.ts:146-151` | Parse `Buffer.from('')` hoặc buffer chỉ có BOM/không có bản ghi header theo luồng hiện tại => trả lỗi `Thiếu cột bắt buộc: noi_dung.` (do `records.length === 0` bị coi là thiếu cột). Ảnh hưởng: file CSV rỗng/header-only (case đã chấp nhận ở review thiết kế finding 8) bị báo lỗi gây nhầm; lệch quyết định spec/review trước. | **Accepted (sửa trong PR follow-up FR-24 parser)** - xử lý file rỗng/BOM-only/header-only thành kết quả thành công rỗng (`rows: []`, `rowErrors: []`, `ignoredColumns: []`) theo quyết định đã chốt; thêm unit test. |
| F3 | Minor - `src/features/questions/components/CsvImportForm.tsx:46` | Mở trang `/teacher/questions/import` khi cấu hình `CSV_IMPORT_MAX_ROWS` khác 100 => UI vẫn hiển thị cứng "tối đa 100 dòng dữ liệu". Ảnh hưởng: thông tin giới hạn sai khi operator đổi env. | **Accepted (sửa trong PR follow-up FR-24 UI)** - hiển thị limit từ config/server hoặc đổi thành text không gắn số cố định. |
| F4 | Minor - `src/features/questions/components/CsvImportForm.tsx:99-110` | Import file có dòng trùng với câu đã có => báo cáo hiển thị `mã <id>` nhưng không có link tới câu hỏi. Ảnh hưởng: người dùng khó mở câu trùng để xử lý; lệch spec mục 8/D-24 ("kèm liên kết tới câu đã có"). | **Accepted (sửa trong PR follow-up FR-24 UI)** - render link `/teacher/questions/${existingQuestionId}` khi có `existingQuestionId`. |
| F5 | Minor - `src/features/questions/lib/csv-import.ts:138-143` | Ném lỗi parse CSV bất kỳ từ `csv-parse` đều bị map thành `Ngoặc kép không đóng.` Ảnh hưởng: thông điệp có thể sai với lỗi CSV khác (không phải ngoặc kép). | **Accepted (sửa trong PR follow-up FR-24 parser)** - chỉ map lỗi ngoặc kép/unterminated quote sang thông điệp hiện tại; lỗi parse khác dùng thông điệp chung "File CSV không hợp lệ." và giữ mức lỗi file. |

## Không đánh giá

- `src/features/questions/actions.ts:117-126` (`archiveQuestionAction` không revalidate trang chi tiết câu hỏi đã lưu trữ) - ngoài phạm vi diff FR-24, không đổi trong range này.
- PR 120 Lighthouse workflow chạy thực tế trên GitHub Actions runner - chỉ review diff, không có bằng chứng chạy CI local.
- PR body có đủ full output + `EXIT=` theo rule 7/12 - không kiểm chứng từ code trong working tree.
- Số liệu hiệu năng ngoài tài liệu FR-24 - không thuộc phạm vi.

## Đối chiếu checklist với bằng chứng

| Hạng mục | Bằng chứng | Kết quả |
|---|---|---|
| T-14 CSV injection chặn lúc import | `src/features/questions/lib/csv-import.ts:83-86,237-248`; test `src/features/questions/csv-import-action.integration.test.ts:307-324` | Pass (đọc code + test có trong repo) |
| Không dùng `createMany.skipDuplicates` PostgreSQL; upsert tag + dedupe `(questionId,tagId)` | `src/features/questions/actions.ts:291-322`; không thấy `skipDuplicates` trong `src/features/questions` | Pass (đọc code) |
| Số dòng thực từ raw bytes | `src/features/questions/lib/csv-import.ts:60-67,130-203`; parser unit test có case xuống dòng trong ô | Pass (đọc code + test có trong repo) |
| K8 teacher-only / 404 cho role khác | `src/app/(teacher)/teacher/questions/import/page.tsx:9`; `src/features/questions/actions.ts:146`; integration test 225-239 | Pass (đọc code + test có trong repo) |
| K1 không lộ đáp án đúng trong report/flow import | `src/features/shared/action-state.ts:1-12`; `src/features/questions/actions.ts:333-351`; E2E scan `e2e/csv-import.spec.ts:373-395` | Pass (đọc code + test có trong repo) |
| Full lint/typecheck/test/build/e2e của review này | Không chạy trong review read-only | Chưa kiểm chứng |

## Kết luận

- **Ready to merge?** With fixes (đã merge; cần follow-up).
- **Lý do:** FR-24 đáp ứng các guard an toàn chính (K8, T-14, không `skipDuplicates`, số dòng raw bytes, transaction/advisory lock, K1). Còn 2 vấn đề Important cần follow-up: thiếu bằng chứng mutation proof PR1 và hành vi file CSV rỗng lệch quyết định đã chốt.

## Giới hạn

- Không chạy lệnh kiểm chứng trong lượt review này.
- Không kiểm chứng CI runtime của PR 120 ngoài diff.
- Không xác minh nội dung PR body/history trên GitHub ngoài mã nguồn trong repo.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-25 - Full code review FR-24 sau merge`.
