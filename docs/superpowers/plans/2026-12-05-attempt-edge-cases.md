# Kế hoạch: đóng ca biên K3 và K4/D-21

> **Cho agent:** thực hiện theo `superpowers:executing-plans` hoặc `superpowers:subagent-driven-development`. Theo dõi bằng checkbox `- [ ]`.

**Mục tiêu:** một PR chứng minh K3 bằng E2E hai tab nộp đồng thời và đóng đường mất im lặng của D-21 (đáp án chọn ngoại tuyến, đẩy lên sau `expiresAt`).

**Kiến trúc:** giữ nguyên server; thêm state client cho hàng đợi và mất mạng, chặn điều hướng khi còn đáp án chờ, và cho trang kết quả báo số câu chưa lưu trước khi xóa.

**Spec:** `docs/superpowers/specs/2026-12-05-attempt-edge-cases-design.md`.

**Nhánh:** `fix/attempt-edge-cases-k3-k4`, tạo từ `origin/main` (`eb26ddf`).

## Ràng buộc chung

- Chỉ chữ Việt/Anh trong file và commit; chạy `npm run check:language`.
- Không `any`, không `@ts-ignore`, không comment thừa.
- Mọi kết luận phải có output kèm `EXIT=`, thu bằng Node `spawnSync` (`encoding: 'utf8'`, `NO_COLOR=1`).
- Không `prisma migrate reset`; chỉ dùng `exam_test` và `exam_e2e`.
- Không sửa `finalizeAttempt`/`saveAnswer` trừ khi test đỏ chứng minh lỗi.

## Review focus

- Hai tab có thể tạo hai dòng điểm hoặc hai lần chấm — test phải kiểm tra DB, không chỉ UI.
- Modal D-21 có thể bị điều hướng 30 giây che mất — test phải chứng minh không điều hướng khi còn hàng đợi.
- Nút nộp bị vô hiệu có thể kẹt sau khi có mạng — test phải bật lại.
- Trang kết quả có thể xóa hàng đợi trước khi đọc — test phải thấy thông báo.
- K1: thông báo mới không được chứa id/nhãn đáp án đúng.

---

### Task 1: Viết test đỏ (component + E2E + helper)

**Files:**
- Modify: `e2e/helpers/attempt-fixture.ts`
- Modify: `src/features/attempts/components/AttemptView.test.tsx`
- Create: `src/features/attempts/components/AttemptQueueCleanup.test.tsx`
- Create: `e2e/attempt-edge-cases.spec.ts`

**Interfaces:**
- `readAttemptRow(attemptId: string): Promise<{ status: string; score: number | null; submittedAt: string | null; attemptCount: number; answerCount: number } | null>`.
- `AttemptQueueCleanup` nhận `{ attemptId: string; status: 'SUBMITTED' | 'EXPIRED' }`.

- [x] **Step 1: Thêm helper đọc DB**

Trong `e2e/helpers/attempt-fixture.ts`, thêm `readAttemptRow` dùng `getClient()` sẵn có. Một query trả `status`, `score`, `submittedAt`, số `Attempt` cùng `examId` và số `AttemptAnswer` cùng `attemptId`.

- [x] **Step 2: Test component S4 và nộp bài**

Trong `AttemptView.test.tsx` thêm hai test:
1. `'cảnh báo số câu chưa lưu khi mất mạng và vô hiệu nút nộp bài'`: cho `saveAnswerAction` reject; bấm "Đáp án A"; chờ `role="alert"` chứa `'1 câu chưa lưu trước khi hết giờ sẽ không được tính.'`; mọi nút "Nộp bài" bị `toBeDisabled()`.
2. `'không tự chuyển trang khi hết hạn mà còn đáp án chờ'`: mock `fetch` theo URL (clock trả đã hết hạn, answers trả `{ status: 'terminal' }`), `getQueuedAnswers` trả một câu; render; chờ modal chứa `'1 câu chưa lưu trước khi hết giờ không được tính.'`; `router.replace` không được gọi.

- [x] **Step 3: Test component trang kết quả**

Tạo `AttemptQueueCleanup.test.tsx`: mock `getQueuedAnswers` trả 2 câu, `clearAttemptQueue` là `vi.fn`; render với `status="EXPIRED"`; chờ `role="status"` chứa `'2 câu chưa lưu trước khi hết giờ không được tính.'`; `clearAttemptQueue` được gọi.

- [x] **Step 4: Viết E2E**

Tạo `e2e/attempt-edge-cases.spec.ts` với hai test theo spec mục 5.1 và 5.2:
- `'hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả'`.
- `'đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ'`.

Dùng `loginAsUsername`, `seedAttempt`, `expireAttempt`, `readAttemptRow`; luôn `context.setOffline(false)` và `fixture.cleanup()` trong `finally`.

- [x] **Step 5: Chạy đỏ và lưu output**

Chạy `npm test -- src/features/attempts/components/AttemptView.test.tsx src/features/attempts/components/AttemptQueueCleanup.test.tsx` (kỳ vọng `EXIT=1`).
Chạy `npm run build` rồi `DATABASE_URL=...exam_e2e npm run test:e2e -- attempt-edge-cases.spec.ts` (kỳ vọng test D-21 đỏ; test hai tab có thể xanh ngay, ghi rõ).

- [x] **Step 6: Commit test đỏ**

`git add ... && git commit -m "test(attempts): cover two-tab submit and offline expiry edge cases"`.

---

### Task 2: Sửa `AttemptView` và `AttemptHeader`

**Files:**
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`

- [x] **Step 1: Đếm câu chưa lưu và theo dõi mất mạng**

Khởi tạo `offline` từ `navigator.onLine`; nghe `offline` để bật, `online` để đẩy hàng đợi. Khi boot đọc hàng đợi, đánh dấu các câu đó `savedByQuestion = false`. Tính `unsavedCount` từ `savedByQuestion`.

- [x] **Step 2: Làm `runFlush` trả kết quả**

Đổi `flushRef` thành `() => Promise<FlushOutcome>` với `'done' | 'terminal' | 'offline' | 'error' | 'not-found'`. Chỉ một promise đẩy tại một thời điểm. Khi terminal, giữ thông báo `"N câu chưa lưu trước khi hết giờ không được tính."`.

- [x] **Step 3: Chặn điều hướng khi còn hàng đợi hoặc còn modal**

Trong `resyncClock`, nếu đã có `terminalMessage`, không điều hướng. Nếu hàng đợi còn câu, đẩy trước; chỉ `router.replace` khi kết quả `done` và hàng đợi rỗng.

- [x] **Step 4: Nộp bài**

Nếu `offline`, đặt lỗi `'Không có kết nối. Kết nối lại để nộp bài.'` và không gọi server. Nếu online, đẩy hàng đợi trước; nếu còn câu chưa đẩy được thì dừng. Bỏ `clearAttemptQueue` khỏi `submit` để trang kết quả đọc và báo trước khi xóa.

- [x] **Step 5: Banner S4 và nút vô hiệu**

Banner offline hiện thêm `"N câu chưa lưu trước khi hết giờ sẽ không được tính."` khi `unsavedCount > 0` và `"Kết nối lại để nộp bài."`. `AttemptHeader` nhận `submitDisabled`; cả nút header và nút trong panel đều `disabled` khi `offline` hoặc `submitting`.

---

### Task 3: Trang kết quả báo số câu chưa lưu

**Files:**
- Modify: `src/features/attempts/components/AttemptQueueCleanup.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`

- [x] **Step 1: Đọc trước khi xóa**

`AttemptQueueCleanup` nhận `status`; đọc `getQueuedAnswers`; nếu còn câu thì hiện `role="status"` với câu S5 (EXPIRED) hoặc `"N câu chưa lưu đã không được tính."` (SUBMITTED); sau đó `clearAttemptQueue`.

- [x] **Step 2: Truyền `status`**

Trang kết quả truyền `result.status` vào `AttemptQueueCleanup`.

---

### Task 4: Chạy xanh và kiểm chứng

- [x] **Step 1: Unit/component xanh**

`npm test -- src/features/attempts/components/AttemptView.test.tsx src/features/attempts/components/AttemptQueueCleanup.test.tsx`.

- [x] **Step 2: E2E xanh**

`npm run build` rồi `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/exam_e2e?schema=public NO_COLOR=1 npm run test:e2e -- attempt-edge-cases.spec.ts student-attempt.spec.ts k1-answer-leak.spec.ts`.

- [x] **Step 3: Toàn bộ test**

`npm test` với `DATABASE_URL` trỏ `exam_test`; `npm run test:e2e` với `exam_e2e`.

---

### Task 5: Tài liệu, review, PR

**Files:**
- Modify: `docs/HANDOVER.md`, `docs/REQUIREMENTS.md`, `docs/SECURITY.md`, `docs/SPEC.md`, `AI_LOG.md`
- Create: `docs/reviews/2026-12-05-requesting-code-review-k3-k4.md`

- [x] **Step 1: Cập nhật docs**

Đánh dấu mục 3.2 trong HANDOVER; cập nhật dòng K3/K4 trong REQUIREMENTS và T-03 trong SECURITY; cập nhật checklist nghiệm thu SPEC nếu đủ bằng chứng; thêm entry AI_LOG với prompt nguyên văn, việc đã tự kiểm, "AI sai ở đâu", finding nhận/bác và giới hạn.

- [x] **Step 2: Review**

Load `requesting-code-review`, dispatch reviewer độc lập, đọc lại source cho từng finding, lưu kết quả vào `docs/reviews/2026-12-05-requesting-code-review-k3-k4.md` theo template, ghi rõ base/head SHA.

- [x] **Step 3: Clean-state**

`rm -rf .next`, `npm ci`, `npm run db:generate`, rồi `lint`, `typecheck`, `test`, `format:check`, `check:language`, `build`, `test:e2e` với `exam_e2e`. Thu toàn bộ output bằng Node `spawnSync` và dán vào PR.

- [ ] **Step 4: PR**

Push nhánh, `gh pr create --base main` với body theo `docs/CONTRIBUTING.md`, dán đầy đủ output kèm `EXIT=`, link review và AI_LOG. Trả link PR cho người dùng.
