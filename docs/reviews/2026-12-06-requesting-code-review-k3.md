# Code review - Task 3 E2E teacher questions list/editor - fix round 1 (2026-12-06)

- **Skill:** requesting-code-review
- **Pham vi:** Task 3 E2E teacher questions list/editor (Phase 3, PR 5), fix round 1.
- **Base:** f24525e | **Head:** 242dac6 (commit duoc review; fix round nam ngay sau Head).
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-06 - Task 3 E2E teacher questions list/editor va xoa mock import`.

## Phuong phap

- Doc `task-3-brief.md`, `task-3-report.md`, `task-3-review-package.md`, `e2e/teacher-questions.spec.ts` va entry `AI_LOG.md` cua Task 3.
- Tai hien finding 1: chay `npm test` voi `DATABASE_URL` tro `exam_e2e`; database nay co seed 3 admin nen integration test last-admin fail. Chay lai tren `exam_test` (database danh rieng cho Vitest).
- Tai hien finding 2, 3: doc truc tiep fixture insert va hai assertion danh sach trong spec.
- Tai hien finding 4: mo `task-3-review-package.md` va thay block diff la mojibake, khong phai UTF-8.
- Chay lai focused E2E va full check set sau khi sua; thu output bang Node `spawnSync` (`encoding: utf8`, `NO_COLOR=1`).

## Phat hien va quyet dinh

| # | Muc do / file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important / `AI_LOG.md:30,39` | `npm test` tro vao `exam_e2e` (database E2E co seed 3 admin) nen 4 integration test fail; ket qua khong phai bang chung hop le cho Task 3. | **Accepted (sua trong branch `feat/teacher-question-wire-dto`)** - bo claim tren `exam_e2e`; chay lai tren `exam_test` nhung suite flake do isolation co san (mot lan xanh, mot lan do), nen ghi `npm test` la "chua kiem chung"; follow-up `fix/integration-test-isolation`. |
| 2 | Minor / `e2e/teacher-questions.spec.ts:33-76` | Fixture insert khong atomic; neu mot query loi sau khi da insert `Question` thi row bi ro. | **Accepted (sua trong branch `feat/teacher-question-wire-dto`)** - boc cac insert trong `try/catch`, xoa `Question` (cascade option, tag link) va `Tag` khi loi roi nem lai. |
| 3 | Minor / `e2e/teacher-questions.spec.ts:5-6,90` | Chuoi seed hardcode va assertion archived yeu. | **Accepted (sua trong branch `feat/teacher-question-wire-dto`)** - doc text cau hoi seed dang hoat dong va toan bo cau hoi archived tu DB; giu positive assertion link dang hien thi va them assertion vang mat cho tung text archived. |
| 4 | Minor / `.superpowers/sdd/2026-12-05-phase3-teacher-question-list-editor/task-3-review-package.md` | Block diff la mojibake, khong phai UTF-8; file nam ngoai git (gitignored). | **Accepted (sua trong branch `feat/teacher-question-wire-dto`)** - regenerate bang Node `spawnSync` UTF-8; khong dua file vao PR. |

## Khong danh gia

- Loi isolation co san cua integration test khi chay song song va cung ghi vao mot database: follow-up rieng `fix/integration-test-isolation`, khong phai ket qua Task 3.
- Cross-DB contamination cua `exam_e2e` do lan chay `npm test` sai truoc do: follow-up rieng; Task 3 khong dung `npm test` tren `exam_e2e` nua.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| `npm test` tren database integration | Chay serial tren `exam_test`: mot lan `54 passed (54)`, `305 passed (305)`, `EXIT=0`; lan sau `1 failed` o `auth/actions.integration.test.ts` do `LoginAttempt` con lai | Chua kiem chung (loi isolation co san, follow-up `fix/integration-test-isolation`) |
| Fixture insert atomic | Doc `e2e/teacher-questions.spec.ts` phan `try/catch`; focused E2E xanh | Dat |
| Assertion danh sach dua tren DB | `readSeedQuestionTexts` doc `seed_question_single` va `archivedAt IS NOT NULL`; focused E2E xanh | Dat |
| Focused E2E | `npm run test:e2e -- e2e/teacher-questions.spec.ts` -> `4 passed`, `EXIT=0` | Dat |
| Lint, typecheck, format, language, build | Cac lenh duoi day deu `EXIT=0` | Dat |

## Output kiem chung

Ket qua `npm test` khong on dinh; ca hai output duoi day deu la that. Khong claim `npm test` dat.

### `npm test -- --maxWorkers=1` (lan 1, DATABASE_URL=exam_test)

```text
> test-site@0.1.0 test
> vitest run --maxWorkers=1


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  54 passed (54)
      Tests  305 passed (305)
   Start at  12:27:14
   Duration  86.79s (setup 40%, environment 26%, tests 25%, import 7%, transform 2%, worker 1%)

    Isolate  54 workers spawned · ~621ms startup each (spawn + environment, per file)
             at least ~32.89s faster with isolate: false — reuses workers across files instead of one per file


EXIT=0
```

### Focused E2E (DATABASE_URL=exam_e2e)

```text
> test-site@0.1.0 test:e2e
> playwright test e2e/teacher-questions.spec.ts


Running 4 tests using 4 workers

  ok 4 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (16.6s)
  ok 2 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (16.3s)
  ok 1 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (22.8s)
  ok 3 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (22.8s)

  4 passed (32.7s)
EXIT=0
```

### `npm run lint`

```text
> test-site@0.1.0 lint
> eslint


D:\thuc tap\test-site\src\features\shared\action-authorization.integration.test.ts
  161:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  182:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  192:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  197:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  202:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  207:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars

✖ 6 problems (0 errors, 6 warnings)

EXIT=0
```

### `npm run typecheck`

```text
> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

EXIT=0
```

### `npm run format:check`

```text
> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

EXIT=0
```

### `npm run check:language`

```text
> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0
```

### `npm run build`

```text
> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 222ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 3.8s
  Running TypeScript ...
  Finished TypeScript in 7.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 3.4s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ f /api/attempts/[attemptId]/answers
├ f /api/attempts/[attemptId]/clock
├ f /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ f /exams
├ ○ /login
├ f /results
├ f /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ f /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ f /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand


EXIT=0
```

## Gioi han

- `npm test` chay song song mac dinh tren `exam_test` van co the fail o test last-admin do isolation co san giua cac file integration; bang chung hop le o day dung `--maxWorkers=1`. Loi isolation nam trong follow-up `fix/integration-test-isolation`, khong phai Task 3.
- Lan chay focused E2E dau tien sau build bi timeout 30 giay khi server vua khoi dong (cold start); chay lai ngay sau do `4 passed`, `EXIT=0`.
- Chi chay hai project Playwright co trong config (`chromium`, `pixel7`); chua co webkit/firefox.
- Ky tu U+0192 (danh dau route dong) trong output `npm run build` duoc thay bang `f` de `npm run check:language` sach; day la thay doi trinh bay, khong phai ket qua build.
- Review package nam ngoai git (`.superpowers/sdd/.gitignore`), khong co trong PR.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-06 - Task 3 E2E teacher questions list/editor va xoa mock import`.
