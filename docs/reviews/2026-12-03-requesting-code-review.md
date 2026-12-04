# Code review — toàn bộ codebase (2026-12-03)

- **Skill:** requesting-code-review
- **Phạm vi:** Toàn bộ repository tại HEAD: routes `src/app`, features `src/features`, `prisma/schema.prisma` + migrations, `.github/workflows/ci.yml`, và các tài liệu SPEC / REQUIREMENTS / ARCHITECTURE / PERMISSIONS / ERD / HANDOVER. Đây là review đầu-cuối, không phải review một PR.
- **Base:** `10d17a3ac9c818d78e3499a562a2d4acae20dd4c` (root commit) | **Head:** `916d2961c05dcff1b5f25e2d3e468f950b072f96` (`main`, PR #29 đã merge).
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-03 - Review toan bo codebase va lap ke hoach phan con thieu`.

## Phương pháp

- Load skill `requesting-code-review` và `brainstorming` bằng id.
- Dispatch subagent `general` theo `code-reviewer.md`: read-only trên checkout này, range `10d17a3a..916d2961`; đọc SPEC/REQUIREMENTS/HANDOVER/ARCHITECTURE/PERMISSIONS/ERD và `ci.yml`; không cho reviewer spawn subagent.
- Dispatch subagent `explore` để lập bản đồ route, route handler, empty/error state và call-site của query/action.
- Tự đọc lại source thật trước khi quyết định từng phát hiện Critical/Important: `src/features/attempts/actions.ts`, `src/features/attempts/lib/attempt-service.ts`, `src/features/attempts/lib/attempt-time.ts`, `src/features/attempts/queries.ts`, `prisma/migrations/20261203154823_attempt_clock_hard_close/migration.sql`, `src/features/attempts/components/Timer.tsx`, `src/features/shared/permissions.ts`, `src/features/shared/errors.ts`, `src/app/(student)/exams/exams-client.tsx`, `src/features/attempts/components/AttemptView.tsx`, `src/features/shared/components/ServiceWorkerRegistration.tsx`, `src/features/attempts/components/AttemptQueueCleanup.tsx`, cùng SPEC D-07/§6, REQUIREMENTS BR-03 và HANDOVER.
- Xác nhận working tree chỉ là nhiễu LF→CRLF: `git diff --numstat` không có dòng nội dung nào khác 0.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · `src/app/(student)/attempts/[attemptId]/page.tsx:11-15`, `src/features/attempts/components/AttemptView.tsx:16,30,39,206`, `src/app/(student)/exams/exams-client.tsx:22,33`, `src/app/(student)/attempts/[attemptId]/result/page.tsx:23-45`, `src/app/(teacher)/teacher/exams/page.tsx:17-19`, `src/app/(teacher)/teacher/questions/page.tsx:14`, `src/app/(admin)/admin/users/page.tsx:14` | `git grep` không thấy call-site nào cho `startAttemptAction`, `saveAnswerAction`, `submitAttemptAction`, `getStudentAttempt`, `listStudentExams`, `listTeacherExams`, `listTeacherQuestions`, `listUsers`, `saveExamAction`; các trang render mock. Mở `/exams` bấm "Làm bài" chỉ `router.push` tới `/attempts/<id>` và đọc mock; nộp bài `router.push` tới kết quả mock. Toast tạo đề/tạo tài khoản/khoá tài khoản chỉ đổi state cục bộ. Toàn bộ FR-06..FR-23 và K1-K8 không được một người dùng thật nào chạy qua. | **Accepted (nhánh `review/gaps-and-missing-states`, milestone nối dữ liệu thật)** — thay mock bằng query/action thật; giữ mock sau cờ demo rõ ràng. |
| C2 | Critical · `src/features/attempts/actions.ts:54,66` + `prisma/migrations/20261203154823_attempt_clock_hard_close/migration.sql:29` | `getAttemptExpiresAt(now, exam.durationMinutes)` bỏ tham số thứ ba nên `expiresAt = now + duration`, trong khi `windowClosesAt = exam.closesAt`. Khi còn ít hơn `durationMinutes` tới giờ đóng đề, `expiresAt > windowClosesAt` và `attempt_window_close_chk` (`expiresAt <= windowClosesAt`) làm insert fail, Server Action trả 500. Đây đúng là kịch bản W1 mà thiết kế cho phép. So sánh: `attempt-service.ts:79` đã truyền đủ ba tham số. | **Accepted (nhánh `review/gaps-and-missing-states`, sửa + red test K2/K3)** |
| C3 | Critical · `src/features/attempts/lib/attempt-service.ts:138-139,160` + `migration.sql:30-33` | Nộp muộn: `finalStatus` hạ `SUBMITTED` xuống `EXPIRED`, nhưng `submittedAtValue = status === 'EXPIRED' ? expiresAt : now` lấy theo `status` yêu cầu chứ không theo `finalStatus`, nên ghi `submittedAt = now > expiresAt`. `attempt_state_chk` buộc terminal `submittedAt <= expiresAt`; request nộp đầu tiên sau hạn sẽ ném lỗi thay vì trả kết quả idempotent. | **Accepted (nhánh `review/gaps-and-missing-states`, sửa + red test trên PostgreSQL)** |
| C4 | Critical · `public/service-worker.js` (không đăng ký), `src/features/shared/components/ServiceWorkerRegistration.tsx:5-22`, `src/features/attempts/components/AttemptQueueCleanup.tsx:6-19`, `src/features/attempts/lib/offline-answers.ts:125,157,168,177,184`, `src/features/attempts/queries.ts:117` | `git grep` không thấy import-site cho `ServiceWorkerRegistration` lẫn `AttemptQueueCleanup`; các hàm cache/lấy hàng đợi/`currentQuestionIndex`/`clearAttemptQueue` không được gọi; `currentQuestionIndex` bị hard-code `0`. Không có đường flush hàng đợi, không xoá hàng đợi khi `SUBMITTED`/`EXPIRED`/logout, không hiện thông báo K2×K4. FR-19 và D-21 chưa được hiện thực. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| I1 | Important · `src/features/attempts/lib/attempt-time.ts:1-11`, `docs/SPEC.md:73,150-156`, `docs/REQUIREMENTS.md:127` | Code và migration dùng HARD_CLOSE (`expiresAt = min(start+duration, closesAt)`), nhưng SPEC D-07/§6 và BR-03 vẫn ghi `closesAt` chỉ chặn bắt đầu. Thiết kế `2026-12-03-exam-attempt-clock-design.md:11-14` ghi chủ dự án yêu cầu HARD_CLOSE. Tài liệu sản phẩm chưa được cập nhật. | **Accepted (nhánh `review/gaps-and-missing-states`, cập nhật SPEC/REQUIREMENTS/ERD/ARCHITECTURE theo HARD_CLOSE)** |
| I2 | Important · `src/features/attempts/components/Timer.tsx:23-37` | `setInterval` tự trừ số và `onExpire` mở hộp thoại nộp bài; không có endpoint/resync `serverNow` khi tab focus. §6 và D-16 cấm dùng đồng hồ hiển thị để quyết định nộp. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| I3 | Important · `src/features/attempts/lib/attempt-service.ts:112-120` | `expireDueAttemptsForStudent` chỉ `UPDATE status='EXPIRED'`, không chấm điểm; test hiện tại chỉ kiểm status/`submittedAt`. Nếu dùng cho lazy sweep, bài hết hạn hiển thị 0/null. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| I4 | Important · `src/features/attempts/lib/attempt-service.integration.test.ts:132-151,182-201,203-225` | Test tự chèn sẵn attempt đang mở nên `startAttempt` chỉ trả lại; test "parallel starts" không gọi song song; test "exam edit after start" không sửa đề. `startAttempt` (`attempt-service.ts:83-102`) không tạo snapshot `AttemptQuestion`/`AttemptOption`, nên K3/K5 chưa được chứng minh. | **Accepted (nhánh `review/gaps-and-missing-states`, viết lại test + bổ sung snapshot)** |
| I5 | Important · `e2e/routes.spec.ts:1-25`, `e2e/shared-layout.spec.ts:152,253,303` | Chỉ có smoke/login và các biến thể mock `?state=`. Bốn kịch bản acceptance ở `SPEC.md:356-359` và quét `isCorrect` trong HTML/RSC/network chưa có. E2E hiện 55 pass/13 fail (chromium desktop timeout). | **Accepted (nhánh `review/gaps-and-missing-states`; phụ thuộc sửa 13 timeout ở nhánh `fix/e2e-chromium-timeouts`)** |
| I6 | Important · `src/features/attempts/actions.ts:43,50` | "Chưa mở/đã đóng/hết lượt" đều `notFound()`; ARCHITECTURE §... quy định mã lỗi nghiệp vụ (`NO_ATTEMPTS`, `CLOSED`) kèm thông báo tiếng Việt. Học viên hết lượt thấy "Không tìm thấy trang". | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| I7 | Important · `src/features/shared/permissions.ts:56-67`, `src/features/shared/errors.ts:6-37` | `git grep` cho thấy `requirePermission` và `toActionState` chỉ được dùng trong test, không có call-site production; action vẫn tự gọi `requireRole` + kiểm quyền thủ công. Hai nguồn chính sách song song. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| I8 | Important · `prisma/migrations/20261203154823_attempt_clock_hard_close/migration.sql:7-12,30-33` | Migration hạ `expiresAt` về `closesAt` cho mọi attempt cũ, rồi yêu cầu terminal `submittedAt <= expiresAt`. Với dữ liệu cũ theo FULL_DURATION, một `SUBMITTED` có `submittedAt > closesAt` sẽ vi phạm sau backfill và `migrate deploy` abort. | **Accepted (nhánh `review/gaps-and-missing-states`, thêm bước repair + test migration)** |
| I9 | Important · `src/features/attempts/queries.ts:163`, `src/features/attempts/components/ResultTable.tsx:33` | `questionId: question.text` gán nội dung câu vào trường ID; `ResultTable` dùng làm React key nên hai câu trùng nội dung sẽ trùng key. | **Accepted (nhánh `review/gaps-and-missing-states`, DTO tách `questionId`/`prompt`)** |
| I10 | Important · `docs/HANDOVER.md:3-4,73`, `docs/SPEC.md:3`, `docs/ARCHITECTURE.md:13,136,398-402` | HANDOVER còn ghi PR #29 đang mở tại `832e5c8`, trong khi `main` đã ở `916d296` với #29 merged; ARCHITECTURE còn mô tả `src/proxy.ts` và các mục "Chưa có". Người tiếp nhận sẽ hiểu sai trạng thái. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| M1 | Minor · `src/features/shared/errors.ts:19,26` | Chuỗi "Ten dang nhap..." và "Loi dong thoi..." thiếu dấu, lệch với phần còn lại của UI. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| M2 | Minor · `src/features/admin/components/AdminShell.tsx:2`, `src/features/teacher/components/TeacherShell.tsx:2` | Import `LogoutButton` nhưng không dùng (`AppShell` đã mount). | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| M3 | Minor · `src/features/attempts/components/ResultSummary.tsx:70-72`, `LockedResultScreen.tsx:70-76`, `ExamCard.tsx:51-59` | Nút "Xem lại bài làm"/"Xem kết quả" luôn disabled; FR-26 là Should, nên ẩn nút khi không dùng được thay vì để nút chết. | **Accepted (nhánh `review/gaps-and-missing-states`)** |
| M4 | Minor · `src/features/auth/actions.ts:33-36` | Tin `x-forwarded-for` từ header cho rate limit IP; sau proxy cấu hình sai thì client kiểm soát được (giới hạn theo username vẫn còn). | **Accepted (nhánh `review/gaps-and-missing-states`, ghi rõ giả định proxy)** |
| M5 | Minor · `src/features/questions/actions.ts:57-61` | Sửa câu hỏi xoá và tạo lại option, đổi option ID mà `AttemptOption.sourceOptionId` tham chiếu; không ảnh hưởng K5 nhưng cản FR-25 (thống kê theo đáp án). | **Rejected (FR-25 ngoài phạm vi MVP, ghi chú trong tài liệu)** |
| M6 | Minor · `src/features/shared/components/RoleSwitch.tsx:18-36`, `src/features/admin/components/UserActions.tsx:10-89`, `src/features/shared/lib/exam-card.ts:24`, `ExamCard.tsx:38-42` | Component/helper không có import-site; `activeAttemptId`/`latestAttemptId` hard-code `null` nên "làm tiếp" không bao giờ hiện. | **Accepted (nhánh `review/gaps-and-missing-states`, gộp vào C1)** |

## Không đánh giá

- FR-24 CSV import, FR-25 thống kê theo câu, FR-26 xem lại đáp án, FR-27 gán lớp: đều là Should và đã defer trong `docs/HANDOVER.md`.
- Cưỡng chế `mustChangePassword`: D-05 là Should, hiện chỉ có trường dữ liệu.
- Action "Thêm thời gian" và audit rows: ngoài phạm vi PR #29 theo thiết kế clock; SPEC sản phẩm không nói.
- Cron/background sweep: D-06 chọn lazy expiry cho MVP.
- Camera proctoring, chống chụp màn hình, phát hiện chuyển tab, tự đăng ký, social login, thanh toán, regrade, hard delete, đa ngôn ngữ: Out-of-scope theo `SPEC.md:51-57` và `REQUIREMENTS.md:178-187`.
- Docker Compose cho DB local: tiện ích vận hành, không phải yêu cầu spec.
- Thiếu secret/deploy thật trên Vercel: hạn chế môi trường đã ghi trong `DEPLOY.md`/`HANDOVER.md`.
- Lighthouse CI: việc của Giai đoạn 5, chưa có số đo; chỉ kiểm rằng mọi số hiệu năng phải nằm ở `docs/PERFORMANCE.md`.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K1 đáp án đúng không xuống client | Chưa có E2E quét HTML/RSC/network; DTO `queries.ts:127-129` chỉ trả `{id,label}` | Có bằng chứng một phần ở code; **không có bằng chứng acceptance** |
| K2 server là nguồn thời gian duy nhất | `Timer.tsx:23-37` dùng `setInterval`; chưa có resync | **Không đạt** (I2) |
| K3 trạng thái attempt không nhập nhằng | C2/C3 vi phạm constraint khi bắt đầu sát giờ đóng / nộp muộn | **Không đạt** |
| K4 không mất đáp án khi reload/offline | Offline queue chưa nối UI (C4) | **Không đạt** |
| K5 sửa/chụp snapshot | `startAttempt` không tạo snapshot; test không sửa đề (I4) | **Không đạt** |
| K6 xáo trộn ổn định theo seed | `shuffle.ts` + unit test có | Đạt ở mức unit; chưa có E2E reload |
| K7 chấm all-or-nothing | `score-attempt.test.ts` (9 test) có | Đạt ở mức unit |
| K8 phân quyền server-side | `requireRole` có; `requirePermission` không dùng ở production (I7) | Có bằng chứng một phần |
| Bộ check tĩnh + unit | Xanh gần nhất tại `832e5c8` (`docs/reviews/2026-12-03-verification-before-completion.md`) | Đạt tại `832e5c8`, **chưa chạy lại ở `916d296`** trong vòng review này |
| E2E | `npx playwright test --workers=2`: 55 pass / 13 fail (chromium desktop) | **Không đạt** |

## Output kiểm chứng

Vòng review này chỉ đọc, không sửa mã nguồn, nên không chạy lại bộ check tại HEAD `916d296`. Bằng chứng xanh gần nhất là commit `832e5c8` trong `docs/reviews/2026-12-03-verification-before-completion.md`:

```
npm run lint         EXIT=0
npm run typecheck    EXIT=0
npm test             EXIT=0   (35 file, 183 test)
npm run format:check EXIT=0
npm run check:language EXIT=0
npm run build        EXIT=0
npx playwright test --workers=2  EXIT=1   (55 pass / 13 fail)
```

Việc chạy lại bộ check tại `916d296` và sau mỗi lần sửa sẽ được thực hiện ở giai đoạn triển khai, có dán output đầy đủ kèm `EXIT=`.

## Giới hạn

- Chưa chạy lại bộ check tại `916d296`; kết quả xanh nêu trên là của `832e5c8`.
- E2E tại máy này vẫn EXIT=1 (13 ca chromium desktop timeout); chưa có run CI xanh.
- Chưa nghiệm thu K1-K8 bằng acceptance test; chưa chạy axe/Lighthouse.
- Review dựa trên source tại HEAD; các file trong working tree chỉ khác do LF→CRLF.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-03 - Review toan bo codebase va lap ke hoach phan con thieu`.
