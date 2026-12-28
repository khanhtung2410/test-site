# CSV injection và test timeout khóa thật — thiết kế

> Ngày: 2026-12-28. Tiếp nối PR #123 sau các phát hiện FR-24 A1-A5. Người dùng đã duyệt hướng làm: thêm test timeout khóa thật cho A4 và xử lý CSV injection cho form thủ công bằng an toàn hóa lúc xuất, **không** thêm chức năng xuất CSV.

## Ý định và lý do

Hai hạn chế còn lại của PR #123 được ghi trung thực trong `AI_LOG.md`:

1. A4 mới có test mock `$transaction` ném `P2028` và `P2010` bọc `40P01`/`55P03`; chưa chứng minh transaction thật bị khóa advisory quá `timeout: 15_000` sinh lỗi Prisma thật rồi được action ánh xạ thành thông báo tiếng Việt.
2. Form tạo/sửa câu thủ công chấp nhận nội dung bắt đầu bằng `=`, `+`, `-`, `@`; nếu sau này xuất CSV/Excel nguyên trạng thì có nguy cơ CSV injection. Repo chưa có chức năng xuất CSV/Excel.

## Mục tiêu

- Có integration test dùng PostgreSQL thật, giữ đúng advisory lock của import trên một kết nối khác, gọi `importQuestionsFromCsvAction`, chờ hết giới hạn chờ khóa thật và xác nhận:
  - kết quả `ok: false`, đúng thông báo `Đang có lần nhập khác chạy, hãy thử lại sau ít giây`, `fieldErrors` rỗng;
  - không có câu hỏi nào được ghi;
  - thời gian chờ chứng minh action thực sự bị khóa tới timeout, không phải lỗi giả lập.
- Sửa lỗi phát hiện trong lúc làm test: Prisma không ngắt câu SQL đang chờ `pg_advisory_xact_lock` khi hết `timeout` của interactive transaction (nó chỉ báo giao dịch hết hạn ở thao tác kế tiếp sau khi khóa được nhả, hoặc chờ mãi nếu khóa không nhả). Transaction import đặt `lock_timeout` cục bộ của PostgreSQL bằng đúng `timeout` giao dịch (15 giây) trước khi lấy advisory lock để PostgreSQL chủ động hủy câu chờ khóa với SQLSTATE `55P03`; action đã có nhánh ánh xạ `55P03` thành thông báo bận. Không đổi `maxWait: 10_000`/`timeout: 15_000` và không thêm biến môi trường.
- Tách quy tắc nhận diện ô công thức và bộ ghi CSV an toàn thành thư viện thuần dùng chung:
  - parser import dùng chung hàm nhận diện, hành vi import giữ nguyên;
  - có hàm ghi CSV RFC 4180 tự tiền tố `'` vào ô nguy hiểm để vô hiệu hóa công thức, kèm unit test, sẵn sàng cho lần bổ sung chức năng xuất sau này.
- Cập nhật tài liệu (`SECURITY.md` T-14, `SPEC.md` D-24, `REQUIREMENTS.md` FR-24, spec FR-24, `AI_LOG.md`) đúng trạng thái hiện tại.

## Không thuộc phạm vi

- Không thêm chức năng xuất CSV/Excel: không thêm route, Server Action, nút giao diện, file tải xuống hay E2E xuất file.
- Không chặn `=`, `+`, `-`, `@` ở form thủ công và không sửa `questionSchema` cho nội dung câu hỏi/đáp án, vì sẽ từ chối nội dung toán học hợp lệ như `-1`, `+5`, `= 0`.
- Không thay đổi `timeout`/`maxWait` của transaction import, không thêm biến môi trường cấu hình timeout.
- Không đổi schema cơ sở dữ liệu, DTO lượt làm bài, K1 hay luồng import hiện có.

## Phương án đã cân nhắc

1. **Chặn tuyệt đối trong `questionSchema`:** đóng được form thủ công ngay nhưng từ chối nội dung toán học hợp lệ và biến một luật chống injection lúc xuất thành hạn chế nhập liệu. Không chọn.
2. **Làm timeout cấu hình được qua env để test chạy nhanh:** thêm bề mặt cấu hình và không chứng minh mặc định 15 giây thật. Không chọn.
3. **Đã chọn:** test khóa thật chờ đúng 15 giây; đặt `lock_timeout` cục bộ bằng `timeout` giao dịch để PostgreSQL hủy câu chờ khóa thật (`55P03`), giữ nguyên `maxWait: 10_000`/`timeout: 15_000`; an toàn hóa ở biên xuất bằng thư viện thuần dùng chung; form thủ công giữ nội dung hợp lệ, parser import dùng chung hàm nhận diện. Chức năng xuất CSV không được thêm trong PR này.

## Thiết kế

### 1. Test timeout khóa thật

Thêm test vào `src/features/questions/csv-import-action.integration.test.ts`:

- Mở `pg.Client` thứ nhất (`blocker`) và `pg.Client` thứ hai (`observer`) tới `DATABASE_URL`.
- `blocker` chạy `BEGIN` rồi `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))` với khóa `csv-import:${teacherId}` giống action.
- Gọi `importQuestionsFromCsvAction` với một dòng hợp lệ; dùng `waitForLockWait(observer, '%pg_advisory_xact_lock%hashtextextended%')` để chắc chắn action đang chờ khóa trước khi tính giờ.
- Transaction import chạy `SELECT set_config('lock_timeout', '<timeout>ms', true)` trước khi lấy advisory lock. Sau khoảng 15 giây PostgreSQL trả `55P03`, Prisma bọc thành `P2010` với `meta.driverAdapterError.cause.originalCode = '55P03'`, action trả thông báo bận và không ghi câu nào; test xác nhận kết quả, không ghi câu hỏi, thời gian trôi qua tối thiểu 14 giây (biên chống flake, vẫn đủ phân biệt với đường không bị khóa).
- Đã kiểm chứng khi chưa đặt `lock_timeout`: Prisma chờ khóa quá 30 giây và test timeout, chứng minh không có giới hạn chờ khóa thật nếu chỉ dựa vào `timeout` giao dịch.
- Trong `finally`: `ROLLBACK`/đóng `blocker`, đóng `observer`, dọn promise action nếu còn. Test đặt timeout 30 giây.
- Không mock `$transaction` trong test này; các test mock cũ vẫn giữ để kiểm tra các nhánh mã lỗi khác.

### 2. Thư viện CSV an toàn dùng chung

Tạo `src/features/questions/lib/csv-safety.ts`:

- `isCsvFormula(value: string): boolean`: trim giá trị, trả `true` nếu ký tự đầu là một trong `=`, `+`, `-`, `@` (cùng quy tắc hiện tại của parser import).
- `serializeCsvCell(value: string): string`: nếu `isCsvFormula(value)` thì thêm tiền tố `'`; sau đó bọc trong ngoặc kép và nhân đôi `"` khi giá trị chứa dấu phẩy, ngoặc kép, `\r` hoặc `\n` theo RFC 4180.
- `serializeCsvRow(values: readonly string[]): string`: nối các ô bằng dấu phẩy.
- `serializeCsv(rows: readonly (readonly string[])[]): string`: nối các dòng bằng `\r\n` và kết thúc bằng `\r\n`.
- `csv-import.ts` dùng `isCsvFormula` thay cho `isCsvInjection` cục bộ; không thay đổi thông điệp hay hành vi import.

Unit test `src/features/questions/lib/csv-safety.unit.test.ts`:

- Nhận diện đúng `=CMD()`, `+SUM(1)`, `-1+1`, `@evil`, kể cả có khoảng trắng đầu; không nhận nhầm chuỗi rỗng, chữ thường hay số dương.
- Ô nguy hiểm được thêm `'` trước khi quote; ô thường giữ nguyên; dấu phẩy, ngoặc kép, xuống dòng được quote/escape đúng RFC 4180.
- Dùng `csv-parse` đọc lại output của `serializeCsv` để chứng minh dữ liệu parse lại được, ô nguy hiểm có tiền tố `'`, và chuỗi an toàn khứ hồi nguyên vẹn.

### 3. Tài liệu

- `docs/SECURITY.md` T-14: nêu import từ chối đầu ô/từng tag; form thủ công giữ nội dung hợp lệ và biên xuất dùng `serializeCsv` an toàn hóa; chưa có chức năng xuất CSV/Excel nên không thêm bề mặt xuất trong PR này.
- `docs/SPEC.md` D-24 và `docs/REQUIREMENTS.md` FR-24: cập nhật câu về phạm vi CSV injection và helper xuất an toàn; vẫn khẳng định không có chức năng xuất CSV.
- `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md`: cập nhật ràng buộc 5 và mục Giới hạn.
- `AI_LOG.md`: thêm mục mới với prompt nguyên văn, việc đã làm, kiểm chứng đầy đủ, **AI sai ở đâu**, hạn chế.

## Kiểm chứng

- Test đỏ trước khi thêm thư viện (`csv-safety.unit.test.ts` thiếu module, `EXIT=1`); test khóa thật đỏ khi tạm đổi khóa import (không thấy phiên chờ khóa, `EXIT=1`) và đỏ khi chưa có `lock_timeout` (test timeout 30 giây vì Prisma chờ khóa mãi, `EXIT=1`); sau khi thêm `lock_timeout` test xanh, `EXIT=0`.
- Chạy unit test mới và integration test `csv-import-action.integration.test.ts` (gồm test khóa thật) cùng toàn bộ bộ kiểm tra sạch theo `docs/CONTRIBUTING.md`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`; `npm run test:e2e` khi hành vi người dùng đổi (dự kiến không đổi, nhưng chạy lại trước khi cập nhật PR #123).
- Ghi output UTF-8 kèm `EXIT=` bằng Node `spawnSync` và dán đầy đủ vào body PR #123; cập nhật `AI_LOG.md` trước khi commit.
