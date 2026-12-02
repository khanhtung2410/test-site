# Code review - central error handling + central permission (2026-12-02)

- **Skill:** requesting-code-review
- **Scope:** `src/features/shared/errors.ts`, `src/features/shared/errors.test.ts`, `src/features/shared/permissions.ts`, `src/features/shared/permissions.test.ts`
- **Base:** `d87aa95` | **Head:** `cb0a50f`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-02 - Tiep tu implement central error permission`.

## Phương pháp

- Dispatch subagent `general` theo template `code-reviewer.md` cua skill; review read-only tren checkout nay; khong spawn reviewer thuong nhat.
- Review diff `d87aa95..cb0a50f`: 4 file moi, +198 dong; khong dang call-site (theo plan Task 3 dang pending).

## Phát hiện và quyết định

| # | Mức độ file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Critical - `src/features/shared/permissions.ts:56` | Sau commit `cb0a50f`, dong `export async function requirePermission(...)` dai hon 100 ky tu, vuot `printWidth: 100` cua Prettier; `npm run format:check` fail `EXIT=1` tren head commit. | **Fixed** trong commit `230d41b` (reformat + guard fix). Re-run `npm run format:check` `EXIT=0`. |
| 2 | Important - `src/features/shared/permissions.ts:60` | `requirePermission` nhan `{ role: Role }` khong cho session null; caller chua xac thuc vao guard se gap `TypeError` - 500 thay v?i `redirect('/login')`. | **Fixed** trong commit `230d41b` + test `redirects unauthenticated callers to login` (RED `EXIT=1` voi `TypeError`, GREEN `EXIT=0`). |
| 3 | Important - `src/features/shared/permissions.test.ts:9-38` | Chi 4 action duoc cover (`users.create`, `attempts.start`, `questions.create`, `exams.list`); chua co test matrix day du cho cac action con lai. | **Fixed** trong commit `be53fb3` (them `permission matrix` test). |
| 4 | Important - `src/features/shared/errors.ts:19-20` | Helper `toActionState` hardcode field `username` cho P2002; open question trong plan ve `meta.target` chua duoc giai quyet theo huong dynamic. | **Accepted (follow-up)** - quyet dinh static `username` da duoc chot trong design; mapping dynamic deferred sang refactor Option C (task ke). |
| 5 | Important - `src/features/users/actions.ts:47` (tham chieu) | `toActionState` moi co nhung call-site van giu catch inline - dual source of truth toi khi adopt. | **Accepted (follow-up)** - dung pham vi thiet ke (non-goal adopt call-site trong PR nay); follow-up plan Task 3. |

## Không đánh giá

- REST API error middleware: ngoai pham vi (Approach A non-goal).
- Ownership rule teacher/student: non-goal, check inline van giu.
- E2E cho helper moi: plan chi yeu cau unit test cho task nay.

## Đối chiếu checklist với bằng chứng

| Tang: | Test hoac output | Ket qua |
|---|---|---|
| Helper error map dung contract | `npm test src/features/shared/errors.test.ts src/features/shared/permissions.test.ts` | 12 passed / 12, `EXIT=0` |
| Guard permission deny - 404 | `permissions.test.ts` `requires permission server-side` | pass |
| Guard permission unauth - login | `permissions.test.ts` `redirects unauthenticated callers to login` | pass (RED truoc fix `EXIT=1`, GREEN sau fix `EXIT=0`) |
| Matrix quyen day du | `permissions.test.ts` `permission matrix` | pass |
| Format gate | `npm run format:check` | `EXIT=0` sau fix |

## Output kiểm chứng

- `npm run lint` - `EXIT=0`
- `npm run typecheck` - `EXIT=0`
- `npm test` - 33 file / 152 test pass, `EXIT=0`
- `npm run format:check` - `EXIT=0`
- `npm run build` - thanh cong, `EXIT=0`
- `npm run check:language` - pass, `EXIT=0`
- `npm run test:e2e` - 68 passed, `EXIT=0`

## Giới hạn

- Review da dispatch subagent; full clean check set duoc executor chay sau khi fix.
- Chua review UI/E2E cho hanh vi moi vi helper chua duoc wire vao call-site.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-02 - Tiep tu implement central error permission`.
