# Code review — A1 mở rộng: khóa gia hạn `closesAt` sau khi lộ đáp án (2026-12-10)

- **Skill:** requesting-code-review
- **Phạm vi:** hai commit `88ce905..31a97eb` của nhánh `fix/a1-extension-guard` (test đỏ + guard trong `saveExamAction`), kèm phần bổ sung sau review tại `2866a5f`.
- **Base:** d10b666 | **Head:** 31a97eb (review), 2866a5f (sau khi xử lý finding)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-10 - A1 mở rộng: khóa gia hạn closesAt sau khi lộ đáp án`.

## Phương pháp

- Dispatch một subagent review độc lập theo `requesting-code-review` (template `code-reviewer.md`), giao đúng dải `d10b666..31a97eb`, yêu cầu nêu "declined to judge" trước khi kết luận.
- Reviewer đọc lại source thật: `src/features/exams/actions.ts`, describe A1 trong `src/features/attempts/queries.integration.test.ts`, đối chiếu công thức `revealAt` ở `src/features/attempts/queries.ts:164-171` và D-03-01 trong spec.
- Tác giả đọc lại từng finding trên source trước khi quyết định; không nhận đề xuất nào mà không đọc code.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| R1 | Important · `src/features/attempts/queries.integration.test.ts:461-543` | Thiếu test "gia hạn hợp lệ vẫn được phép": đảo chiều so sánh hoặc tính `revealAt` từ giá trị mới vẫn làm suite xanh; ca rút ngắn không chứng minh nhánh cho phép. | **Accepted (sửa trong nhánh, commit 2866a5f)** — thêm 2 test: `closesAt` còn tương lai, và `closesAt` đã qua nhưng còn lượt `IN_PROGRESS` ghi được (`expiresAt > now`). |
| R2 | Minor · `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md:114,122,141,147` | Lệnh Run/git add còn trỏ `src/features/exams/actions.integration.test.ts` không tồn tại; executor sau sẽ chạy sai file. | **Accepted (sửa trong nhánh, commit 2866a5f)** — thay toàn bộ bằng `src/features/attempts/queries.integration.test.ts`. |
| R3 | Minor · `src/features/exams/actions.ts:58-75` vs `:77-92` | TOCTOU: guard đọc `closesAt`/`expiresAt` ngoài transaction ghi; hai lần lưu đồng thời cùng giáo viên mới tái hiện được, và plan cho phép đọc trước khi update. | **Rejected** — đúng D-03-01/plan (query `revealAt` trước `update`); cửa sổ cần hai lần lưu song song của cùng tài khoản, không tạo lộ đáp án mới; ghi vào mục Giới hạn. |
| R4 | Minor · `src/features/exams/actions.ts:64-68` | Đề đóng trong quá khứ nhưng chưa từng có lượt nào vẫn bị chặn gia hạn vì `revealAtBefore = closesAt <= now`. | **Rejected** — công thức `max(closesAt, expiresAt live)` là D-03-01 đã duyệt; đổi hành vi là thay đổi spec ngoài Task 1 và không có rủi ro K1 (chưa ai thấy đáp án). Ghi vào Giới hạn để mentor quyết. |
| R5 | Minor · `src/features/attempts/queries.integration.test.ts:534-541` | Chỉ khẳng định `ok === false` và `closesAt` không đổi; không kiểm tra `message`. | **Accepted (sửa trong nhánh, commit 2866a5f)** — thêm `expect(state.message).toBeTruthy()`. |
| R6 | Minor · `AI_LOG.md`, `docs/reviews/` | Hai commit chưa có log/review theo AGENTS.md rule 4 và 12. | **Accepted** — thêm entry `AI_LOG.md` và file review này trong cùng PR. |

## Không đánh giá

- Gia hạn `durationMinutes`/`allowReview`/`opensAt` khi lượt đang chạy: `startAttempt` chặn theo `closesAt`, lượt đang chạy đã snapshot `expiresAt`/`allowReview`; không phải lỗ hổng A1.
- Lệch múi giờ `+07:00` cứng ở server so với offset trình duyệt: có từ `main`, ngoài phạm vi PR.
- Lost-update giữa hai `saveExamAction` đồng thời trên field khác: hành vi có sẵn, không do PR này sinh ra.
- E2E cho đường lộ đáp án: plan yêu cầu integration test, không yêu cầu E2E.
- Mutation proof: chỉ bắt buộc cho chuỗi B; A1 dùng commit test đỏ, đã có.
- Vị trí file test (`queries.integration.test.ts` thay vì `exams/actions.integration.test.ts`): đã chấp nhận trước review, plan đã sửa.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Chặn gia hạn sau khi đáp án đã mở | `chặn gia hạn closesAt sau khi đáp án đã mở` trong `queries.integration.test.ts` | đạt (10/10 test file `EXIT=0`) |
| Vẫn cho gia hạn khi chưa lộ đáp án | `vẫn cho gia hạn khi đáp án chưa mở vì closesAt còn ở tương lai`; `vẫn cho gia hạn khi còn lượt IN_PROGRESS ghi được sau mốc closesAt` | đạt (10/10 test file `EXIT=0`) |
| Không hồi quy A1 core + K5 | Toàn bộ `npm test`: 60 file / 359 test pass | đạt (`EXIT=0`) |
| Không lộ đáp án qua HTML/RSC/phản hồi (K1) | E2E `k1-answer-leak.spec.ts` trên `exam_e2e`, 90/90 pass | đạt (`EXIT=0`) |
| Ủy quyền server-side giữ nguyên (K8) | `requireRole('TEACHER')` + `authorId: session.id` + `notFound()` đồng nhất ở `actions.ts:28-46`; review xác nhận | đạt (đọc source) |
| Bộ kiểm tra đầy đủ trên trạng thái sạch | Log đầy đủ ở phần dưới (worktree `verify-a1b` tại `2866a5f`) | đạt (`SUMMARY_EXIT=0`) |

## Output kiểm chứng

Chạy trong worktree sạch `C:\Users\Hello\AppData\Local\Temp\opencode\verify-a1b` tại commit `2866a5f`
(tạo bằng `git worktree add`, `npm ci`, `.next` đã xóa trước khi chạy), bằng Node `spawnSync` UTF-8,
log lưu tại `C:\Users\Hello\AppData\Local\Temp\opencode\verify-a1b-full.log`:

- `npm-ci`: `EXIT=0`
- `test-db-migrate` (`exam_test`): `EXIT=0`
- `db-generate`: `EXIT=0`
- `lint`: `EXIT=0`
- `typecheck`: `EXIT=0`
- `test`: 60 file / 359 test pass, `EXIT=0`
- `format`: `EXIT=0`
- `build`: `EXIT=0`
- `language`: `EXIT=0`
- `migrate-e2e` (`exam_e2e`): `EXIT=0`
- `seed-e2e`: `EXIT=0`
- `e2e`: 90 passed (4.6m), `EXIT=0`
- `SUMMARY_EXIT=0`

Toàn bộ stdout/stderr được dán nguyên văn trong body PR của nhánh `fix/a1-extension-guard`.

## Giới hạn

- TOCTOU giữa lần đọc `revealAt` và `exam.update` (R3) chưa được xử lý; plan chấp nhận đọc trước update. Nếu muốn đóng hẳn cần khóa hàng `Exam` hoặc đọc lại trong transaction — chưa làm trong PR này.
- Đề đóng trong quá khứ nhưng chưa từng có lượt vẫn bị chặn gia hạn (R4) theo đúng công thức D-03-01; cần mentor quyết nếu muốn nới.
- Chưa đo chi phí truy vấn `aggregate` thêm một lần mỗi lần lưu đề; số đo hiệu năng (nếu có) phải nằm trong `docs/PERFORMANCE.md`.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-10 - A1 mở rộng: khóa gia hạn closesAt sau khi lộ đáp án`.
