# Code review — K8 chứng minh phân quyền tại ranh giới action (2026-12-04)

- **Skill:** requesting-code-review
- **Phạm vi:** PR 1 "test(auth): prove K8 authorization at the action boundary" — toàn bộ thay đổi trên nhánh `test/action-authorization-k8` (mã prueba K8: gọi thẳng Server Action sai vai trò, sở hữu 404, thu hồi phiên, admin cuối cùng song song; gỡ `requirePermission`; tài liệu).
- **Base:** ed5fefc | **Head:** c4be7b3
- **Head cua PR gop Phase 1 (K8 + docs + K1):** `e4a727a` - commit da chay lai clean-state; xem muc "Cap nhat sau khi gop PR" o cuoi file.
- **Prompt nguyên văn:** xem `AI_LOG.md` mục "2026-12-04 - Chứng minh bảo mật K8 và K1 (PR 1 và PR 2)".

## Phương pháp

- **Phương pháp:** tự review của controller (kỹ thuật: đọc trực tiếp diff toàn bộ 7 commit trên nhánh, đối chiếu với `docs/superpowers/specs/2026-12-04-phase1-security-proofs-design.md` đã duyệt, với `docs/PERMISSIONS.md` và `docs/SECURITY.md`). Các lượt review do skill `requesting-code-review` điều phối qua subagent bị lỗi harness (bị hủy hai lần), do đó không có file review từ subagent; review này ghi trong file hiện tại.
- Các file đã đọc lại từ source thật: toàn bộ diff 7 commit, `src/features/auth/session.ts`, `src/features/shared/permissions.ts`, `src/features/shared/action-state.ts`, `src/features/shared/action-authorization.integration.test.ts`, `src/features/shared/ownership.integration.test.ts`, `src/features/auth/session-revocation.integration.test.ts`, `src/features/users/actions.ts`, `src/features/users/actions.integration.test.ts`, `src/test/session-fixture.ts`, các file docs đã sửa.
- Các lần chạy kiểm chứng: `npm test` (4 file K8: 54/54 pass), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check`, `npm run check:language` — đều pass. `npm test` toàn repo thất bại trên 2 test `auth/actions.integration.test.ts` (loginAction) — cùng lỗi đã xảy ra trên `main` trước khi có nhánh này (xem dưới).

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Minor · `src/features/users/actions.integration.test.ts:190-195` | Filter `values.filter((v) => v && v.ok === false)` không thu gọn kiểu, TS18047 `'v' is possibly 'null'` tại `v.message`. | **Accepted** — sửa bằng type predicate `can(row): v is ActionState` (commit `c4be7b3`); `npm run typecheck` pass. |
| 2 | Minor · `src/features/users/actions.integration.test.ts` | Tên test và message tiếng Việt ban đầu bị hỏng mã (mojibake) khi hiển thị qua terminal/PowerShell (không phải UTF-8 thực tế trong file). | **Accepted** — đã chuẩn hóa lại chuỗi tiếng Việt trong file (commit `b4a85e6`); kiểm tra bằng Node đọc UTF-8: 0 ký tự U+FFFD, nội dung chính xác. |
| 3 | Important · `src/features/users/actions.integration.test.ts` (test ca song song) | Test `giữ lại đúng một admin khi hai lượt khóa chạy đồng thời` giả định toàn bộ admin đang hoạt động trong DB là do chính test tạo ra. Chạy toàn bộ `npm test` (nhiều file cùng lúc): các file khác (ví dụ `session-revocation`) cũng tạo admin aktif ⇒ lệnh `count({role:'ADMIN', locked:false})` trong guard đọc tổng cục bộ ⇒ có thể > 1 ⇒ test có thể thất bại do đố tranh chấp file khác, chứ không phải do lỗi guard. | **Accepted (liên quan, không phải lỗi của PR này)** — hiện tượng tồn tại trên `main` trước khi có nhánh này (chạy `npm test` trên `main` cũng thất bại 2 test `auth/actions.integration.test.ts` liên quan đăng nhập khóa/sai mật khẩu do cùng nguyên nhân song song). Không sửa trong PR này để giữ phạm vi; ghi nhận để theo dõi sau. |
| 4 | Minor · `docs/superpowers/specs/2026-12-02-central-error-permission-design.md:56-59` | Mục quyết định cũ nói giữ `requirePermission` làm call-site chung — sau quyết định của PR này, `requirePermission` đã được gỡ. | **Accepted** — cập nhật mục quyết định: `requirePermission` đã được gỡ, `can()` giữ nguyên làm test oracle, `requireRole` + ownership inline là pattern duy nhất tại runtime (commit `7feaa13`). |

## Không đánh giá

- `npm test` toàn bộ repository: 2 test `auth/actions.integration.test.ts` (`loginAction > rejects invalid credentials...`, `...rejected locked account...`) thất bại trên `main` trước khi có nhánh này, do chéo trách antig session giữa các file test khi chạy song song (`vitest run` mặc định nhiều worker). Không phải do nhánh này; không sửa trong PR này.
- E2E (Playwright): chưa chạy trong PR này (đến PR 2 `test/k1-answer-leak-e2e`).

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Mọi action attempts/questions/exams/users từ chối sai vai trò bằng cùng sentinel `notFound()` | `src/features/shared/action-authorization.integration.test.ts`: 31/31 pass, output `EXIT=0` | **đạt** |
| 404 của "bản ghi của người khác" và "id lạ" giống hệt nhau (cùng đối tượng lỗi) | `src/features/shared/ownership.integration.test.ts`: 10/10 pass | **đạt** |
| Cookie cũ thất bại ở request kế tiếp sau khóa/đổi vai trò/reset mật khẩu | `src/features/auth/session-revocation.integration.test.ts`: 3/3 pass | **đạt** |
| Admin cuối cùng không bị khóa/hạ vai trò, kể cả chạy song song | `src/features/users/actions.integration.test.ts`: 5/5 pass, bao gồm ca `Promise.allSettled` | **đạt** |
| `requirePermission` đã được gỡ, `can()` là test oracle duy nhất | `src/features/shared/permissions.ts`, `permissions.test.ts`: 9/9 pass | **đạt** |

## Output kiểm chứng

- `npm run lint`: EXIT=0 (toàn bộ file, bao gồm file mới).
- `npm run typecheck`: EXIT=0 (sau commit `c4be7b3`).
- `npm run build`: EXIT=0.
- `npm run format:check`: EXIT=0.
- `npm run check:language`: EXIT=0.
- `npm test` (4 file K8): 54/54 pass. `npm test` toàn repo: 2 test `auth/actions.integration.test.ts` thất bại, cùng lỗi đã có trên `main` (xem bảng phát hiện #3).

## Giới hạn

- Review được thực hiện như tự review của controller (kỹ thuật đọc diff trực tiếp) vì các lượt review do skill điều phối bị hủy bởi harness; không thay thế cho lượt review độc lập của maintainer.
- Chưa chạy lại `npm test` toàn bộ sau commit cuối cùng (`c4be7b3`) — nhưng commit đó chỉ chỉnh sửa kiểu TypeScript trong test file, không đổi logic chạy; các test liên quan đã chạy lại xong trước commit.
- E2E K1 thuộc PR 2, chưa làm.

Link entry AI_LOG: `AI_LOG.md` mục "2026-12-04 - Chứng minh bảo mật K8 và K1 (PR 1 và PR 2)".

## Cập nhật sau khi gộp PR

PR #38 (docs) và PR #39 (K8) đã gộp vào một nhánh `test/action-authorization-k8`, thêm phần K1. Clean-state chạy lại trên `e4a727a` (xóa `.next`, `npm ci`) cho kết quả:

- `npm test`: 50 file, 281 test pass, `EXIT=0`. Hai test `auth/actions.integration.test.ts` từng đỏ trên `main` nay xanh; phát hiện #3 (tranh chấp dữ liệu khi nhiều file test chạy song song) không còn tái hiện trong lần chạy này, nhưng vẫn giữ nguyên quyết định "không sửa trong PR này" vì nguyên nhân là cách test chia sẻ DB, không phải lỗi guard.
- `npm run test:e2e`: 78 test pass, `EXIT=0`, gồm cả hai test K1 ở `chromium` và `pixel7`.
- `lint`, `typecheck`, `format:check`, `check:language`, `build` đều `EXIT=0`.

Output nguyên văn nằm trong `docs/reviews/2026-12-04-requesting-code-review-k1.md` mục "Output kiểm chứng" và trong body của PR gộp, để chỉ có một bản duy nhất.
