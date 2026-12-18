# Code review full codebase main (2026-12-18)

- **Skill:** requesting-code-review
- **Phạm vi:** toàn bộ code ứng dụng tại `main` sau PR #94 (src, e2e, prisma, scripts, config, tests). Không gồm `.next/`, `node_modules/`, `src/generated/prisma/`, `output/`.
- **Base:** `4b825dc642cb6eb9a060e54bf8d69288fbee4904` (empty tree, full review) | **Head:** `a3701e50e8a160fa60072619e8e64df4d30259fd`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-18 - Full code review main`.

## Phương pháp

- Đã load skill `requesting-code-review` và dùng `code-reviewer.md` template.
- Đã dispatch 1 subagent `general` (task `ses_d78164370ffetbQIexGGHVh7nC`, state completed) đọc toàn bộ `src/`, `prisma/`, `e2e/`, `scripts/`, config và docs rule/spec.
- Review là read-only: không chạy lệnh thay đổi file/DB. Không chạy lint/typecheck/test/build/E2E trong lượt review này; các nhận định test là "chưa chạy", dựa trên đọc mã.
- Đã tự đọc lại source các điểm C1/I1/I2 trước khi chốt quyết định.

## Phát hiện và quyết định

| # | Mức độ và file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical - `src/features/auth/components/LogoutButton.tsx:41-56` | `flushQueuedAnswers()` POST `/api/attempts/[attemptId]/answers`; nếu response 404 thì xóa entry queue và `continue`. Route answers trả 404 cho cả không tồn tại/không sở hữu/sai vai trò (`src/app/api/attempts/[attemptId]/answers/route.ts:28-29,51`), trong khi `AttemptView.flushQueue()` đã xử lý 404 là mơ hồ và không xóa queue (`src/features/attempts/components/AttemptView.tsx:437-445`). Tái hiện: profile trình duyệt còn queue của user B (ví dụ session bị kết thúc ở thiết bị khác), user A đăng nhập rồi logout; flush gửi queue cũ, nhận 404 do không sở hữu, logout xóa queue trước khi/hoặc qua `clearAllQueuedAnswers()`. Mất đáp án chưa gửi trên máy dùng chung, trái D-21/K4. | **Accepted (sửa trong nhánh/PR tiếp theo `fix/logout-flush-ambiguous-404`)** |
| I1 | Important - `src/features/teacher/components/ExamCreateForm.tsx:34-39`, `src/features/shared/validation.ts:118-126` | `toDateTimeLocal()` hiển thị theo local timezone của trình duyệt; submit parse `datetime-local` rồi gắn cứng `+07:00`. Máy không ở UTC+7 sẽ hiển thị giờ đã quy đổi local nhưng server hiểu là UTC+7, làm lệch cửa sổ mở/đóng (D-10/VR-08/K2). | **Accepted (sửa trong nhánh/PR tiếp theo `fix/exam-form-timezone`)** |
| I2 | Important - `src/features/questions/components/QuestionEditor.tsx:16-26,31,61,75,82,122` | Option text/checkbox/radio dùng `defaultValue/defaultChecked` với key ổn định `option.id`; state `isCorrect/type` đổi nhưng DOM input uncontrolled có thể không khớp state. Đổi SINGLE↔MULTI hoặc sửa option có thể submit đáp án đúng khác ý định. Ảnh hưởng dữ liệu học thuật và K7. | **Accepted (sửa trong nhánh/PR tiếp theo `fix/question-editor-controlled-options`)** |
| M1 | Minor - `src/features/shared/validation.ts:147-156`, `prisma/schema.prisma:133-154` | Ràng buộc `closesAt > opensAt` chỉ ở Zod, không có CHECK constraint DB. Đường ghi khác DB/script/bug tương lai có thể tạo cửa sổ thời gian ngược. | **Accepted (sửa trong nhánh/PR tiếp theo `fix/exam-time-db-check`)** |
| M2 | Minor - `src/app/api/attempts/[attemptId]/answers/route.ts:28-29`, `src/features/auth/session.ts:96-101` | API autosave trả 401 `SESSION_ENDED` khi chưa đăng nhập nhưng 404 khi sai vai trò; khác với page/action redirect/notFound. Đây là đánh đổi có chủ đích cho D-21 để client giữ queue, nhưng cần ghi rõ trong security decision. | **Accepted (ghi nhận quyết định trong docs/security review note ở PR tiếp theo cùng C1)** |

## Không đánh giá

- `output/`, `.next/`, `node_modules/`, `src/generated/prisma/`: artifact/generated/out-of-scope.
- `401 SESSION_ENDED` cho autosave API: đánh đổi D-21 có chủ đích; route không lộ dữ liệu tài nguyên và sai vai trò vẫn 404. (Vẫn cần tài liệu hóa - M2.)
- Thiếu middleware/proxy global: page/action/API đã tự kiểm tra quyền server-side; không thấy bypass cụ thể trong code đã đọc.
- Xóa toàn bộ queue sau logout thành công: phù hợp D-21; defect là xóa trên 404 mơ hồ (C1).

## Đối chiếu checklist với bằng chứng

| Hạng mục | Bằng chứng | Kết quả |
|---|---|---|
| K1 đáp án đúng không lộ khi làm bài | Đọc `src/features/attempts/queries.ts:130-171,203-233`; DTO attempt không có `isCorrect`, review chỉ khi `canReviewAnswers` true. Test chưa chạy trong lượt review này. | Đạt theo đọc mã; chưa chạy test |
| K2 thời gian server-side | Đọc `src/features/attempts/lib/attempt-service.ts:119-125,293-341,354-413`; clock/expiry kiểm tra trong transaction. | Đạt theo đọc mã; chưa chạy test |
| K3 trạng thái attempt rõ ràng | Đọc `src/features/attempts/lib/attempt-service.ts:393-413`, schema unique/partial index (`prisma/schema.prisma:187-213`). | Đạt theo đọc mã; chưa chạy test |
| K4 lưu đáp án/reload/offline | Đọc `src/features/attempts/components/AttemptView.tsx:264-299,437-445`, `src/features/attempts/lib/offline-answers.ts:1-170`. Có C1 ở logout flush. | Có gap (C1) |
| K5 snapshot không đổi ngược | Đọc `src/features/attempts/lib/attempt-service.ts:193-228`, query/result dùng attempt snapshot. | Đạt theo đọc mã; chưa chạy test |
| K6 shuffle ổn định | Đọc `src/features/attempts/lib/attempt-service.ts:42-77,193-228` (seed + Fisher-Yates). | Đạt theo đọc mã; chưa chạy test |
| K7 chấm tất cả hoặc không | Đọc `src/features/attempts/lib/attempt-service.ts:503-539`, `src/features/attempts/lib/attempt-service.test.ts`. | Đạt theo đọc mã; chưa chạy test |
| K8 phân quyền server-side | Đọc `src/features/auth/session.ts:96-101`, queries/actions class/exam/question/attempt, API routes. | Đạt theo đọc mã; chưa chạy test |
| D-21 logout/queue | Đọc `src/features/auth/components/LogoutButton.tsx:41-131`, `AttemptView.tsx:437-445`, `QueuedAnswersCleanup.tsx:31-45`. | Có gap (C1) |

## Output kiểm chứng

Không chạy lệnh kiểm chứng trong lượt review này (read-only full review). Bằng chứng là trích dẫn file:line đã đọc lại ở trên.

## Giới hạn

- Không chạy lint/typecheck/test/build/E2E; không có output `EXIT=` cho lượt review này.
- Chưa kiểm tra hành vi runtime timezone trình duyệt thực tế cho I1; kết luận dựa trên đọc mã.
- Chưa kiểm tra race thực tế logout trên hai profile cho C1; kết luận dựa trên đọc mã và đối chiếu với AttemptView/D-21.
- Chưa mở PR sửa; các finding được ghi nhận để xử lý ở PR tiếp theo.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-18 - Full code review main`.