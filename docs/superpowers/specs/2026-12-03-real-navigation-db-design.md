# Design: Real navigation and DB-backed student journey

- **Date:** 2026-12-03
- **Branch:** feature/real-navigation-db-wiring
- **Status:** Approved by project owner (2026-12-03), including the eight builder-check decisions in §7
- **Related:** docs/SPEC.md §10, docs/PERMISSIONS.md, docs/ARCHITECTURE.md, docs/HANDOVER.md, invariants K1, K2, K3, K4, K5, K8

## Intent

Thay điều hướng mô phỏng bằng điều hướng thật theo vai trò, và nối các trang
đọc dữ liệu cùng luồng làm bài của học viên vào PostgreSQL. Sau thay đổi này,
một tài khoản đăng nhập chỉ thấy đúng khu vực của vai trò mình, và luồng
"mở đề, làm bài, nộp bài, xem kết quả" chạy trên dữ liệu thật thay vì mock.

## Why

Repo đã có Prisma, seed, query và server action cho hầu hết nghiệp vụ, nhưng
các trang vẫn đọc mock. Điều hướng hiện tại chứa các link gắn với bản ghi giả
(`/admin/users/u-1`, `/teacher/questions/q-1`, `/teacher/exams/e-1/results`)
và `RoleSwitch` cho phép nhảy vai trò mà không đổi phiên. Khi query thật bật
`requireRole`, các link này trả 404 và nút chuyển vai trò trở thành hành vi
sai. Mốc 2 cần một luồng demo thật, nên phải bỏ lớp mock ở điều hướng và ở
luồng học viên trước.

## Goals

1. Điều hướng thật theo vai trò, không còn link gắn bản ghi giả, không còn
   `RoleSwitch`; shell có nút `Đăng xuất` (component đã tồn tại).
2. Mọi layout vai trò gọi `requireRole` ở server trước khi render shell.
3. Học viên: `/exams` đọc DB, bắt đầu lượt thật, màn làm bài đọc lượt thật,
   mỗi lần chọn đáp án lưu ngay lên server, nộp bài thật, trang kết quả đọc DB.
4. Giáo viên và admin: các trang danh sách và chi tiết đọc DB.
5. Xóa phụ thuộc mock khỏi các trang và component nằm trên luồng này.
6. Cập nhật E2E để chạy trên dữ liệu thật, không dùng id giả `e-1`, `a-1`,
   `q-1`, `u-1`.

## Non-goals

- Không nối các form ghi của giáo viên/admin trong PR này: tạo/sửa câu hỏi,
  lưu trữ câu hỏi, tạo đề, tạo/khóa/đặt lại mật khẩu tài khoản. Các nút này
  vẫn ghi rõ "mô phỏng" và nằm trong PR follow-up.
- Không thêm model ghi danh lớp; mọi học viên thấy mọi đề như hiện tại.
- Không xây API REST mới.
- Không đổi luật chấm, snapshot, seed xáo trộn hay state machine.

## Anti-goals

- Không để mock lọt vào production build dưới dạng dữ liệu mặc định.
- Không đưa `isCorrect` hoặc đáp án đúng vào props client trong lúc làm bài.
- Không dùng đồng hồ client để quyết định hạn; server vẫn là nguồn duy nhất.
- Không trả Prisma object qua ranh giới server/client.

## Constraints

- **K1:** DTO của lượt làm bài chỉ có `id`, `text`, `type`, `points`,
  `options[{id, label}]`; không có `isCorrect`.
- **K2:** `expiresAt` do server đặt khi bắt đầu; mọi lần lưu và nộp kiểm tra
  hạn trong transaction. Client chỉ hiển thị.
- **K3:** Chỉ `IN_PROGRESS -> SUBMITTED` hoặc `IN_PROGRESS -> EXPIRED`; bắt
  đầu/nộp idempotent nhờ action hiện có.
- **K4:** Mỗi lần chọn lưu ngay; lỗi mạng xếp hàng IndexedDB và đẩy lại khi
  có mạng; hàng đợi bị xóa khi nộp/hết hạn/đăng xuất.
- **K5:** Chấm điểm dùng snapshot `AttemptQuestion`/`AttemptOption`; không đổi.
- **K8:** Mọi query/action giữ `requireRole`/kiểm tra sở hữu; truy cập trái
  phép trả 404 giống nhau cho mọi trường hợp.

## Approaches considered

| Option | Verdict |
|---|---|
| **A: Server Component + query/action hiện có + client island nhận DTO** | **Chọn.** Khớp `/login` và `/results`, giữ K1/K8 ở server, không thêm tầng mới. |
| B: Client fetch qua route handler mới | Loại. Lặp tầng query/quyền, tạo bề mặt DTO thứ hai dễ lộ `isCorrect`, CONTRIBUTING §2.4 cấm API REST riêng. |
| C: Giữ mock sau cờ môi trường | Loại. Hai đường code, rủi ro mock lọt production, không đáp ứng "dùng DB". |

## Decisions

### 1. Bản đồ điều hướng

| Vai trò | Điều hướng | Nguồn |
|---|---|---|
| Học viên | Thương hiệu `Trắc nghiệm` -> `/exams`; `Đề thi` -> `/exams`; `Kết quả` -> `/results`; tên + chữ cái đầu; `Đăng xuất` | SPEC §10.1 |
| Giáo viên | `Ngân hàng câu hỏi` -> `/teacher/questions`; `Danh sách đề thi` -> `/teacher/exams`; `Đăng xuất` | sidebar hiện có |
| Admin | `Người dùng` -> `/admin/users`; `Đăng xuất` | sidebar hiện có |

- Xóa `RoleSwitch.tsx` và mọi import. Lý do: một tài khoản chỉ có một vai trò;
  chuyển vai trò phải là đăng xuất rồi đăng nhập tài khoản khác.
- `AppShell` bỏ prop `role`, thêm `userName`, render `LogoutButton`.
- `TeacherShell` và `AdminShell` nhận `userName` từ layout.
- Layout `(teacher)` và `(admin)` gọi `await requireRole(...)`; layout
  `(student)` đã gọi.
- `StudentHeader` bắt buộc `userName`, bỏ `mockUser`, bỏ `RoleSwitch`, nút
  `Kết quả` thành link thật tới `/results`.

### 2. Nối dữ liệu theo route

| Route | Hiện tại | Sau thay đổi |
|---|---|---|
| `(student)/exams` | `getMockExams`, `hasMockResultForExam` | `listStudentExams()`; chia mục `Đề đang mở`, `Sắp mở`, `Đã kết thúc`; nút `Làm bài` gọi `startAttemptAction`; nút `Xem kết quả` tới lượt mới nhất |
| `(student)/results` | DB | Giữ nguyên |
| `(student)/attempts/[id]` | `AttemptView` đọc mock | Server gọi `getStudentAttempt()`; client nhận DTO |
| `(student)/attempts/[id]/result` | mock attempt/result/exam | Server gọi `getStudentResult()`; khóa đáp án theo `canReviewAnswers` |
| `(teacher)/teacher/questions` | `getMockQuestions` | `listTeacherQuestions()` |
| `(teacher)/teacher/questions/[id]` | `getMockQuestion` | `getTeacherQuestion()` |
| `(teacher)/teacher/exams` | `getMockTeacherExams` | `listTeacherExams()`; chế độ tạo đề đọc `listTeacherQuestions()` cho danh sách câu |
| `(teacher)/teacher/exams/[id]` | `getMockExamDetail` | `getTeacherExam()` |
| `(teacher)/teacher/exams/[id]/results` | `getMockResultRows` | `getTeacherExamResults()` |
| `(admin)/admin/users` | `getMockUsers` | `listUsers()` |
| `(admin)/admin/users/[id]` | `getMockUser` | `getUserAccount()` |

Ghi chú:

- Các query đã tự gọi `requireRole`, nên lớp bảo vệ vẫn giữ dù page có quên.
- `?state=empty|error` trên các trang danh sách được giữ như **bản xem trước
  trạng thái** cho demo/test; nó chỉ thay dữ liệu hiển thị, không đổi quyết
  định server. Tài liệu phải ghi rõ đây là hook demo, không phải hành vi
  production.
- `Exam` và `ExamDetail` thêm `status: 'upcoming'`; `getExamStatusConfig` có
  thêm nhánh `Sắp mở`.

### 3. Luồng làm bài

- Server Component `(student)/attempts/[attemptId]/page.tsx` gọi
  `getStudentAttempt(attemptId)`; query đã tự chuyển sang trang kết quả nếu
  lượt không còn `IN_PROGRESS` hoặc đã quá hạn.
- `AttemptView` nhận `{ attempt, examTitle, questions }` và không import mock.
- Mỗi lần chọn/bỏ chọn đáp án:
  1. Cập nhật state cục bộ ngay để UI phản hồi.
  2. Nếu đang mô phỏng offline (`?state=offline`) hoặc `navigator.onLine` sai:
     ghi vào IndexedDB bằng `savePendingAnswer`, hiện "Chưa lưu".
  3. Ngược lại gọi `saveAnswerAction`; thành công thì `removeQueuedAnswer` và
     hiện "Đã lưu"; lỗi mạng thì xếp hàng IndexedDB; `terminal` thì xóa hàng
     đợi và chuyển trang kết quả.
- Khi mount: `cacheAttempt`, khôi phục câu đang làm từ IndexedDB, và đẩy lại
  các đáp án đang chờ.
- Sự kiện `online`: đẩy lại hàng đợi; `offline`: hiện banner và chuyển sang
  chế độ xếp hàng.
- `Timer` thêm callback `onNear` (một lần khi còn <= 300 giây) và `onExpire`
  (một lần khi về 0). `onExpire` gọi `submitAttemptAction` để server chốt
  `EXPIRED`, xóa hàng đợi, rồi chuyển trang kết quả.
- Nộp bài: `submitAttemptAction`, xóa hàng đợi, chuyển trang kết quả.
- `AttemptHeader` nhận `examTitle` thay vì đọc `getMockExam`.
- `?state=near|offline|expired` chỉ còn là **bản xem trước tĩnh**: không gọi
  `saveAnswerAction`/`submitAttemptAction`, không xóa hàng đợi IndexedDB.
  Chỉ dữ liệu thật và sự kiện mạng mới kích hoạt ghi server (quyết định §7.3).

### 4. Trang kết quả

- `getStudentResult` sửa `questionId` thành id thật và thêm `questionText`
  (hiện tại đang gán `question.text` vào `questionId`, làm khóa React trùng
  nội dung và sai nghĩa).
- `Result` thêm `questionText` trong `breakdown`.
- Nếu `canReviewAnswers === false`: render `LockedResultScreen` với điểm, thời
  điểm nộp, và mốc mở đáp án (`revealAt`).
- Nếu `true`: render `ResultSummary` + `ResultTable`; `ResultSummary` nhận
  `examTitle` và `stats` tính từ dữ liệu, không đọc mock.
- Bỏ `?state=locked`; trạng thái khóa suy ra từ dữ liệu.

### 5. Seed và E2E

- Seed hiện có 10 tài khoản: `admin`, `admin2`, `admin3`; `teacher`,
  `teacher2`, `teacher3`; `student`, `student2`, `student3`; và `locked`
  (STUDENT, `locked: true`). Mật khẩu chung `Demo@12345`.
- `teacher2` và `teacher3` có ngân hàng riêng (2 câu, 1 đề) để kiểm tra quy tắc
  chỉ thấy dữ liệu của mình; mỗi đề có một lượt đã nộp của học viên.
- Seed có đề mở (`seed_exam_mock`), đề đã đóng (`seed_exam_closed`), đề sắp mở
  (`seed_exam_upcoming`), đề xem được đáp án (`seed_exam_review`), lượt
  `SUBMITTED` và `EXPIRED`.
- `e2e/global-setup.ts` dùng `pg` tạo lại một đề luyện tập 30 câu cố định
  (`e2e_exam_practice`) với `maxAttempts` lớn, và **mỗi test cần lượt làm bài
  dùng một tài khoản học viên riêng** do setup tạo, để `fullyParallel` với hai
  project không dùng chung một lượt `IN_PROGRESS` (quyết định §7.1).
- Global setup **fail-fast** nếu `DATABASE_URL` không trỏ tới database
  `exam_e2e`; không bao giờ ghi/xóa trên `exam_dev` (quyết định §7.4).
- Helper E2E thêm `loginAsTeacher`, `loginAsAdmin`, `startPracticeAttempt`
  (đăng nhập học viên, mở đề luyện tập, trả URL lượt vừa tạo).
- Test dùng id thật lấy từ URL; bỏ mọi `e-1`, `a-1`, `q-1`, `u-1`.
- Test offline dùng `context.setOffline(true)` thay vì chỉ dựa vào query.
- Test hết hạn dùng fixture cập nhật `expiresAt` về quá khứ rồi tải lại, để
  server chốt `EXPIRED`.
- Các test hình học giữ nguyên tiêu chí 44 px, không chồng lấn, màu cảnh báo;
  chỉ đổi nguồn dữ liệu và số câu kỳ vọng.

### 6. Tài liệu cập nhật

- `docs/HANDOVER.md`: trạng thái mới, việc còn lại của form ghi giáo viên/admin.
- `docs/ARCHITECTURE.md`: luồng request của màn làm bài và trang kết quả.
- `docs/MOCKUPS.md`: khác biệt điều hướng (bỏ role switch, thêm đăng xuất).
- `docs/PERMISSIONS.md`: xác nhận guard ở layout.
- `AI_LOG.md`, `docs/reviews/` theo quy trình.
- `README.md` nếu lệnh chạy E2E thay đổi.

## What is left to the builder

- Cách chia component nhỏ để giữ file dưới 200 dòng.
- Tên hàm/hằng và vị trí helper E2E.
- Chi tiết CSS của banner offline và trạng thái "Sắp mở".
- Thứ tự commit đỏ/xanh cho các test K2/K3/K4.

## Risks

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Lộ đáp án khi chuyển DTO | Cao | DTO tường minh, test quét props/HTML, không spread Prisma |
| Lưu đáp án sau hạn | Cao | `saveAnswerAction` đã kiểm tra trong transaction; test fake timer |
| Mất đáp án khi mạng đứt | Cao | Lưu ngay + IndexedDB + đẩy lại khi online + E2E offline |
| Nộp/bắt đầu song song | Cao | Action hiện có dùng transaction Serializable + unique; test PostgreSQL thật |
| E2E phụ thuộc thời gian | Trung bình | Fixture `expiresAt`, không chờ đồng hồ thật |
| PR vượt 800 dòng | Trung bình | Ghi rõ trong PR; tách follow-up cho form ghi |

## Testing plan

- Unit: `Result` mới, `getExamStatusConfig('upcoming')`, `remainingSeconds` và
  callback `Timer`.
- Component: `AttemptView` lưu ngay, banner offline, nút nộp; `ResultSummary`
  có/không `stats`; `StudentHeader` có `Đăng xuất` và link `Kết quả`.
- Integration PostgreSQL: bắt đầu/nộp song song, lưu sau hạn (đã có, giữ xanh).
- E2E: điều hướng theo vai trò, đăng xuất, học viên mở đề thật, chọn đáp án,
  tải lại còn đáp án, offline rồi online, nộp bài, kết quả khóa và mở, giáo
  viên/admin đọc DB, quét HTML không chứa `isCorrect`.

## 7. Quyết định sau builder check

Một agent đọc thiết kế như người triển khai và nêu tám điểm phải chốt. Chủ dự
án đã duyệt toàn bộ cách xử lý dưới đây (2026-12-03).

1. **Cô lập E2E song song.** `playwright.config.ts` bật `fullyParallel` với hai
   project và mọi test đăng nhập cùng `student`; `startAttemptAction` dùng lại
   lượt `IN_PROGRESS`. Vì vậy `e2e/global-setup.ts` tạo một tài khoản học viên
   riêng cho mỗi test cần lượt làm bài (cùng mật khẩu demo), và test đăng nhập
   bằng tài khoản đó. Không dùng `test.describe.serial` để che lỗi.
2. **Đề đang có lượt `IN_PROGRESS`.** `listStudentExams()` đã trả
   `activeAttemptId`; thẻ đề hiện nút thứ ba **Làm tiếp** trỏ tới lượt đó thay
   vì ẩn hành động khi đã hết lượt (SPEC D-13). `hasResult` chỉ tính lượt
   `SUBMITTED`/`EXPIRED`.
3. **Trạng thái xem trước `?state=`.** Chỉ là bản tĩnh: không lưu, không nộp,
   không xóa hàng đợi. Đây là quyết định an toàn K2/K3, có test riêng.
4. **Database cho E2E.** Chỉ `exam_e2e`. Global setup dừng ngay nếu
   `DATABASE_URL` trỏ database khác; thêm script tài liệu hóa cách tạo/migrate/
   seed `exam_e2e` ở local. Không xóa gì trên `exam_dev`.
5. **Câu hỏi đã lưu trữ.** FR-07 và SPEC D-08 thắng: câu lưu trữ không hiện
   trong ngân hàng, nên bỏ assertion badge "Đã lưu trữ" trong E2E và không mở
   rộng query.
6. **Tài khoản bị khóa.** Seed thêm `locked` (STUDENT, `locked: true`) để bảng
   admin có badge "Đã khóa".
7. **Mục "Tạo đề thi" trên điều hướng.** Bỏ khỏi sidebar theo yêu cầu; chế độ
   tạo đề vẫn mở được bằng nút trên `/teacher/exams`, và E2E đổi sang bấm nút
   đó. Form ghi vẫn là mô phỏng trong PR này.
8. **Kết quả của giáo viên.** `getTeacherExamResults()` lọc
   `SUBMITTED`/`EXPIRED`; bảng không hiện lượt đang làm, và kiểu `ResultRow`
   giữ nguyên.
