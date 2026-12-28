# FR-24: Import câu hỏi từ CSV — thiết kế

> Ngày: 2026-12-25. Thay thiết kế SVG trước đó (file tạm `C:\Users\Hello\Desktop\w2`, đã review qua skill `requesting-code-review`, lưu tại `docs/reviews/2026-12-25-requesting-code-review.md`).

## Phạm vi và nguồn yêu cầu

FR-24 (Should, `REQUIREMENTS.md` dòng 70): đầu vào là tệp CSV, người dùng là giáo viên đã đăng nhập, dòng hợp lệ tạo câu hỏi, dòng lỗi được báo kèm số dòng và không lưu. `SPEC.md` dòng 37 xếp import CSV vào nhóm Should của giáo viên. Thống kê từng câu (FR-25) làm sau.

## Định dạng cột (đã chốt)

File CSV mã hóa UTF-8, dòng đầu là tiêu đề, mỗi dòng sau là một câu hỏi. Thứ tự cột tùy ý; tên cột không phân biệt hoa thường.

| Cột | Bắt buộc | Nội dung |
|---|---|---|
| `noi_dung` | Có | Nội dung câu hỏi, tối đa 2000 ký tự |
| `dap_an_1`, `dap_an_2` | Có | Hai đáp án đầu, mỗi đáp án tối đa 500 ký tự |
| `dap_an_3` đến `dap_an_6` | Không | Đáp án thêm; điền liên tiếp, không bỏ trống ở giữa |
| `dap_an_dung` | Có | Số thứ tự các đáp án đúng, cách nhau bằng dấu gạch đứng |
| `diem` | Không | Số nguyên từ 1 đến 100; để trống thì là 1 |
| `the` | Không | Tối đa 5 tag, cách nhau bằng dấu gạch đứng; tự chuyển thành chữ thường, mỗi tag tối đa 30 ký tự |

Loại câu hỏi suy ra từ số đáp án đúng: một đáp án đúng là `SINGLE`, từ hai trở lên là `MULTI`; không có cột loại. Số trong `dap_an_dung` là vị trí cột đáp án trong file (đáp án 1 là cột `dap_an_1`), không phải nhãn chữ cái. Học viên luôn thấy đáp án theo thứ tự xáo trộn, nên file không dùng A, B, C, D.

Ví dụ hai câu hỏi:

```text
noi_dung,diem,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung,the
Thủ đô của Việt Nam là gì?,2,Hà Nội,Huế,Đà Nẵng,,1,dia-ly
Chọn các số nguyên tố.,,2,4,7,9,1|3,toan|so-hoc
```

File mẫu tải về: `public/templates/mau-nhap-cau-hoi.csv` (UTF-8+BOM để Excel hiển thị đúng tiếng Việt).

## Ràng buộc

1. **Dữ liệu lưu vẫn là văn bản theo `questionSchema` hiện có:** nội dung tối đa 2000 ký tự, 2 đến 6 đáp án tối đa 500 ký tự, không trùng đáp án (không phân biệt hoa thường), điểm 1 đến 100, tối đa 5 tag không trùng. Parser chỉ ánh xạ cột CSV sang đầu vào của `questionSchema` và gọi `questionSchema.safeParse` cho từng dòng; không lặp lại các giới hạn 2000/500 ký tự, 2–6 đáp án, điểm 1–100 hay tag trong parser. Action kiểm tra lại từng dòng nháp bằng `questionSchema` ngay trước khi ghi, cùng nguồn luật với form sửa câu thủ công trên trình duyệt. Không đổi cơ sở dữ liệu, `AttemptQuestion`, DTO lượt làm bài hay K1; không có migration. Thứ tự đáp án lưu là thứ tự cột.
2. **Quyền:** chỉ vai trò `TEACHER` gọi được; Admin và học viên nhận 404 (K8). Câu tạo ra có `authorId` là giáo viên đang đăng nhập.
3. **Một action, không có bước xem lại.** `importQuestionsFromCsvAction` đọc file, kiểm tra từng dòng, lưu các dòng hợp lệ và trả báo cáo, đúng FR-24. Hộp chọn “Chỉ kiểm tra, chưa lưu” chạy cùng đường nhưng không ghi gì và trả cùng báo cáo. Dry-run vẫn vào transaction và lấy cùng advisory lock với nhập thật để kết quả kiểm tra trùng được tuần tự hóa, khớp với báo cáo của một lần nhập thật tại cùng thời điểm; dry-run không ghi dữ liệu. Quyết định này thay thế mô tả “danh sách xem lại / ô chọn bị khóa” trong phác thảo SVG trước đó (đợt 7, F5): CSV đã có cấu trúc cột chặt, báo lỗi theo số dòng và chế độ chỉ kiểm tra; vì không có bước xem lại nên không có ô chọn từng dòng để khóa/bỏ khóa.
4. **Lỗi mức file làm từ chối cả file** (không lưu gì): vượt kích thước hoặc số dòng, không phải UTF-8, không nhận ra dấu phân cách, thiếu cột bắt buộc, tiêu đề trùng, ngoặc kép không đóng. **Lỗi mức dòng chỉ làm bỏ qua dòng đó**; các dòng hợp lệ vẫn được lưu.
5. **CSV injection (T-14 SECURITY.md):** mọi ô có giá trị sau khi trim bắt đầu bằng `=`, `+`, `-`, `@` bị từ chối ở cấp import, báo lỗi theo dòng; với cột `the`, từng tag sau khi tách bằng dấu gạch đứng cũng được kiểm tra cùng các ký tự này. Form tạo/sửa câu thủ công không chặn các ký tự này để giữ nội dung toán hợp lệ như `-1`, `+5`, `= 0`; biên xuất CSV tương lai dùng thư viện dùng chung `src/features/questions/lib/csv-safety.ts` (`isCsvFormula`, `serializeCsvCell`/`serializeCsv` thêm tiền tố `'` trước ô nguy hiểm và quote theo RFC 4180). Repo chưa có chức năng xuất CSV/Excel nên không thêm UI/route/action xuất file; serializer chỉ là thư viện thuần có unit test, sẵn sàng khi bổ sung xuất file.
6. **Mã hóa và cấu trúc file:**
   - Giải mã UTF-8 nghiêm ngặt (có hoặc không BOM). Byte không hợp lệ thì từ chối kèm hướng dẫn lưu bằng “CSV UTF-8”.
   - Dấu phân cách là dấu phẩy hoặc dấu chấm phẩy, xác định một lần bằng cách phân tích dòng tiêu đề với cả hai dấu (dữ liệu đã parse, xử lý ngoặc kép viết đôi và xuống dòng trong ô) rồi chọn dấu khớp nhiều cột đã biết nhất (chấp nhận `.csv` không phân biệt hoa thường).
   - Quy tắc ngoặc kép theo RFC 4180: dấu phẩy, ngoặc kép (viết đôi) và xuống dòng được phép trong ô đặt trong ngoặc kép; CRLF và LF đều được.
   - Dòng trống và dòng mà mọi ô đều rỗng bị bỏ qua, không phải lỗi.
   - Tên cột không phân biệt hoa thường, bỏ khoảng trắng hai đầu; cột lạ bị bỏ qua và được liệt kê trong báo cáo.
7. **Quy tắc theo dòng**, mỗi dòng độc lập và báo đủ mọi lỗi của dòng đó:
   - Dòng có số ô khác số cột của tiêu đề là lỗi.
   - Đáp án điền liên tiếp; ô đáp án trống rồi đến ô có nội dung là lỗi.
   - `dap_an_dung` gồm các số nguyên từ 1 đến 6, không trùng, mỗi số trỏ tới một đáp án có nội dung; thiếu hoặc sai là lỗi.
   - Điểm để trống là 1; có thì phải là số nguyên từ 1 đến 100.
   - Đáp án bắt đầu bằng nhãn chữ cái như `A.`, `B)`, `C:` bị từ chối kèm lời nhắc bỏ nhãn.
   - Mọi giới hạn còn lại do `questionSchema` kiểm tra, không viết luật thứ hai. Mỗi dòng nháp phải qua `questionSchema.safeParse` trước khi ghi.
   - Lỗi báo số dòng thực trong file (dòng tiêu đề là dòng 1; với ô có xuống dòng là dòng đầu của bản ghi), tên cột và thông điệp tiếng Việt.
8. **Kiểm tra trùng:**
   - Hai câu trùng khi nội dung và tập đáp án giống nhau sau khi chuẩn hóa: đưa Unicode về một dạng, bỏ khoảng trắng thừa, không phân biệt hoa thường. Thứ tự đáp án và đáp án đúng không tham gia so sánh, nên hai câu chỉ khác đáp án đúng vẫn là trùng.
   - Phạm vi: trong cùng file (dòng sau trùng dòng trước thì bị bỏ qua, báo “Trùng với dòng n”) và với các câu hỏi chưa lưu trữ của chính giáo viên (kèm liên kết tới câu đã có). Câu đã lưu trữ không tính. Không bao giờ so với giáo viên khác (K8).
   - Câu trùng chỉ bị bỏ qua, không làm hỏng lần nhập. Máy chủ tự kiểm tra trong transaction nhập, không tin cờ nào do trình duyệt gửi.
9. **Giới hạn cấu hình qua biến môi trường:** `CSV_IMPORT_MAX_BYTES` (mặc định 500 KB, tức 512000 byte) và `CSV_IMPORT_MAX_ROWS` (mặc định 100 dòng dữ liệu), khai báo trong `.env.example`. Đọc và kiểm tra một lần ở tầng cấu hình dùng chung: số nguyên dương, chặn trên hợp lý (byte không vượt 1 MB, giới hạn body mặc định của Server Action). Sai thì dùng mặc định và ghi log cấu hình chỉ gồm tên biến và giá trị mặc định, không ghi giá trị biến môi trường thô. Hàm phân tích nhận giới hạn qua tham số.
10. **Thư viện: `csv-parse`** (API đồng bộ `csv-parse/sync`, đúng RFC 4180, JavaScript thuần chạy được trên Vercel serverless). Cấu hình: `delimiter` lấy từ bước nhận dấu phân cách, `relax_column_count: true`, `info: true`, `skip_empty_lines: false` (dòng trống và dòng toàn ô rỗng được bỏ qua ở bước duyệt bản ghi để giữ số dòng thực), `max_record_size` để chặn một bản ghi quá lớn. Header có số cột vượt giới hạn cấu hình nội bộ (chống lạm dụng) bị từ chối ở mức file; trong giới hạn đó, cột lạ vẫn bị bỏ qua và được liệt kê trong báo cáo (ràng buộc 6). BOM UTF-8 được xử lý tường minh bằng `TextDecoder` và cắt khỏi buffer trước khi parse; không dùng tùy chọn `bom`. Ghim phiên bản chính xác và chạy `npm audit`.
11. **Thứ tự phòng thủ:** (1) `file.size` trước khi đọc; (2) tên file `.csv`, bỏ qua MIME type; (3) giải mã UTF-8 nghiêm ngặt; (4) xác định dấu phân cách và kiểm tra tiêu đề; (5) phân tích và đếm số dòng so với giới hạn; (6) kiểm tra từng dòng.
12. **Ghi dữ liệu theo lô:** lưu bằng vài truy vấn gộp (`question.createMany` với id tạo sẵn ở phía ứng dụng, `questionOption.createMany`, tag bằng `tag.upsert` — **không dùng `createMany.skipDuplicates` vì PostgreSQL không hỗ trợ** — rồi đọc lại, `questionTag.createMany`); deduplicate cặp `(questionId, tagId)` trong bộ nhớ trước khi ghi. Đặt rõ `maxWait` và `timeout` cho transaction tương tác (production đã gặp P2028). Prisma không ngắt câu SQL đang chờ `pg_advisory_xact_lock` khi hết `timeout` giao dịch (chỉ báo hết hạn ở thao tác kế tiếp sau khi khóa được nhả, hoặc chờ mãi nếu khóa không nhả), nên transaction đặt `set_config('lock_timeout', '<timeout>ms', true)` trước khi lấy khóa để PostgreSQL hủy câu chờ khóa (`55P03`). Khi advisory lock hoặc transaction bị từ chối do chờ quá thời gian, action trả thông báo tiếng Việt `Đang có lần nhập khác chạy, hãy thử lại sau ít giây`; integration test giữ advisory lock thật trên kết nối khác kiểm chứng nhánh này. Lỗi ghi khác vẫn ném lại để transaction rollback và không che lỗi.
13. **Báo cáo kết quả** trả về giáo viên: số dòng đã nhập, số dòng bỏ qua vì trùng (kèm dòng đầu hoặc liên kết tới câu đã có), danh sách lỗi (dòng, cột, thông điệp; hiển thị 50 lỗi đầu và ghi “và n lỗi khác”), và các cột bị bỏ qua. Không ghi nội dung file hay đáp án vào log, không đưa vào DTO của học viên (K1); báo cáo không lặp lại nội dung câu hỏi.
14. **Số dòng thực:** mỗi bản ghi được ánh xạ đến số dòng thực trong file (đếm ký tự newline từ bytes thô cho đến đầu bản ghi), bao gồm dòng trống giữa các bản ghi và ô có xuống dòng. Bộ đếm newline quét một lượt tăng dần theo offset, không quét lại từ đầu file cho từng bản ghi; khi số dòng dữ liệu vượt `maxRows` thì dừng ngay và trả lỗi mức file.

## Kế hoạch (5 PR, theo quy tắc kiểm thử 2A)

Mỗi PR dưới 400 dòng diff và có mutation proof ngay trong PR của module đó: lần đỏ (`EXIT=1`) và lần xanh sau khi hoàn nguyên (`EXIT=0`) được dán vào file review của PR trong repo.

1. **PR 1 - Parser và bảng unit:** `csv-parse`, `src/features/questions/lib/csv-import.ts` với `parseQuestionCsv(bytes, limits)`. Unit test bảng theo ràng buộc 5–8, 11–14. Mutation proof: bỏ UTF-8 nghiêm ngặt, bỏ nhận dấu chấm phẩy, bỏ kiểm tra khoảng trống giữa các đáp án, bỏ kiểm tra `dap_an_dung` trỏ tới đáp án trống, đổi điểm mặc định từ 1 sang 0, bỏ từ chối nhãn chữ cái, bỏ giới hạn số dòng, báo sai số dòng sau ô có xuống dòng.
2. **PR 2 - Trùng và property test:** `src/features/questions/lib/question-duplicates.ts` với `duplicateKey(draft)` và `findDuplicateGroups(rows)`. Đưa `fast-check` lần đầu, seed cố định. Property test trùng và parser khứ hồi. Mutation proof: bỏ chuẩn hóa Unicode, bỏ sắp xếp đáp án trong khóa, bỏ xử lý ngoặc kép viết đôi.
3. **PR 3 - Cấu hình, action và integration test:** biến môi trường trong `.env.example`, hàm đọc cấu hình dùng chung, `importQuestionsFromCsvAction`. Integration test quyền, dữ liệu, theo dòng, chỉ kiểm tra, tải lại, trùng, nguyên tử, hiệu năng, nhập đồng thời (không sleep, dùng `pg_advisory_xact_lock` + `pg_stat_activity`, chạy 3 lần), chấm điểm, snapshot `ActionState`. Mutation proof: bỏ điều kiện `authorId`, bỏ khóa tư vấn, bỏ loại câu trùng ở máy chủ, bỏ transaction, để cờ chỉ kiểm tra vẫn ghi dữ liệu.
4. **PR 4 - Giao diện, file mẫu và E2E:** nút “Nhập từ CSV” ở `/teacher/questions` dẫn `/teacher/questions/import`, ô chọn file, ô “Chỉ kiểm tra, chưa lưu”, liên kết tải mẫu. E2E trên production build: tải file mẫu, nhập, tải lại bị bỏ qua vì trùng, dấu chấm phẩy, Windows-1258, K1 không lộ đáp án. Axe, bàn phím, 360px. Mutation proof: bỏ nhãn ô chọn file, bỏ vùng `role="alert"` lỗi mức file.
5. **PR 5 - Tài liệu:** chốt định dạng cột trong `REQUIREMENTS.md` dòng 70, thêm quyết định vào `SPEC.md`, thêm hàng “Import câu hỏi từ CSV” vào `PERMISSIONS.md` (Admin Không, Giáo viên Có, Học viên Không), cập nhật `HANDOVER.md` (FR-24) và `.env.example`, thêm hướng dẫn vào `HUONG_DAN_VAN_HANH.md`.

## Câu hỏi đã xác nhận

- CSV injection được kiểm soát lúc import (không hoãn đến khi xuất).
- Thay `createMany.skipDuplicates` (không hỗ trợ PostgreSQL) bằng `tag.upsert` / `ON CONFLICT`, đổi tên phương pháp xử lý tag cho phù hợp.
- Số dòng báo lỗi là số dòng thực từ bytes thô.

## Giới hạn

- Đã triển khai parser, xử lý trùng, action, giao diện và E2E; kiểm chứng được ghi trong từng PR với `EXIT=` theo AGENTS.md quy tắc 7 và 12.
- Kiểm soát CSV injection khi nhập áp dụng cho đường import CSV (đầu ô và từng tag). Form tạo/sửa câu thủ công cố ý không chặn tiền tố `=`, `+`, `-`, `@` để giữ nội dung toán hợp lệ; biên xuất CSV tương lai có thư viện dùng chung `csv-safety.ts` để thêm tiền tố `'` trước ô nguy hiểm, nhưng repo chưa có chức năng xuất CSV/Excel nên chưa có bề mặt xuất nào dùng serializer.

---

