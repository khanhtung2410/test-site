# BẢO MẬT

> **Trạng thái:** Thiết kế cho Mốc 1. Đã có code session JWT, `requireRole`, validation và attempt action trong repo. K1-K8 có bằng chứng test/E2E và chạy trong CI jobs `test`/`e2e` (bảng tại [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md)); chưa có CodeQL, secret scan chuyên dụng hoặc bằng chứng deploy production.
> **Ngày:** 2026-11-26
> **Liên quan:** [`SPEC.md`](SPEC.md) mục 9, [`PERMISSIONS.md`](PERMISSIONS.md), [`ARCHITECTURE.md`](ARCHITECTURE.md) mục 7 và 10.

Tài liệu này mô tả mối đe dọa, kiểm soát và bằng chứng cần có. Không ghi "đã bảo mật" nếu chưa có output test hoặc scan tương ứng.

## 1. Mô hình mối đe dọa

| ID | Mối đe dọa | Ảnh hưởng | Kiểm soát | Bằng chứng |
|---|---|---|---|---|
| T-01 | Học viên xem đáp án đúng trong HTML, RSC payload hoặc response mạng (K1) | Gian lận điểm tuyệt đối | DTO lượt làm không chứa `isCorrect`; query chỉ select trường được phép; action lưu không trả đáp án; không có endpoint kiểm tra đáp án | E2E `e2e/k1-answer-leak.spec.ts` quét HTML, RSC payload và mọi network response ở màn làm bài, clock, answers, phản hồi lỗi, lượt hết hạn, trang kết quả và `/results` trên production build |
| T-02 | Đổi giờ máy, sửa JS hoặc gửi request sau hạn để kéo dài thời gian (K2) | Làm bài quá thời gian | `expiresAt = LEAST(startedAt + durationSeconds, windowClosesAt)` do server đặt; kiểm tra hạn trong transaction; client chỉ hiển thị | Test fake timer: lưu sau hạn bị từ chối; lượt quá hạn chuyển `EXPIRED` |
| T-03 | Nộp hai lần / hai tab / bắt đầu song song để tạo điểm trùng hoặc vượt lượt (K3) | Sai điểm, vượt số lượt | `updateMany` có điều kiện `status`; unique `(examId, studentId, attemptNumber)`; transaction Serializable với thử lại `P2034` | Test DB thật với `Promise.all`; E2E hai tab nộp đồng thời trong `e2e/attempt-edge-cases.spec.ts` kiểm tra đúng một dòng `Attempt`, `score` và số `AttemptAnswer` |
| T-04 | Mất đáp án khi mạng chập chờn (K4) | Học viên mất điểm oan | Lưu ngay mỗi lần chọn; upsert idempotent; hàng đợi IndexedDB có `clientSeq`; server bỏ qua bản ghi cũ; retry khi online; đáp án đẩy sau `expiresAt` bị từ chối và UI báo số câu chưa lưu (D-21) | E2E `setOffline(true)`, tải lại khi vẫn offline, bật mạng và đọc bản ghi `AttemptAnswer` trong PostgreSQL; E2E `e2e/attempt-edge-cases.spec.ts` phủ ca bật mạng sau `expiresAt`, modal báo số câu và trang kết quả báo trước khi xóa hàng đợi |
| T-05 | Sửa/xóa câu hỏi làm đổi đề đang làm hoặc điểm đã nộp (K5) | Sai điểm, mất công bằng | Snapshot câu/đáp án/điểm; chấm từ snapshot; không regrade | Test sửa đáp án sau khi nộp; điểm không đổi |
| T-06 | Đoán thứ tự câu/đáp án hoặc xáo ở client (K6) | Chia sẻ đáp án theo vị trí | Seed 128-bit ở server; Fisher–Yates thuần; thứ tự ổn định khi tải lại | Test hai lượt khác thứ tự; tải lại không đổi |
| T-07 | Lợi dụng luật chấm nhiều đáp án (K7) | Điểm không công bằng | All-or-nothing, không trừ điểm; hiển thị luật trước khi làm; hàm chấm thuần | Unit test bảng đủ trường hợp |
| T-08 | IDOR: học viên xem lượt người khác, giáo viên sửa đề người khác (K8); đề bị ẩn vẫn mở được qua URL lượt đang làm (K9) | Lộ dữ liệu, sửa nội dung trái phép, làm bài trên đề đã ẩn | `requireRole` + kiểm tra sở hữu trong query/action; `Exam.hiddenFromStudents = true` chặn 404/`not-found` trên mọi bề mặt của lượt `IN_PROGRESS` còn hạn (trang làm bài, `/clock`, `/answers`, lưu/nộp kể cả `submitAttemptAction`, bắt đầu); ngoại lệ bị xóa khỏi lớp vẫn làm tiếp và ngoại lệ lượt terminal/hết hạn ở T-19/D-23 | Test gọi thẳng action với sai vai trò, ownership 404 không phân biệt được, thu hồi phiên và last-admin song song trên PostgreSQL (`src/features/shared/action-authorization.integration.test.ts`, `ownership.integration.test.ts`, `src/features/auth/session-revocation.integration.test.ts`, `src/features/users/actions.integration.test.ts`); test ẩn đề giữa lượt trên từng bề mặt và E2E URL trực tiếp nhận 404, đối chiếu ca xóa-khỏi-lớp và luồng `/clock` 404 rời trang |
| T-09 | Brute force / credential stuffing | Chiếm tài khoản | Rate limit theo username và IP trong transaction + advisory lock theo cả username và IP (chống race); chặn khi >= 5 lần sai theo username hoặc >= 20 lần sai theo IP trong 15 phút; lỗi đăng nhập chung; bcrypt cost 12; không chạy bcrypt khi đã bị chặn. Đánh đổi: ngưỡng theo username có thể bị lợi dụng để khóa tạm thời tài khoản người khác trong 15 phút (giảm một phần bằng ngưỡng IP riêng). | Test integration `src/features/auth/actions.integration.test.ts`; log `LoginAttempt` |
| T-10 | Đánh cắp hoặc cố định phiên | Chiếm phiên giáo viên/admin | Cookie `httpOnly`, `secure`, `sameSite=lax`; JWT ký; `sessionVersion` thu hồi | Có: `src/features/auth/session-revocation.integration.test.ts` xác nhận phiên cũ bị từ chối sau lock/đổi vai trò/đặt lại mật khẩu; `src/features/users/actions.integration.test.ts` xác nhận tăng `sessionVersion` |
| T-11 | XSS qua nội dung câu hỏi/đáp án | Chiếm phiên, phá trang | Render dạng text, không `dangerouslySetInnerHTML`, không markdown; React escape mặc định | Test component với chuỗi chứa `<script>` |
| T-12 | CSRF trên Server Action | Thao tác trái phép | Next.js kiểm tra Origin cho Server Action; cookie `sameSite=lax`; không có GET mutation | Test gọi action từ origin khác (nếu khả thi) |
| T-13 | SQL injection | Lộ/sửa dữ liệu | Prisma parameterized; không nối chuỗi SQL; không raw query trong MVP | Review code + test input độc hại |
| T-14 | CSV injection khi nhập/xuất bảng tính (Should) | Mở file CSV nguy hiểm | Từ chối ô sau khi trim bắt đầu bằng `=`, `+`, `-`, `@` ở cấp import và từng tag sau khi tách bằng dấu gạch đứng; giới hạn kích thước; báo lỗi theo dòng. Form tạo/sửa câu thủ công không chặn các ký tự này để giữ nội dung toán hợp lệ (`-1`, `+5`, `= 0`). Thư viện dùng chung `src/features/questions/lib/csv-safety.ts` cung cấp `isCsvFormula` và `serializeCsv`/`serializeCsvCell` tự thêm tiền tố `'` trước ô nguy hiểm khi xuất CSV; repo chưa có chức năng xuất CSV/Excel nên chưa có bề mặt xuất nào dùng serializer, không thêm UI/route/action xuất file. | Unit test `csv-safety.unit.test.ts` (nhận diện, vô hiệu hóa, khứ hồi `csv-parse`), parser với ô và tag bắt đầu bằng `=`, `+`, `-`, `@`; integration test import bị từ chối và không ghi câu |
| T-15 | Lộ secret trong repo/log | Chiếm hệ thống | `.env*` trong `.gitignore`; chỉ commit `.env.example`; không log token/mật khẩu | `git grep` secret trước merge; review log |
| T-16 | Dependency có lỗ hổng | Tùy mức độ | Dependabot, `npm audit --omit=dev --audit-level=high`, CodeQL | Output CI; ghi ngoại lệ vào mục 3 |
| T-17 | Gửi payload lớn / spam lưu đáp án | Tốn tài nguyên | Giới hạn độ dài input bằng Zod; giới hạn số đáp án chọn; rate limit theo phiên (Should) | Test validation; theo dõi log |
| T-18 | Dò tài khoản qua thông báo lỗi | Lộ danh sách tài khoản | Cùng một lỗi cho sai mật khẩu và tài khoản bị khóa/không tồn tại | Test message |
| T-19 | Terminal attempt on a hidden exam is still reachable via the result page | Không mất kết quả đã chấm của lượt đã xong khi đề bị ẩn giữa lượt | Attempt page redirects SUBMITTED/EXPIRED to the result; result page still returns the result; `/clock` returns 200 with terminal status or `EXPIRED` for an expired `IN_PROGRESS` attempt; `saveAnswer`/`submitAttempt`/`submitAttemptAction` use the same ordering; live `IN_PROGRESS` on a hidden exam is 404 | Test `src/features/attempts/hidden-attempt.integration.test.ts`, `src/app/api/attempts/[attemptId]/clock/route.test.ts`, `src/features/attempts/queries.integration.test.ts`, E2E `e2e/attempt-edge-cases.spec.ts` |

## 2. Kiểm soát bắt buộc

### 2.1. Bí mật và cấu hình

- `AUTH_SECRET` tối thiểu 32 byte ngẫu nhiên; không commit; đặt trong GitHub Environment `production` và Vercel.
- `DATABASE_URL` production dùng chuỗi kết nối có SSL; không đặt ở cấp repository.
- `.env`, `.env.local`, `.env.production.local` nằm trong `.gitignore`; chỉ `.env.example` được commit.
- Không log mật khẩu, token, cookie, `AUTH_SECRET`, nội dung đáp án đúng.
- `package.json` overrides `effect` của `@prisma/config` lên `3.22.1` và `mysql2` lên `3.27.0` (bản đã vá GHSA-f763-mv98-7rv9) để giữ Prisma `7.10.1` mà không hạ major; xác minh lại bằng Prisma generation và `npm audit --omit=dev --audit-level=high` khi cập nhật Prisma. Ứng dụng dùng adapter PostgreSQL nên không tạo kết nối MySQL.

### 2.2. Header và cookie

Kế hoạch cấu hình trong `next.config.ts`:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Cookie phiên: `httpOnly`, `secure` (production), `sameSite=lax`, `path=/`, 12 giờ.

CSP đầy đủ chưa đặt trong MVP vì Next.js cần nonce cho inline script; nếu thêm, làm ở PR riêng, bật report-only trước rồi mới chặn. Font đã self-host nên không cần mở `style-src`/`font-src` cho Google Fonts.

### 2.3. Validate và render

- Mọi input không tin cậy validate bằng Zod ở server: `FormData`, query param, body của action.
- Nội dung câu hỏi/đáp án/tên người dùng render dạng text; không HTML, không markdown, không `dangerouslySetInnerHTML`.
- Giới hạn: câu hỏi 2000 ký tự, đáp án 500 ký tự, 2–6 đáp án, 1–100 câu/đề.
- Không trả stack trace hay thông báo Prisma cho client.

### 2.4. Phân quyền

Xem [`PERMISSIONS.md`](PERMISSIONS.md). Tóm tắt: mọi page và Server Action gọi `requireRole`; quyền sở hữu kiểm inline qua `where: { id, authorId | studentId }` + `notFound()`; 404 khi không có quyền; proxy chỉ là UX, không phải authorization.

### 2.5. Dữ liệu trên thiết bị

- Hàng đợi offline chỉ chứa lựa chọn của học viên, `clientSeq`, `savedAt` và vị trí câu hiện tại; không chứa đáp án đúng, điểm hay token.
- Hàng đợi bị xóa khi lượt `SUBMITTED`/`EXPIRED` và sau khi máy chủ xác nhận từng đáp án. Đăng xuất trên cùng thiết bị: client flush trước rồi chỉ xóa sau logout thành công; nếu còn câu chưa gửi thì hỏi xác nhận trước khi bỏ. Phiên bị kết thúc từ thiết bị khác: giữ hàng đợi, đăng nhập lại rồi flush; server vẫn từ chối sau `expiresAt`.
- Snapshot trong IndexedDB dùng cho trang offline tĩnh chỉ chứa nội dung câu và đáp án theo thứ tự đã lưu, cùng `expiresAt`; không chứa `isCorrect`.

## 3. Kiểm tra tự động

| Kiểm tra | Công cụ | Trạng thái |
|---|---|---|
| Unit + integration | Vitest, PostgreSQL test | Có trong CI job `test` (`.github/workflows/ci.yml`) |
| E2E + quét rò đáp án | Playwright | Có trong CI job `e2e` (`.github/workflows/ci.yml`), gồm `e2e/k1-answer-leak.spec.ts` |
| Accessibility | `@axe-core/playwright` | Một phần: `e2e/routes.spec.ts` có kiểm tra axe; chưa có gate riêng |
| Dependency audit | `npm audit --omit=dev --audit-level=high` | Có trong CI job `static` (`.github/workflows/ci.yml`) và kiểm tra local |
| Static analysis | CodeQL (JavaScript/TypeScript) | Chưa cấu hình |
| Cập nhật dependency | Dependabot (npm + GitHub Actions) | Đã cấu hình (`.github/dependabot.yml`) |
| Secret scan | Gitleaks (v8.24.2) với `.gitleaks.toml` (extend default rules + rule riêng cho postgres URL có password) | Có trong job `static` của CI (`.github/workflows/ci.yml`) |

Dependency audit chạy trong job `static` của CI và đã chạy local; output đầy đủ được ghi trong PR. Kết quả test/E2E chạy trong CI; ghi mã run và kết quả vào PR mà không dẫn tới file log bên ngoài repo. CodeQL chưa cấu hình; secret scan chuyên dụng (gitleaks) đã có. Không ghi "đạt" nếu không có bằng chứng.

## 4. Ngoại lệ advisory

Chưa có ngoại lệ nào. Nếu một advisory không thể vá ngay:

- Ghi mã advisory, package, phiên bản, lý do chấp nhận tạm, ngày xem lại, người chịu trách nhiệm.
- Chỉ chấp nhận khi không có đường khai thác trong phạm vi ứng dụng.
- Mỗi lần review dependency phải kiểm tra lại mục này.

## 5. Báo cáo lỗ hổng

- Không mở issue công khai cho lỗ hổng chưa vá.
- Gửi email tới địa chỉ bảo mật của chủ dự án (TBD — điền trước khi deploy production) kèm mô tả, bước tái hiện, mức ảnh hưởng.
- Mục tiêu phản hồi: 48 giờ.

## 6. Việc còn thiếu trước production

- [ ] Điền địa chỉ báo cáo bảo mật.
- [ ] Chạy `npm audit` và CodeQL, ghi kết quả.
- [ ] Thêm header bảo mật trong `next.config.ts`.
- [ ] Kiểm tra `AUTH_SECRET` đủ mạnh và chỉ nằm trong secret store.
- [ ] Chạy E2E quét rò đáp án trên bản production đã deploy (đã có E2E local/CI trên production build).
- [ ] Kiểm tra rate limit hoạt động trên Vercel (nhiều instance).
- [ ] Xác nhận không có tài khoản demo dùng mật khẩu yếu trên production.
