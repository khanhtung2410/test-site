# Code review - Task 12 (B5, B6) va bang nghiem thu K1-K8 (2026-12-11)

- **Skill:** requesting-code-review
- **Pham vi:** Nhanh `test/b5-b6-acceptance-evidence`: B5 (SINGLE chon sai), B6 (doc lai DB trong nhanh duoc phep cua `action-authorization.integration.test.ts`), bang nghiem thu K1-K8 moi, cap nhat link tai lieu.
- **Base:** `3659f32` | **Head:** `33e7072` (commit test cuoi; tai lieu nay o commit sau do).
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - Task 12 (B5,B6)`.

## Phuong phap

- Subagent `general` review doc lap, read-only tren checkout; khong dung history cua phien lam viec.
- Da doc lai tu source that: diff `3659f32..0b3fb55`, `src/features/scoring/score-attempt.ts`, `src/features/scoring/score-attempt.test.ts`, `src/features/shared/action-authorization.integration.test.ts`, `src/features/questions/actions.ts`, `src/features/shared/validation.ts`, `src/features/shared/permissions.ts`, `docs/superpowers/plans/2026-12-10-checklist-dot-3-remaining-batch.md` (Task 12), `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` (Task 12), `docs/HANDOVER.md`, `docs/reviews/2026-12-06-acceptance-k1-k8.md`, `AGENTS.md`.
- Reviewer tu chay lai test dich: `action-authorization.integration.test.ts` 31/31, `score-attempt.test.ts` 10/10, prettier/eslint tren file doi, `EXIT=0`.
- Mutation proof do implementer chay lai sau khi sua finding 6/7 (xem duoi).

## Phat hien va quyet dinh

| # | Muc do . file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important . `docs/reviews/2026-12-09-acceptance-k1-k8.md:6` | Head ghi "commit test cua nhanh" thay vi SHA; khong tai lap duoc dung phien ban theo AGENTS muc 8 | **Accepted** - thay bang `33e7072` |
| 2 | Important . `docs/reviews/2026-12-09-acceptance-k1-k8.md:14,15` | Sai duong dan `src/features/attempts/attempt-schema.integration.test.ts` (thuc te trong `lib/`); route test ghi tat | **Accepted** - sua thanh duong dan day du |
| 3 | Important . `docs/ARCHITECTURE.md:3,411`, `docs/SECURITY.md:3`, `docs/PERMISSIONS.md:74` | Van tro bang cu 2026-12-06 (danh K3/K5/K6 la "Co bang chung") trong khi bang moi ghi "Mot phan" | **Accepted** - cap nhat ca 4 link sang bang moi |
| 4 | Important . `AI_LOG.md`, PR body | Thieu entry AI_LOG va mutation proof chua duoc ghi | **Accepted** - them entry AI_LOG; mutation proof B5/B6 ghi trong muc duoi va PR body |
| 5 | Important . `docs/reviews/2026-12-09-acceptance-k1-k8.md:13-20` | Cac dong "Co bang chung; CI job..." khong tu chua link run/output | **Accepted** - ghi ro output day du nam trong PR body kem `EXIT=`; link run bo sung khi PR mo |
| 6 | Minor . `src/features/shared/action-authorization.integration.test.ts:196,208` | Dung chung fixture question voi cac case khac, tao phu thuoc thu tu | **Accepted** - them fixture `writeQuestionId` rieng, khong dung `questionId` cua attempt; commit `33e7072` |
| 7 | Minor . `src/features/shared/action-authorization.integration.test.ts:261-267` | Nhanh duoc phep chi kiem "khong phai notFound/redirect", bo qua loi khac | **Accepted** - doi thanh `expect(outcome).toBeNull()` |
| 8 | Minor . `docs/reviews/2026-12-09-acceptance-k1-k8.md:1` | Ten file 2026-12-09 (theo plan) nhung tieu de 2026-12-11 | **Accepted** - them ghi chu trong muc Gioi han |
| 9 | Minor . `docs/reviews/2026-12-09-acceptance-k1-k8.md:13` | `types.test.ts` chi kiem shape DTO, khong phai bang chung ro dap an | **Accepted** - ghi ro "chi kiem tra shape DTO" |

Khong co finding Critical. Khong co finding bi Rejected.

## Khong danh gia

- B2/B3/B4 (K3/K5/K6) - ngoai Task 12, thuoc Task 9-11 cua roadmap.
- Sua/xoa bang cu `2026-12-06-acceptance-k1-k8.md` - plan cam sua, giu lam lich su.
- Doc lai DB cho cac allowed action khac (`startAttempt`, `saveAnswer`, `submitAttempt`, `saveExam`, user actions) - ngoai pham vi B6 da chot.
- Clean-clone `npm ci` va full `lint/typecheck/test/build/test:e2e` do reviewer read-only - implementer chay va dan trong PR body.
- Nghiem thu san pham K1-K8 / mentor duyet - bang nay chi la mapping bang chung.

## Mutation proof

| Mutation | Test | Truoc mutation | Sau mutation | Sau revert |
|---|---|---|---|---|
| `src/features/scoring/score-attempt.ts`: `if (!correctSet.has(optionId)) return false;` -> `continue;` | `score-attempt.test.ts` | PASS `EXIT=0` | FAIL 2 test (gom `khong cong diem khi cau mot dap an chon sai`) `EXIT=1` | PASS `EXIT=0` |
| `src/features/questions/actions.ts`: `text: input.text` -> `text: 'Cau hoi K8'` trong update | `action-authorization.integration.test.ts` | PASS 31/31 `EXIT=0` | FAIL `saveQuestionAction > TEACHER is allowed`, `expected 'Cau hoi K8' to be 'Cau hoi K8 da sua'` `EXIT=1` | PASS 31/31 `EXIT=0` |
| `src/features/questions/actions.ts`: `archivedAt: new Date()` -> `archivedAt: null` | `action-authorization.integration.test.ts` | PASS 31/31 `EXIT=0` | FAIL `archiveQuestionAction > TEACHER is allowed`, `expected null to be an instance of Date` `EXIT=1` | PASS 31/31 `EXIT=0` |

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| B5: SINGLE chon sai khong duoc diem | `score-attempt.test.ts` 10/10, mutation proof o tren | dat |
| B6: nhanh duoc phep ghi that vao DB | `action-authorization.integration.test.ts` 31/31, mutation proof o tren | dat |
| Bang K1-K8 phan anh dung trang thai | B2/B3/B4 ghi "Mot phan"; duong dan test da doi chieu filesystem | dat |
| Khong ro dap an dung/log secret | Chi them text fixture va assertion; khong log payload | dat |

## Output kiem chung

Log day du: `C:/Users/Hello/AppData/Local/Temp/opencode/task12-verify-run2.txt` (chay lai sau khi sua finding). Noi dung:

```text
# task12 verification 2026-12-11T01:44:51.475Z
HEAD=33e7072f9f2614ab564f7728bcb804e68a7486d6
removed .next

===== npm ci =====
$ npm ci

added 599 packages, and audited 606 packages in 2m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.

npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

EXIT=0

===== db:generate =====
$ npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


ok Generated Prisma Client (7.10.1) to .\src\generated\prisma in 251ms


Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0

===== lint =====
$ npm run lint

> test-site@0.1.0 lint
> eslint


EXIT=0

===== typecheck =====
$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
ok Types generated successfully

EXIT=0

===== test =====
$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  62 passed (62)
      Tests  393 passed (393)
   Start at  08:47:20
   Duration  30.61s (setup 40%, environment 26%, tests 20%, import 10%, transform 4%, worker 1%)


EXIT=0

===== format:check =====
$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

EXIT=0

===== check:language =====
$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.

EXIT=0

===== build =====
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


ok Generated Prisma Client (7.10.1) to .\src\generated\prisma in 171ms

�-� Next.js 16.4.6 (Turbopack)
- Environments: .env.production, .env
ok Running next.config.ts took 43ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
ok Compiled successfully in 7.2s
  Running TypeScript ...
  Finished TypeScript in 7.7s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
ok Generating static pages using 7 workers (17/17) in 1161ms
  Finalizing page optimization ...

Route (app)
┌ �-� /
├ �-� /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ �-� /admin/users/[userId]
├ f /api/attempts/[attemptId]/answers
├ f /api/attempts/[attemptId]/clock
├ f /api/health
├   /attempts/[attemptId]
│ └ �-� /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ �-� /attempts/[attemptId]/result
├ f /exams
├ �-� /login
├ f /results
├ f /teacher/exams
├   /teacher/exams/[examId]
│ └ �-� /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ �-� /teacher/exams/[examId]/results
├ f /teacher/questions
├   /teacher/questions/[questionId]
│ └ �-� /teacher/questions/[questionId]
└ f /teacher/questions/new


�-�  (Static)             prerendered as static content
�-�  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand


Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0

VERIFY_RESULT=PASS
```

## Gioi han

- `npm run test:e2e` khong chay lai trong phien nay vi chi doi test/unit, integration va tai lieu, khong doi hanh vi ung dung; job `e2e` tren CI van chay theo PR.
- Mutation proof chay tren `exam_test` that, khong phai clean clone; bang chung clean-state nam o log tren.
- Chua co link CI run cua commit Head tai thoi diem ghi file; PR body se bo sung link va output lan chay cuoi.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - Task 12 (B5,B6)`.
