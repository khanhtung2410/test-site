# Attempt screen LCP optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce the cold-load cost of `/attempts/:id` so the production smoke can reach its performance gate, without changing attempt behavior or accessibility.

**Architecture:** Keep `AttemptView` as the client controller, but move the exam title into a server component passed down as a React node, lazy-load only the submit dialog, and tighten the browserslist target to the project's A-04 promise. `ModalDialog` for expiry/terminal messages stays eager. Measure with the existing production smoke; production remains the only acceptance evidence.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright, Lighthouse, Prisma/PostgreSQL.

**Spec:** `docs/superpowers/specs/2026-12-07-attempt-performance-design.md`

## Global Constraints

- Keep K1–K8 intact; do not change answer DTOs, clock decisions, attempt state, snapshot/scoring, shuffle, or authorization.
- Keep a11y behavior: heading semantics, navigator keyboard access, dialog focus trap, `aria-modal`, `Escape`, and the D-21 expiry notice.
- Do not lower the smoke threshold or change the measurement method to make it pass.
- Numbers live only in `docs/PERFORMANCE.md`; link to it from other docs and PRs.
- Vietnamese and English letters only in docs, code, comments, commit messages, and PR text.
- Do not use PowerShell redirection for check output; capture with Node `spawnSync` in UTF-8.
- Do not commit generated output (`.next`, `.smoke`) or secrets.
- `npm test` has a pre-existing parallel-isolation failure; record it and run `--no-file-parallelism` for the clean result. Never claim a pass without the captured output.

## Review Focus

- **Submit while the lazy dialog chunk is still loading** — the user must see the dialog or a clear state, not a silent no-op.
- **Expiry while the submit dialog is open** — the terminal `ModalDialog` must still appear with the D-21 notice and the result link.
- **Server title through the client boundary** — the h1 must render from the passed node, keep the computed font, and never fall back to a stale `examTitle`.
- **A-04 browser floor** — the browserslist change must not drop iOS Safari 16.0 support or remove a runtime feature the offline/save flows need.
- **No-JS / slow-JS read** — the title and question content must stay server-rendered and readable; only the submit dialog may be lazy.

---

### Task 1: Finalize the self-host font change and docs

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/features/shared/components/ui.tokens.test.ts`
- Modify: `docs/ARCHITECTURE.md`
- Modify: `docs/PERFORMANCE.md`
- Modify: `docs/MOCKUPS.md`
- Modify: `docs/SECURITY.md`

**Interfaces:**
- Consumes: existing `next/font/google` setup in `src/app/layout.tsx` and the font token test.
- Produces: committed self-host font configuration using `Lexend` and `Source_Sans_3`, `display: 'optional'`; docs that describe the current state.

- [ ] **Step 1: Verify the current font test and implementation**

Run:

```powershell
npx vitest run src/features/shared/components/ui.tokens.test.ts
```

Expected: PASS, 9 tests. The test asserts `globals.css` no longer contains `fonts.googleapis.com`, `layout.tsx` imports `next/font/google`, defines `--font-lexend`/`--font-source-sans`, and uses `display: 'optional'`.

- [ ] **Step 2: Update `docs/ARCHITECTURE.md` line 58**

Replace the Google Fonts `@import` sentence with the current state:

```text
| Tailwind CSS | 4.3.5 | Mobile-first; `src/app/globals.css` giữ import Tailwind, token font `--font-heading`/`--font-body` và nền/chữ tối thiểu; font Lexend/Source Sans 3 self-host qua `next/font/google` với `display: optional`; không font Geist; design token xem `MOCKUPS.md` |
```

- [ ] **Step 3: Update `docs/PERFORMANCE.md` section 4**

Replace the `@import` paragraph with:

```text
Font Lexend và Source Sans 3 được self-host qua `next/font/google`, preload do Next quản lý, `display: optional` để tránh swap muộn. Build cần mạng để tải font về bundle; nếu build offline, ghi rõ lỗi thay vì đổi sang Google Fonts runtime. Fallback vẫn là system stack trong `globals.css`; không cần CSP cho `fonts.googleapis.com`/`fonts.gstatic.com`.
```

Do not move or duplicate any performance numbers; keep the existing measurement table and links.

- [ ] **Step 4: Update `docs/MOCKUPS.md` lines 32 and 133**

Replace the Google Fonts runtime wording with:

```text
Web self-host Lexend/Source Sans 3 qua `next/font/google` và token `--font-heading`/`--font-body`; fallback system stack giữ nguyên.
```

- [ ] **Step 5: Update `docs/SECURITY.md` line 52**

Replace the Google Fonts CSP sentence with:

```text
CSP đầy đủ chưa đặt trong MVP vì Next.js cần nonce cho inline script; nếu thêm, làm ở PR riêng, bật report-only trước rồi mới chặn. Font đã self-host nên không cần mở `style-src`/`font-src` cho Google Fonts.
```

- [ ] **Step 6: Run formatting and the focused test**

Run:

```powershell
npx prettier --write src/app/layout.tsx src/app/globals.css src/features/shared/components/ui.tokens.test.ts docs/ARCHITECTURE.md docs/PERFORMANCE.md docs/MOCKUPS.md docs/SECURITY.md
npx vitest run src/features/shared/components/ui.tokens.test.ts
```

Expected: Prettier exits 0; 9 tests pass.

- [ ] **Step 7: Commit**

```powershell
git add src/app/layout.tsx src/app/globals.css src/features/shared/components/ui.tokens.test.ts docs/ARCHITECTURE.md docs/PERFORMANCE.md docs/MOCKUPS.md docs/SECURITY.md
git commit -m "perf(font): self-host Lexend and Source Sans 3"
```

---

### Task 2: Render the exam title from a server component

**Files:**
- Create: `src/features/attempts/components/AttemptTitle.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/page.tsx`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`
- Test: `src/features/attempts/components/AttemptView.test.tsx`

**Interfaces:**
- Consumes: `AttemptHeader` currently takes `examTitle: string`; `AttemptView` takes `{ attempt, questions }`.
- Produces:
  - `AttemptTitle({ title }: { title: string })` — server component, renders the existing `<h1>`.
  - `AttemptView({ attempt, questions, title }: { attempt: Attempt; questions: AttemptQuestion[]; title: ReactNode })`.
  - `AttemptHeader({ attempt, title, label, saved, serverNow, timerState, submitDisabled, onToggleNav, onSubmit, onTimeUp })` with `title: ReactNode` replacing `examTitle: string`.

- [ ] **Step 1: Write the failing test and update existing renders**

In `AttemptView.test.tsx`, add:

```tsx
const defaultTitle = <h1 className="min-w-0 truncate text-lg font-semibold">Đề thử</h1>;
```

Change every `render(<AttemptView attempt={attempt} questions={questions} />)` to:

```tsx
render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);
```

Add:

```tsx
it('render tiêu đề từ node server được truyền vào', () => {
  render(
    <AttemptView
      attempt={attempt}
      questions={questions}
      title={<h1 className="min-w-0 truncate text-lg font-semibold">Tiêu đề server</h1>}
    />,
  );

  expect(screen.getByRole('heading', { name: 'Tiêu đề server' })).toBeInTheDocument();
  expect(screen.queryByText('Đề thử')).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/features/attempts/components/AttemptView.test.tsx
```

Expected: FAIL. TypeScript/Vitest reports that `title` is not a known prop, or the heading text is `Đề thử` instead of `Tiêu đề server`.

- [ ] **Step 3: Create `AttemptTitle`**

```tsx
export function AttemptTitle({ title }: { title: string }) {
  return <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>;
}
```

Do not add `'use client'`.

- [ ] **Step 4: Update the page**

In `src/app/(student)/attempts/[attemptId]/page.tsx`:

```tsx
import { AttemptTitle } from '@/features/attempts/components/AttemptTitle';
import { AttemptView } from '@/features/attempts/components/AttemptView';
import { getStudentAttempt } from '@/features/attempts/queries';

export const instant = false;

type Props = {
  params: Promise<{ attemptId: string }>;
};

export default async function AttemptPage({ params }: Props) {
  const { attemptId } = await params;
  const { attempt, questions } = await getStudentAttempt(attemptId);
  return (
    <AttemptView
      attempt={attempt}
      questions={questions}
      title={<AttemptTitle title={attempt.examTitle} />}
    />
  );
}
```

- [ ] **Step 5: Update `AttemptView` and `AttemptHeader`**

In `AttemptView.tsx`:
- Import `type ReactNode` from `react`.
- Change `type Props = { attempt: Attempt; questions: AttemptQuestion[]; title: ReactNode };`.
- Destructure `title`.
- Pass `title={title}` to `AttemptHeader` and remove `examTitle={attempt.examTitle}`.

In `AttemptHeader.tsx`:
- Import `type ReactNode` from `react`.
- Replace `examTitle: string` with `title: ReactNode`.
- Remove `const title = examTitle ?? 'Bài làm';`.
- Render `{title}` in the existing `<h1>` position, replacing the whole `<h1>` element:

```tsx
{title}
```

The title node already carries the `<h1>` classes.

- [ ] **Step 6: Run the focused test and typecheck**

Run:

```powershell
npx vitest run src/features/attempts/components/AttemptView.test.tsx
npm run typecheck
```

Expected: all `AttemptView` tests pass; typecheck exits 0.

- [ ] **Step 7: Commit**

```powershell
git add "src/app/(student)/attempts/[attemptId]/page.tsx" src/features/attempts/components/AttemptTitle.tsx src/features/attempts/components/AttemptView.tsx src/features/attempts/components/AttemptHeader.tsx src/features/attempts/components/AttemptView.test.tsx
git commit -m "perf(attempt): render the exam title as a server node"
```

---

### Task 3: Lazy-load only the submit dialog

**Files:**
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Test: `src/features/attempts/components/AttemptView.test.tsx`

**Interfaces:**
- Consumes: `SubmitDialog` and `ModalDialog` exports from the existing files.
- Produces: `SubmitDialog` loaded through `next/dynamic`; `ModalDialog` remains a static import for the terminal/expiry path.

- [ ] **Step 1: Run the submit behavior test as the baseline**

Run:

```powershell
npx vitest run src/features/attempts/components/AttemptView.test.tsx -t "nộp bài"
```

Expected: PASS. This test is the behavior guard for the refactor.

- [ ] **Step 2: Replace the static submit dialog import**

In `AttemptView.tsx`, remove:

```tsx
import { SubmitDialog } from '@/features/attempts/components/SubmitDialog';
```

Add at module scope:

```tsx
import dynamic from 'next/dynamic';

const SubmitDialog = dynamic(
  () => import('@/features/attempts/components/SubmitDialog').then((module) => module.SubmitDialog),
  { ssr: false, loading: () => null },
);
```

Keep `import { ModalDialog } from '@/features/attempts/components/ModalDialog';` and the `terminalMessage` branch unchanged.

- [ ] **Step 3: Run the focused test**

Run:

```powershell
npx vitest run src/features/attempts/components/AttemptView.test.tsx
```

Expected: PASS. The existing `findByRole('dialog')` waits for the dynamic chunk.

- [ ] **Step 4: Build and confirm the split**

Run:

```powershell
npm run build
```

Expected: build exits 0. In the build output or `.next/static/chunks`, confirm a separate chunk for `SubmitDialog`; the `ModalDialog` code remains in the initial route chunk.

- [ ] **Step 5: Commit**

```powershell
git add src/features/attempts/components/AttemptView.tsx
git commit -m "perf(attempt): lazy-load the submit dialog"
```

---

### Task 4: Add the A-04 browserslist target and verify legacy JS

**Files:**
- Modify: `package.json`

**Interfaces:**
- Consumes: `docs/SPEC.md` A-04.
- Produces: a `browserslist` key matching the support promise, or no change if the build shows no benefit.

- [ ] **Step 1: Add the browserslist key**

Add after `"engines"` in `package.json`:

```json
"browserslist": [
  "last 2 Chrome versions",
  "last 2 Edge versions",
  "last 2 Firefox versions",
  "last 2 Safari versions",
  "ios_saf 16"
],
```

- [ ] **Step 2: Verify the target resolves**

Run:

```powershell
npx browserslist
```

Expected: a non-empty list that includes iOS Safari 16.x. If the command is unavailable, run `npx --yes browserslist` instead.

- [ ] **Step 3: Build and inspect the legacy-JS signal**

Run:

```powershell
npm run build
rg -n "Array\.prototype\.at|Object\.fromEntries|core-js" .next/static/chunks
```

Expected: either no matches or fewer matches than the baseline. If the matches are unchanged, the target has no effect in this toolchain; remove the `browserslist` key in Step 4.

- [ ] **Step 4: Keep or revert**

- If legacy JS dropped, keep the change and commit.
- If nothing changed, remove the `browserslist` key and do not commit a no-op.

```powershell
git add package.json
git commit -m "perf(build): target the supported browser floor"
```

---

### Task 5: Measure the pre-check and record the decision

**Files:**
- Modify: `docs/PERFORMANCE.md`

**Interfaces:**
- Consumes: the production build and the local smoke tooling.
- Produces: a recorded pre-check result; no claim of production pass.

- [ ] **Step 1: Build and start the local production server**

Run the repo's local production smoke wrapper from the worktree root:

```powershell
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\Hello\AppData\Local\Temp\opencode\local-prod-smoke.ps1
```

This starts `next start` with the local `.env` database, runs the smoke, and kills the server. If the wrapper is unavailable, start `npm run start` with `SITE_URL=http://localhost:3000`, `DATABASE_URL` pointing at `exam_dev`, and run `SMOKE_TAG=local-precheck npm run smoke:perf` in the same shell; stop the server afterward.

- [ ] **Step 2: Inspect the result**

From `.smoke/report-1.json` … `report-3.json`, read:

```powershell
node -e "for (const n of [1,2,3]) { const r = require(`./.smoke/report-${n}.json`); console.log(n, r.categories.performance.score, r.audits['largest-contentful-paint'].numericValue, r.audits['largest-contentful-paint-element'].details.items[0]?.items?.[0]?.node?.nodeLabel); }"
```

Expected: three performance scores, three LCP times, and the LCP element label. The median is the pre-check value.

- [ ] **Step 3: Record the pre-check in `docs/PERFORMANCE.md`**

Add or update the local pre-check row with the median and a clear status: `pre-check local (chưa phải bằng chứng đạt)`. Do not change the production row from `chưa có run`. Keep all numbers in this file only.

- [ ] **Step 4: Decision gate**

- If the median meets the threshold in `docs/PERFORMANCE.md`, continue to Task 6.
- If it does not, stop. Do not open a PR that claims success and do not deploy. Record the result, then open a separate branch for approach B (static shell + islands) from the design doc.

- [ ] **Step 5: Commit the docs**

```powershell
git add docs/PERFORMANCE.md
git commit -m "docs(perf): record the attempt-screen pre-check"
```

---

### Task 6: Full verification and PR

**Files:**
- Modify: `AI_LOG.md`
- Create: a temporary check-capture script outside the repo (for example `C:\Users\Hello\AppData\Local\Temp\opencode\run-checks.mjs`)

**Interfaces:**
- Consumes: all previous commits.
- Produces: captured check output and a PR link.

- [ ] **Step 1: Capture the full check set**

Use a Node `spawnSync` script with `encoding: 'utf8'` and `env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' }`. Run, in order:

```text
npm run db:generate
npm run lint
npm run typecheck
npm test
npx vitest run --no-file-parallelism
npm run format:check
npm run check:language
npm run build
npm run test:e2e
```

Record every stdout/stderr block and every `EXIT=`. If `npm test` reports the known parallel-isolation failures, keep that output and note the serial run result separately. If `npm run test:e2e` needs a database or a running server, record `chưa kiểm chứng` with the reason instead of inventing a pass.

- [ ] **Step 2: Prepend an `AI_LOG.md` entry**

Use the established format: verbatim prompt, what was self-verified with the captured output, **"AI sai ở đâu"** with concrete examples (including the local smoke 0.83 median and the builder-check corrections), and limitations. Prepend the entry and verify the previous `##` header is still present immediately below the new `---`.

- [ ] **Step 3: Commit the log and run the language check**

```powershell
git add AI_LOG.md
git commit -m "docs(ai): log the attempt-screen optimization"
npm run check:language
```

Expected: `check:language` exits 0; no non-Vietnamese/English letters in the new text.

- [ ] **Step 4: Push the branch and create the PR**

```powershell
git push -u origin feat/deploy-smoke-perf
gh pr create --base main --title "feat(deploy): add production smoke and optimize the attempt screen" --body-file <captured-output-file>
```

The PR body must include:
- The full check output with every `EXIT=`, not a summary.
- The known `npm test` parallel-isolation failures and the serial pass/fail result.
- The local pre-check output and a statement that production smoke is the only acceptance evidence.
- A link to `docs/superpowers/specs/2026-12-07-attempt-performance-design.md`.

- [ ] **Step 5: Return the PR link**

Do not merge. Wait for CI, then hand the PR link to the user. Production deployment and production smoke remain the next plan (`docs/superpowers/plans/2026-12-07-production-smoke-perf.md`, Task 9).
