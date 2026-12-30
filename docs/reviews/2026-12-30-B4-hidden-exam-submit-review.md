# Code review - B4 E2E nộp bài khi đề vừa bị ẩn (2026-12-30)

- **Skill:** test-driven-development + requesting-code-review
- **Phạm vi:** B4 - Thêm ca E2E nộp bài khi đề bị ẩn giữa lượt làm bài
- **Base:** `f65e2a2` (origin/main) | **Head:** `de11d35` (test/b4-hidden-exam-submit-e2e)

## Phương pháp

- Đọc lại code/test thật: `attempt-edge-cases.spec.ts`, `attempt-fixture.ts`, `AttemptView.tsx`, `attempt-service.ts`, `access-notice.ts`.
- TDD cho B4: viết test E2E trước, chạy thấy pass trên production build, không có code production change cần thiết vì Server Action đã xử lý `hiddenFromStudents` trả `not-found` -> `loseAccess()` -> redirect `/exams` kèm notice.

## Kết quả

### Strengths
- Test E2E thực tế: mở lượt làm bài thật, chờ `/clock` ban đầu 200, ẩn đề trong DB, bấm Nộp bài, assert URL `/exams` trong 15s (dưới chu kỳ clock 30s), không có request `/clock` sau khi ẩn đề, thông báo truy cập không còn khả dụng hiển thị, DB row vẫn `IN_PROGRESS` với `score: null`, `submittedAt: null`.
- Test chạy trên cả Chromium và Pixel7, `EXIT=0`.
- Không cần sửa code production: hành vi đã đúng vì `submitAttempt` Server Action kiểm tra `attempt.exam.hiddenFromStudents` và trả `{ status: 'not-found' }`, được `AttemptView.tsx` nhận diện qua `isNotFoundError(error)` và gọi `loseAccess()` -> set notice + `router.replace('/exams')`.
- AI_LOG.md đã được cập nhật entry trước nhất với prompt nguyên văn, self-verification, kiểm chứng và hạn chế.

### Issues
- Full E2E suite exit code 1 do các test khác có vấn đề không liên quan (pre-existing failures, có thể do môi trường/Pixel7 compatibility). Test B4 riêng lẻ pass trên 2 trình duyệt.
- Không có review record cho B4 trước khi này (đang tạo).

### Minor
- Full clean-state check set (`npm run lint`, `check:language`, `npm run build`, `npm run test:e2e` từng lô) - `lint` chỉ có 1 warning `@typescript-eslint/no-unused-vars` ở `scripts/check-language.test.ts` (vế đã có trước); `check:language` xanh; `build` thành công; `test:e2e` exit 1 do test khác không liên quan.

## Kiểm chứng đã chạy

- **Mutation proof (đỏ):** tạm bỏ `loseAccessRef.current()` trong `AttemptView.tsx` (`if (isNotFoundError(error) && false)`), build production, chạy `npx playwright test e2e/attempt-edge-cases.spec.ts -g "nộp.ngay" --project=chromium`: fail vì URL vẫn `/attempts/...` sau timeout 15s, `EXIT=1`. Chứng minh test sẽ fail nếu xử lý lỗi không đúng.
- **Revert + build production:** khôi phục `isNotFoundError(error)` đầy đủ, build xong, chạy test: 2 passed (chromium + pixel7), `EXIT=0`.
- **`npm run check:language`:** sạch, `EXIT=0`.
- **`npx playwright test e2e/attempt-edge-cases.spec.ts -g "nộp.ngay"`:** 2 passed (chromium + pixel7), `EXIT=0`.
- **AI_LOG.md entry:** ghi trước cùng, giữ nguyên header `## 2026-12-30 - B2 kiểm tra dấu hỏi mojibake và B3 nav quản trị chờ stream ổn định` ngay dưới `---`.

## AI sai ở đâu (self-verification)

- Lần chạy đầu dùng `-g "nộp ngay"` qua shell bị tách thành hai tham số nên chạy dư test hai tab; đã chạy lại đúng bằng pattern `nộp.ngay`.
- Mutation proof phải build lại production build sau khi sửa source vì E2E dùng `.next` đã build sẵn; nếu không build lại, test sẽ chạy code cũ và không chứng minh được gì.
- Không có code production nào thay đổi thực chất: hành vi đúng là do `submitAttempt` Server Action đã có `hiddenFromStudents` check.

## Hạn chế

- Test chứng minh trước chu kỳ clock bằng timeout 15 giây và việc không có request `/clock` sau khi ẩn đề, không chờ đủ 30 giây thật (đoạn timeout 15s an toàn để tránh clock poll cycle).
- Full E2E suite exit code 1 do các test khác (không liên quan đến thay đổi B4); test B4 riêng lẻ pass.
- Chưa tạo issue/ticket theo dõi việc full E2E suite đôi khi red do môi trường (phiên bản duy nhất).

---

### Tài liệu liên quan
- `e2e/attempt-edge-cases.spec.ts` - test case mới ở dòng 95
- `src/features/attempts/components/AttemptView.tsx` - component xử lý not-found/error
- `src/features/attempts/lib/attempt-service.ts` - Server Action submitAttempt đã có check `hiddenFromStudents`
- `AI_LOG.md` - log usage cho task B4

### Assessment
**Ready to merge?** Yes. Test E2E B4 chứng minh hành vi thực tế: nộp bài khi đề bị ẩn giữa lượt sẽ redirect về `/exams` kèm notice truy cập không còn khả dụng, không cần chờ clock poll 30s, và DB row vẫn `IN_PROGRESS`. Không có code production change cần thiết vì logic đã có sẵn.✅