# FR-24: Import câu hỏi từ CSV — kế hoạch chi tiết

> Ngày: 2026-12-25. Nhánh: `feat/fr24-csv-import`. Base commit: `bd1c190` (spec đã commit). Spec: `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md`.

## Mục tiêu chung

Triển khai FR-24 (Should, `REQUIREMENTS.md` dòng 70): giáo viên import câu hỏi từ file CSV, dòng hợp lệ tạo câu hỏi, dòng lỗi báo kèm số dòng và không lưu. Chia thành 5 PR, mỗi PR dưới 400 dòng diff và có mutation proof ngay trong PR (lần đỏ `EXIT=1` và lần xanh `EXIT=0` sau khi hoàn nguyên, dán vào file review PR trong repo).

## Quy tắc kiểm thử 2A (áp dụng cho mọi PR)

- E2E (production build) và integration (PostgreSQL thật `exam_test`/`exam_e2e`) trước, unit sau.
- Unit chỉ cho hàm thuần (parser, duplicateKey, config validation).
- Không dùng `vitest -u`, không cập nhật snapshot hiện có; snapshot đỏ là blocker.
- Không tăng timeout để che race; sửa thứ tự (khóa dòng hoặc barrier) hoặc ghi flake làm finding.
- Mọi kết luận "pass" phải kèm output `EXIT=` bằng Node `spawnSync` UTF-8 với `NO_COLOR=1`.
- TDD: red-test commit trước production-fix commit, riêng cho K2–K7 khi áp dụng.

## PR 1 — Parser và bảng unit (đầu tiên)

**Mục tiêu:** Thêm `csv-parse` (ghim phiên bản), viết `src/features/questions/lib/csv-import.ts` với `parseQuestionCsv(bytes, limits)` trả về lỗi mức file hoặc `{ rows, ignoredColumns }`. Chỉ unit test theo bảng, chưa có property test.

**Files:**
- Thêm: `src/features/questions/lib/csv-import.ts`
- Thêm: `src/features/questions/lib/csv-import.unit.test.ts` (project `unit`)
- Sửa: `package.json` (thêm dependency `csv-parse`, ghim phiên bản)

**Các bước (checkbox):**

- [ ] **Step 1: Viết unit test đỏ cho parser (bảng ca)**
  - Ca: file có/không có BOM; CRLF và LF; dấu phẩy và dấu chấm phẩy; thứ tự cột khác; tên cột hoa thường; cột lạ; thiếu cột bắt buộc; tiêu đề trùng; byte Windows-1258 (không phải UTF-8); ngoặc kép không đóng; vượt kích thước và vượt số dòng bằng giới hạn nhỏ truyền qua tham số.
  - Ca ngoặc kép: dấu phẩy trong ô, ngoặc kép viết đôi, xuống dòng trong ô mà số dòng báo cho các dòng sau vẫn đúng; dòng trống và dòng toàn ô rỗng bị bỏ qua.
  - Ca theo dòng: một đáp án đúng ra `SINGLE`, hai trở lên ra `MULTI`; `dap_an_dung` là `1`, `1|3`, `0`, `7`, `a`, `1|1`, trỏ tới ô trống, hoặc để trống; đáp án có khoảng trống ở giữa; nhãn `A.`, `B)`, `C:`; điểm trống, 0, 101, `abc`, `2.5`; nội dung 2000 và 2001 ký tự; đáp án 500 và 501 ký tự; 5 và 6 tag, tag trùng, tag viết hoa; hai đáp án trùng; dòng thừa hoặc thiếu ô; một file 5 dòng có 2 dòng lỗi cho đúng 3 dòng hợp lệ và 2 lỗi với số dòng đúng.
  - Mỗi ca lỗi kiểm tra đúng thông điệp trong spec.

- [ ] **Step 2: Chạy test để thấy đỏ**
  - `npx vitest run --project unit src/features/questions/lib/csv-import.unit.test.ts` → EXPECT FAIL vì module chưa tồn tại.

- [ ] **Step 3: Viết parser tối thiểu**
  - `parseQuestionCsv(bytes, limits)`: kiểm tra `file.size` (bước 1), tên file `.csv` (bước 2), giải mã UTF-8 nghiêm ngặt (bước 3), xác định dấu phân cách và kiểm tra tiêu đề (bước 4), phân tích bằng `csv-parse/sync` với `delimiter` đã xác định, `skip_empty_lines: false`, `relax_column_count: true`, `info: true` (bước 5), bỏ BOM UTF-8 tường minh trước khi parse, đếm số dòng tăng dần một lượt và dừng sớm khi vượt giới hạn (bước 5), kiểm tra từng dòng qua `questionSchema` (bước 6).
  - Trả về `{ ok: true, rows, ignoredColumns }` hoặc `{ ok: false, errors }`.

- [ ] **Step 4: Chạy test để thấy xanh**
  - `npx vitest run --project unit src/features/questions/lib/csv-import.unit.test.ts` → EXPECT PASS toàn bộ.

- [ ] **Step 5: Commit**
  - `git add src/features/questions/lib/csv-import.ts src/features/questions/lib/csv-import.unit.test.ts package.json`
  - `git commit -m "feat(questions): add CSV import parser"`

- [ ] **Step 6: Mutation proof (PR 1)**
  - Với từng mutation dưới đây: áp dụng, chạy test mục tiêu (kỳ vọng `EXIT=1` và đúng test nêu đỏ), hoàn nguyên bằng `git checkout -- <file>`, chạy lại (kỳ vọng `EXIT=0`). Ghi output đỏ/xanh vào file review mutation-proof của PR trong repo (commit chứa thay đổi, lệnh, EXIT đỏ/xanh, đường dẫn test).
  - (a) Bỏ giải mã UTF-8 nghiêm ngặt.
  - (b) Bỏ nhận dấu chấm phẩy.
  - (c) Bỏ kiểm tra khoảng trống giữa các đáp án.
  - (d) Bỏ kiểm tra `dap_an_dung` trỏ tới đáp án trống.
  - (e) Đổi điểm mặc định từ 1 sang 0.
  - (f) Bỏ từ chối nhãn chữ cái.
  - (g) Bỏ giới hạn số dòng.
  - (h) Báo sai số dòng sau ô có xuống dòng.

**Ký vọng:** Tất cả mutation đỏ `EXIT=1` rồi xanh `EXIT=0`, khôi phục đúng.

## PR 2 — Trùng và property test

**Mục tiêu:** `src/features/questions/lib/question-duplicates.ts` với `duplicateKey(draft)` và `findDuplicateGroups(rows)`. Đưa `fast-check` lần đầu, seed cố định.

**Files:**
- Thêm: `src/features/questions/lib/question-duplicates.ts`
- Thêm: `src/features/questions/lib/question-duplicates.unit.test.ts`
- Sửa: `package.json` (thêm `fast-check`)

**Các bước:**

- [ ] **Step 1: Viết unit test đỏ cho `question-duplicates`**
  - Bảng trùng: hoa thường khác nhau, khoảng trắng thừa, chữ có dấu dựng sẵn so với tổ hợp, cùng nội dung nhưng khác một đáp án (không trùng), cùng nội dung và đáp án nhưng khác đáp án đúng (vẫn trùng), cùng đáp án khác thứ tự (trùng).
  - Property test trùng: chuẩn hóa là lũy đẳng; khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode.
  - Property test parser khứ hồi: sinh ngẫu nhiên các câu hỏi hợp lệ, ghi thành CSV, phân tích lại phải ra đúng các câu ban đầu; mọi dòng hợp lệ qua `questionSchema.safeParse`; mỗi dòng dữ liệu không rỗng cho đúng một kết quả.

- [ ] **Step 2: Chạy test để thấy đỏ** → EXPECT FAIL vì module chưa tồn tại.

- [ ] **Step 3: Viết `question-duplicates.ts` tối thiểu**

- [ ] **Step 4: Chạy test để thấy xanh**

- [ ] **Step 5: Commit**

- [ ] **Step 6: Mutation proof**
  - (a) Bỏ chuẩn hóa Unicode trong `duplicateKey`.
  - (b) Bỏ sắp xếp đáp án trong khóa.
  - (c) Bỏ xử lý ngoặc kép viết đôi (property khứ hồi phải đỏ).

## PR 3 — Cấu hình, action và integration test

**Mục tiêu:** Biến môi trường `CSV_IMPORT_MAX_BYTES` và `CSV_IMPORT_MAX_ROWS` trong `.env.example` cùng hàm đọc cấu hình dùng chung; Action `importQuestionsFromCsvAction`.

**Files:**
- Sửa: `.env.example`
- Thêm: `src/features/questions/lib/csv-config.ts` (hàm đọc cấu hình dùng chung)
- Thêm: `src/features/questions/actions.ts` (hoặc sửa nếu đã có) với `importQuestionsFromCsvAction`
- Thêm: `src/features/questions/actions.integration.test.ts`

**Các bước:**

- [ ] **Step 1: Viết integration test đỏ cho action**
  - Quyền: giáo viên nhập thành công; học viên và Admin nhận 404.
  - Dữ liệu: `Question`, `QuestionOption`, `QuestionTag` đúng: `authorId` là giáo viên, `isCorrect`, `sortOrder` theo thứ tự cột, tag dùng lại `Tag` sẵn có.
  - Theo dòng: file 5 dòng có 2 dòng lỗi thì 3 câu được lưu và báo cáo có đúng số dòng lỗi; lỗi mức file (sai mã hóa, thiếu cột, vượt giới hạn, ngoặc kép không đóng) thì không ghi gì.
  - Chỉ kiểm tra: không đổi số dòng `Question`, `QuestionOption`, `Tag`, `QuestionTag` nhưng báo cáo giống hệt lần nhập thật.
  - Tải lại: tải lại đúng file đó thì mọi dòng hợp lệ bị bỏ qua vì trùng; sửa dòng lỗi rồi tải lại thì chỉ các dòng vừa sửa được lưu.
  - Trùng: hai dòng trùng trong file chỉ có một bản; trùng với câu của chính giáo viên bị bỏ qua kèm mã câu đã có; câu giống hệt của giáo viên khác không bị coi là trùng; câu đã lưu trữ không tính; máy chủ tự kiểm tra, không dựa vào cờ do trình duyệt gửi.
  - Nguyên tử: một lỗi ghi ở bước sau thì không còn câu nào từ lần nhập đó.
  - Hiệu năng: file 100 dòng, mỗi dòng 6 đáp án và 5 tag, nhập xong trong thời gian của transaction.
  - Nhập đồng thời, không dùng sleep: một phiên `pg` riêng mở transaction và lấy cùng khóa `pg_advisory_xact_lock(hashtextextended('csv-import:' || authorId, 0))`; chạy action (sẽ chờ khóa), chờ đến khi `pg_stat_activity` cho thấy phiên nhập có `wait_event_type = 'Lock'`; phiên `pg` chèn cùng các câu rồi commit; lần nhập tiếp tục và bỏ qua các câu trùng, nên mỗi câu chỉ có đúng một bản. Chạy 3 lần liên tiếp.
  - Chấm điểm: đáp án đúng vẫn được chấm đúng khi thứ tự bị xáo trộn: bắt đầu lượt với hai hạt giống khác nhau, chọn đáp án theo văn bản đáp án đúng, nộp và nhận đủ điểm ở cả hai lượt.
  - Inline snapshot cho `ActionState` báo cáo; DTO lượt làm bài của học viên không đổi và không chứa `isCorrect`.

- [ ] **Step 2: Chạy test để thấy đỏ** → EXPECT FAIL vì action chưa tồn tại.

- [ ] **Step 3: Viết hàm đọc cấu hình dùng chung và action**
  - Hàm đọc `CSV_IMPORT_MAX_BYTES` và `CSV_IMPORT_MAX_ROWS` từ env: số nguyên dương, chặn trên hợp lý (byte không vượt 1 MB — fix Important #6), sai thì dùng mặc định và ghi log cấu hình.
  - `importQuestionsFromCsvAction` nhận `File` và cờ chỉ kiểm tra: kiểm tra kích thước, gọi `parseQuestionCsv`, lưu các dòng hợp lệ trong transaction nguyên axial, trả báo cáo.
  - Tag: dùng `tag.upsert` theo tag (giới hạn ≤ 5 tag × 100 dòng — fix Important #2: không dùng `createMany.skipDuplicates` vì PostgreSQL không hỗ trợ), deduplicate cặp `(questionId, tagId)` trong bộ nhớ trước khi `questionTag.createMany`.
  - CSV injection (fix Important #1: từ chối/làm sạch ô có giá trị sau khi trim bắt đầu bằng `=+-@`, báo lỗi theo dòng, thêm test T-14).

- [ ] **Step 4: Chạy test để thấy xanh**

- [ ] **Step 5: Commit**

- [ ] **Step 6: Mutation proof**
  - (a) Bỏ điều kiện `authorId` khi so với ngân hàng (test không lộ giáo viên khác phải đỏ).
  - (b) Bỏ khóa tư vấn (test đồng thời phải đỏ).
  - (c) Bỏ việc loại câu trùng ở máy chủ.
  - (d) Bỏ transaction.
  - (e) Để cờ chỉ kiểm tra vẫn ghi dữ liệu.

## PR 4 — Giao diện, file mẫu và E2E

**Mục tiêu:** Nút “Nhập từ CSV” ở trang `/teacher/questions` dẫn `/teacher/questions/import`; E2E trên production build.

**Files:**
- Sửa: trang `/teacher/questions` (thêm nút nhập CSV)
- Thêm: `src/app/(teacher)/teacher/questions/import/page.tsx`
- Thêm: `public/templates/mau-nhap-cau-hoi.csv` (UTF-8+BOM)
- Thêm: `e2e/csv-import.spec.ts`

**Các bước:**

- [ ] **Step 1: Viết E2E đỏ** → EXPECT FAIL vì UI chưa có.

- [ ] **Step 2: Thêm UI nhập CSV và file mẫu**

- [ ] **Step 3: Chạy E2E để thấy xanh**
  - E2E trên production build: tải file mẫu về (kiểm tra có BOM và dòng tiêu đề), tải chính nó lên, hai câu xuất hiện trong danh sách; file có một dòng lỗi thì các dòng tốt vẫn được lưu và lỗi báo đúng số dòng; tải lại cùng file thì mọi dòng bị bỏ qua vì trùng; file dùng dấu chấm phẩy được nhận; file bảng mã Windows-1258 hiện hướng dẫn lưu bằng CSV UTF-8; câu đã nhập hiện đúng văn bản và các đáp án trong trang làm bài của học viên và không lộ đáp án đúng (mở rộng `k1-answer-leak.spec.ts`).
  - Thêm kiểm tra axe, thao tác bàn phím và màn hình 360px.

- [ ] **Step 4: Commit**

- [ ] **Step 5: Mutation proof**
  - (a) Bỏ nhãn của ô chọn file (`getByLabel` phải đỏ).
  - (b) Bỏ vùng `role="alert"` của lỗi mức file (E2E phải đỏ).

## PR 5 — Tài liệu

**Mục tiêu:** Chốt định dạng cột trong `REQUIREMENTS.md` dòng 70, thêm quyết định vào `SPEC.md`, thêm hàng “Import câu hỏi từ CSV” vào `PERMISSIONS.md` (Admin Không, Giáo viên Có, Học viên Không), cập nhật `HANDOVER.md` (FR-24) và `.env.example`, thêm hướng dẫn vào `HUONG_DAN_VAN_HANH.md`.

**Files:**
- Sửa: `docs/REQUIREMENTS.md`, `docs/SPEC.md`, `docs/PERMISSIONS.md`, `docs/HANDOVER.md`, `.env.example`, `docs/HUONG_DAN_VAN_HANH.md`

**Các bước:**

- [ ] **Step 1: Chốt định dạng cột trong `REQUIREMENTS.md` dòng 70** (bỏ câu “chốt trước khi làm”, ghi định dạng và việc dòng trùng được bỏ qua).
- [ ] **Step 2: Thêm quyết định vào `SPEC.md`**
- [ ] **Step 3: Thêm hàng “Import câu hỏi từ CSV” vào `PERMISSIONS.md`**
- [ ] **Step 4: Cập nhật `HANDOVER.md` (FR-24) và `.env.example`**
- [ ] **Step 5: Thêm hướng dẫn vào `HUONG_DAN_VAN_HANH.md`** (cách lưu CSV UTF-8 từ Excel, dấu chấm phẩy, ví dụ, cách đọc báo cáo lỗi và việc sửa rồi tải lại an toàn)
- [ ] **Step 6: Chạy `npm run check:language` và `npm run format:check`**
- [ ] **Step 7: Commit**

## Tài liệu liên quan

- Spec: `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md` (commit `bd1c190`)
- Review thiết kế: `docs/reviews/2026-12-25-requesting-code-review.md` (commit `998a636`)
- AI_LOG entry: `AI_LOG.md` mục "2026-12-25 - Review thiết kế FR-24 import CSV"

## Ghi hạn

- Kế hoạch này chỉ covers PR 1–5 của FR-24. FR-25 (thống kê từng câu) làm sau.
- Không có migration (cơ sở dữ liệu không đổi).
- Unit test chỉ cho hàm thuần (parser, duplicateKey, config validation); không viết component unit test mới.

---

