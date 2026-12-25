# Code review — thiết kế import câu hỏi từ CSV (FR-24) (2026-12-25)

- **Skill:** requesting-code-review
- **Phạm vi:** Tài liệu thiết kế FR-24 "Import câu hỏi từ CSV" (file tạm `C:\Users\Hello\Desktop\w2`, 107 dòng) đối chiếu với AGENTS.md, REQUIREMENTS.md, SPEC.md, PERMISSIONS.md, SECURITY.md và code hiện tại dưới `src/features/questions/`.
- **Base:** b57cd59 | **Head:** b57cd59 (tài liệu còn ngoài repo, chưa commit)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục "2026-12-25 - Review thiết kế FR-24 import CSV".

## Phương pháp

Tự review độc lập; đã đọc toàn bộ nội dung tài liệu trên cùng với source thật liên quan: `AGENTS.md` (K1–K9, quy tắc 14 UTF-8, quy tắc 15 bug-hunt, quy tắc 4 và 10 về review/AI_LOG), `REQUIREMENTS.md` (FR-24 dòng 70, VR-01…VR-05), `SPEC.md` (dòng 37 nhóm Should của giáo viên, mục 9 ánh xạ K1–K8, D-1…D-23), `PERMISSIONS.md` (ma trận quyền, quy tắc 1, 4, 5), `SECURITY.md` (T-14 CSV injection, T-15 secret), `prisma/schema.prisma` (mô hình Question, QuestionOption, Tag, QuestionTag), `src/features/questions/actions.ts` + `queries.ts`, `src/features/shared/validation.ts` (questionSchema), `package.json` (chưa có dependency `csv-parse` và `fast-check`). Không có code triển khai FR-24 trong repo (grep `csv-parse` không có kết quả), do đó không có output test; phần code đánh giá là `chưa kiểm chứng`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · w2:L79 (mục "CSV injection") | T-14 trong SECURITY.md đã bắt kiểm soát CSV injection ở cấp import ("Bỏ tiền tố `=`, `+`, `-`, `@`", test import ô bắt đầu bằng `=`). Thiết kế bỏ kiểm soát lúc nhập, chỉ hẹn xử lý "khi sau này có xuất CSV". Dữ liệu nhập chứa công thức có thể bị thi hành khi tính năng xuất CSV/Excel sau này được xây dựng, và không có bằng chứng kiểm soát nào trong repo. | **Accepted (sửa trong PR 3):** thêm kiểm soát lúc nhập — từ chối hoặc làm sạch ô có giá trị sau khi trim bắt đầu bằng `=`, `+`, `-`, `@`, báo lỗi theo dòng, bổ sung test import ô bắt đầu bằng `=` theo T-14. Nếu chủ dự án chọn hoãn, phải ghi quyết định chấp nhận rủi ro vào tài liệu và tạo follow-up ticket. |
| 2 | Important · w2:L75 (mục 10 "Ghi dữ liệu theo lô") | `Prisma.createMany` với `skipDuplicates` chỉ được hỗ trợ trên MongoDB và SQL Server, không phải PostgreSQL; trên PostgreSQL sẽ ném lỗi khi chạy. Việc nhập lại file chứa tag đã tồn tại (ví dụ `toan`) sẽ làm thất bại toàn bộ hàng loạt nhập. | **Accepted (sửa trong PR 3):** thay `tag.createMany` + `skipDuplicates` bằng `tag.upsert` theo tag (giới hạn ≤ 5 tag × 100 dòng) hoặc `INSERT ... ON CONFLICT` qua `$queryRaw`; deduplicate cặp `(questionId, tagId)` trong bộ nhớ trước khi `questionTag.createMany`. |
| 3 | Important · w2:L46-51, L53-60 (mục 5 và 6) | `csv-parse` với `skip_empty_lines: true` và `relax_column_count: true`: chỉ số bản ghi (`info.index`) không khớp số dòng thực tế của file khi có dòng trống giữa các bản ghi hoặc ô nháy kép chứa dấu ngắt dòng (yêu cầu L60: "dòng đầu của bản ghi"). Báo sai số dòng vi phạm FR-24 ("dòng lỗi được báo kèm số dòng"). | **Accepted (sửa trong PR 1):** ánh xạ từng bản ghi sang số dòng thực (đếm ký tự ngắt dòng từ thô bytes cho đến đầu bản ghi) và kiểm thử với dòng trống và ô nháy kép nhiều dòng. |
| 4 | Minor · w2:L62-66 (mục 7 "Kiểm tra trùng") | Hai câu chỉ khác đáp án đúng vẫn bị coi là trùng và dòng sau bị bỏ qua lặng thời. Giáo viên nhập lại câu để sửa đáp án đúng sẽ bị chặn mà không phân biệt. Quyết định này mang từ hướng SVG cũ, cần xác nhận với chủ sản phẩm. | **Accepted (ghi nhận quyết định, có thể sửa trong PR 5):** giữ theo thiết kế nhưng ghi chú rõ trong `REQUIREMENTS.md`/`SPEC.md`; nếu chủ sản phẩm muốn khác, mở follow-up PR. |
| 5 | Minor · w2: (ngoài repo) | Tài liệu thiết kế cấp tính năng nằm ngoài repo (`C:\Users\Hello\Desktop\w2`), vi phạm AGENTS.md quy tắc 10 (nơi đặt tại `docs/superpowers/specs/`); chưa có mục AI_LOG.md cho review này. | **Accepted (sửa ngay):** di chuyển tài liệu vào repo dưới `docs/superpowers/specs/`, kế hoạch vào `docs/superpowers/plans/`, bổ sung mục AI_LOG.md kèm link file review. |
| 6 | Minor · w2:L68-70 (mục 8) | Giá trị env hợp lệ nhưng vượt giới hạn (ví dụ `CSV_IMPORT_MAX_BYTES=2000000` > 1 MB giới hạn body Server Action) không được xử lý rõ ràng; quy tắc chỉ nói "sai thì dùng mặc định". | **Accepted (sửa trong PR 3):** chặn trên ở 1 MB (giới hạn body Server Action) hoặc quay lại mặc định và ghi log. |
| 7 | Minor · w2:L47 (mục 5) | Nếu triển khai giải mã bytes bằng `TextDecoder` trước khi chuyển cho `csv-parse`, ký hiệu BOM (`U+FEFF`) còn lại làm cột đầu tiên của tiêu đề bị sai (ví dụ `\uFEFFnoi_dung`), dẫn từ chối sai file mẫu UTF-8 có BOM. | **Accepted (sửa trong PR 1):** truyền thô buffer cho `csv-parse` với `bom: true` hoặc bỏ BOM rõ ràng trước khi parse; kiểm thử với file mẫu có BOM. |
| 8 | Minor · w2:L77 (mục 11 "Báo cáo kết quả") | Chưa quy định hành vi với file chỉ có tiêu đề hoặc file rỗng (thành công nhập 0 câu hay lỗi). | **Accepted (sửa trong PR 1):** quy định rõ: file chỉ tiêu đề/rỗng → thành công, nhập 0 câu, báo cáo trống. |
| 9 | Minor · w2:L73 (mục 9 thứ tự phòng thủ) | Kiểm tra tên file `.csv` có thể bị phân biệt hoa thường và từ chối `.CSV`. | **Accepted (sửa trong PR 1):** chấp nhận `.csv` không phân biệt hoa thường. |

## Không đánh giá

- K2–K7 (thời gian, trạng thái lượt làm, chấm điểm): không liên quan vì FR-24 không đụng đến lượt làm bài; không đánh giá.
- K9 (đề ẩn): không liên quan, import không phải bề mặt đọc/ghi lượt làm; không đánh giá.
- Code triển khai: chưa có code, chỉ review tài liệu thiết kế; không có output test để gán `EXIT=`.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| AGENTS quy tắc 4: file review có `file:line`, mức độ, cách tái hiện, quyết định rõ ràng | File review này | có bằng chứng (tài liệu thiết kế) |
| AGENTS quy tắc 10: thiết kế cấp tính năng trong `docs/superpowers/specs/` | Tài liệu hiện ngoài repo | chưa đạt — cần di chuyển vào repo |
| FR-24 REQUIREMENTS.md L70: dòng lỗi báo kèm số dòng | Thiết kế mục 6 | có ý định, chưa kiểm chứng code |
| SECURITY.md T-14: kiểm soát CSV injection lúc import | Thiết kế mục "CSV injection" | chưa đạt — kiểm soát bị hoãn |

## Output kiểm chứng

Không có output lệnh vì tài liệu chưa nằm trong repo và chưa có code triển khai. Ghi `chưa kiểm chứng` cho toàn bộ khái niệm code; kiểm chứng sẽ được ghi lại trong từng PR (PR 1–5) với `EXIT=` theo AGENTS.md quy tắc 7 và 12.

## Giới hạn

- Review chỉ dựa trên nội dung tài liệu được cung cấp, chưa xem code triển khai (chưa có).
- Các tham chiếu dòng (`w2:Ln`) là ước tính dựa trên nội dung 107 dòng của tài liệu.

Link entry AI_LOG: `AI_LOG.md` mục "2026-12-25 - Review thiết kế FR-24 import CSV".
