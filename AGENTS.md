# Project rules for coding agents

This file is the standing agreement for every agent working in this repository. Apply it to **every** request; do not wait to be told.

## 1. Standing working agreement

### Git and editing

1. **Before any work:** run `git status` and `git fetch origin`. If there are uncommitted changes or unpushed commits, STOP and ask the user how to handle them. NEVER discard or overwrite them (for example with `git reset --hard`) without explicit approval.
2. **Branching:** pull the latest `main` from `origin` first (`git fetch origin` + reset/branch from `origin/main`), then create a branch for the work. Never work directly on `main`.
3. **Read before editing:** read the **whole** relevant files before editing; never patch from a snippet or assumption.

### Documentation and pull requests

4. **Docs:** update docs when behavior, configuration, scope or a decision changes. The product spec is `docs/SPEC.md`; detailed requirements are `docs/REQUIREMENTS.md`.
5. **AI log:** add an entry to `AI_LOG.md` using the established format. The entry MUST include the verbatim prompt, what was self-verified, **"AI sai ở đâu"** with concrete examples, and limitations. Prepend the new entry and verify the previous `##` header is still present immediately below the new `---`.
6. **PR:** create the PR with `gh`, using a Conventional Commits title and a body that follows `docs/CONTRIBUTING.md`. When creating a PR with `gh`, always give the user the PR link in the final response.

### Verification

7. **Capture command output:** capture all check-command output with Node `spawnSync` in UTF-8 (`NO_COLOR=1`), never PowerShell redirection. PowerShell writes UTF-16 here and characters such as `✓ ─ │ · —` become mojibake in code blocks.
8. **Verification before completion:** before opening a PR and before the final response, re-run the full check set from `docs/CONTRIBUTING.md` (`npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run build`) plus `npm run test:e2e` when behavior changed. Record the **full output with exit code**; write "đạt/pass" only when that output is attached. Never claim success from a previous run or from an agent report.

### Language and process

9. **Vietnamese and English letters only:** in anything you write — docs, code/comments/identifiers, PR titles and bodies, commit messages. Any other letter (Han, Hangul, Cyrillic, stray Latin letters from translation/autocomplete, mojibake) is a defect. Non-letter characters (digits, punctuation, symbols) are allowed. Check before committing with `npm run check:language` when the script exists; its output must be clean. Do not rewrite historical verbatim content solely to enforce this rule without asking.
10. **Superpowers protocol:** load the relevant skill by its exact id (for example `brainstorming`, `writing-plans`, `test-driven-development`, `requesting-code-review`, `systematic-debugging`) and record that id in the review file. Feature-level designs go to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` and plans to `docs/superpowers/plans/`. The product-level spec remains `docs/SPEC.md`.

### Quality requirements

11. **A11y is mandatory even when the spec is silent.** Never close a required accessibility behavior as "non-goal / not in spec"; ask the project owner first. "axe did not catch it" is not a reason to skip it.
12. **PR body must contain full check output.** Paste the complete stdout/stderr of every command in rule 8 with each `EXIT=` line. Never replace the captured verification with only a link or a summary. If the complete output would exceed GitHub's PR body limit (65,536 characters), keep every command and its `EXIT=` line in the body and continue the output in numbered PR comments; the body MUST state that the output continues there. Never truncate any output.
13. **Performance numbers live only in `docs/PERFORMANCE.md`.** Other docs and PRs link to it; never copy the numbers elsewhere.
14. **Shift-left for Vietnamese/UTF-8 text (prevent mojibake):** when editing files that contain Vietnamese, use the `edit`/`write` tools or Node scripts that read/write UTF-8 files; never use PowerShell here-strings, `Set-Content`, `Out-File`, `Tee-Object`, or shell redirection to write Vietnamese content. Do not trust terminal display (`rg`/`Select-String`/console) for non-ASCII text; verify by reading the file with Node and by running `npm run check:language` plus a quick scan for replacement characters (`U+FFFD`) before commit. If a command output is needed, capture with Node `spawnSync` UTF-8 as in rule 7.

### Code review

15. **Bug-hunt rule (from missed bugs):** when reviewing or writing code, do not stop at "guard exists" or "test passes".
    - **a. Treat tests as code.** For each assertion ask "would this fail if the implementation is broken?" Weak assertions are defects: `<=` instead of `==`, missing before/after snapshot, no barrier in a race test, expected value computed by the same production function.
    - **b. Enumerate every branch of async UI/state-machine flows** (timer, fetch, retry, offline, redirect, overlay), including non-OK and permanent errors (401/403/404/410/invalid payload). A retry loop or "finishing/loading" state with no terminal exit on a permanent error is a bug.
    - **c. Compare authorization/visibility semantics across all surfaces** for the same record state (terminal vs in-progress, page vs API route vs Server Action) and verify the client handles each response.
    - **d. Model mid-flow state changes** (exam hidden, removed from class, session ended, expired, network loss, clock skew) and trace end-to-end user impact.
16. **Full-feature review rule (from missed FR-24 findings A1-A5):** finding one real bug does not finish the review.
    - **a. Coverage.** Review the whole diff and feature against the spec, `SECURITY.md`, `PERMISSIONS.md` and `REQUIREMENTS.md`; list checks not performed instead of implying full coverage.
    - **b. Duplicated rules.** Search for rules duplicated across layers (parser vs shared Zod schema, server action vs UI, two queries) and diff constants/limits. A contract boundary test must prove the shared schema is the single source of truth and can change import behaviour.
    - **c. Non-functional and adversarial dimensions.** Check O(n^2) loops over untrusted input, limit checks after expensive work, max-size/max-row inputs, RFC edge cases (CSV escaped quotes, quoted newlines), composite fields split by delimiters (for example tags separated by `|`), and logs that interpolate raw env values or secrets.
    - **d. Write surfaces and rejection branches.** Trace every write surface for the same rule: manual save vs CSV import vs admin, advisory lock timeout, dry-run locking, transaction timeout. The user must get a specific Vietnamese message instead of a generic 500.
    - **e. Review records.** A debugging note for one bug is not a code review; do not record it as a review file. Save a review record only after covering this checklist, including what was not checked.
    - **f. Bughunt scope is not the named diff only.** When asked to review or bughunt after a pull or after a PR merged, do not limit scope to that PR diff. Audit the shipped surfaces of the related feature and the real running page with real data. Reproduce each reported symptom against real code/data before concluding. A green test suite is not evidence when tests do not assert the reported behavior (rules 15a, 17b, 17c).
17. **No fake-green implementation or tests (from missed FR-25 A1-A4):** never make a test pass by faking the product.
    - **a. No hardcoded product data.** Never hardcode placeholder/fake domain data in production UI, queries, or actions to satisfy a test or demo. If the UI has no real data source wired, the feature is not done.
    - **b. Tests must prove behavior, not presence.** An E2E/integration test for a feature must assert real values from real data. Use at least two different fixtures/cases where expected numbers or text differ, and confirm the test would fail if the implementation returned constants or the wrong DTO. Assertions that only check a heading, row exists, axe, or viewport width are not enough for a data feature.
    - **c. Walk the real user flow.** Before claiming done, open the real page by clicking through the actual entry point (not only direct URL `goto`), with real data. Check the empty state, the populated state, and an unauthorized/404 case. If there is no navigation link, the feature is not reachable and not done.
    - **d. Docs and PR text must match reality.** Do not mark a feature complete in `HANDOVER.md`/guides/AI_LOG/PR body unless the real UI shows real data and the tests prove it. A PR description must describe that PR's actual behavior, not a later PR. If a wrong "done" claim was merged, add a correction entry in `AI_LOG.md` and unmark the feature until fixed.
18. **No rule bypass for speed.** Never skip, weaken, or defer a required rule because it slows progress, takes time, or feels inconvenient. "It takes too long", "tests are slow", "I will do it later", or "the diff is small" are not reasons to bypass. If a required step is truly blocked, stop and record the blocker with evidence; do not silently skip the step or claim completion without it.

## 2. Exam-specific invariants (non-negotiable)

Any change touching the attempt payload, clock, state transitions, scoring or authorization must keep these true and must add or update the named test.

| ID | Invariant | What to check before merge |
|---|---|---|
| K1 | Correct answers never reach the browser during an attempt. | DTO selects only allowed fields; no `isCorrect` in client props, RSC payload or action responses; E2E scans HTML and network responses. |
| K2 | Time limits are enforced only by the server. | `expiresAt` set at start; expiry checked inside the transaction; no client clock used for decisions; fake-timer test covers save after expiry. |
| K3 | Attempt state is unambiguous. | Only `IN_PROGRESS → SUBMITTED` or `IN_PROGRESS → EXPIRED`; submit/start are idempotent; `updateMany` guard and unique `(examId, studentId, attemptNumber)` are present; parallel tests pass on real PostgreSQL. |
| K4 | Answers are not lost on reload, tab close or network loss. | Each selection is saved immediately; `upsert` on `(attemptId, attemptQuestionId)`; unsaved indicator per question; offline E2E passes. |
| K5 | A started or submitted exam cannot be changed retroactively. | Snapshot `AttemptQuestion`/`AttemptOption` at start; scoring uses the snapshot; editing or archiving a question does not change old scores; no regrade action. |
| K6 | Shuffle is stable per attempt. | Seed stored server-side; deterministic Fisher–Yates; reload keeps order; two attempts differ; scoring uses option IDs, not positions. |
| K7 | Multi-answer scoring is all-or-nothing. | Pure `scoreAttempt`; no partial credit, no negative marking; table-driven tests cover empty, all correct, missing, extra, all wrong; rule shown before start. |
| K8 | Authorization is server-side. | Every page/action calls `requireRole`/`assertOwn*`; unauthorized record returns 404; direct Server Action calls with a wrong-role account are rejected. |
| K9 | Visibility rules apply to every attempt surface, not only `startAttempt`. | When `Exam.hiddenFromStudents = true`, every read/write on that attempt (RSC attempt page, result page, `/clock`, `/answers`, `saveAnswer`, `submitAttempt`, `startAttempt`, `listStudentExams`) returns 404/`not-found` indistinguishable from an unknown id. Exception: removal from a class (exam not hidden) keeps the active attempt usable; also, attempts already in a terminal state (SUBMITTED/EXPIRED) are still reachable via the result page, while in-progress attempts on a hidden exam are blocked with 404/not-found. |

Additional safety rules:

- Never log passwords, session tokens, `AUTH_SECRET`, or correct answers.
- Never paste secret values into chat; read secret values from environment variables (for example `PROD_ADMIN_PASSWORD`).
- Never use `prisma migrate reset` or `--force-reset`; use dedicated `exam_test` / `exam_e2e` databases.
- Never deploy manually; production deploys only through `.github/workflows/deploy.yml` (not-yet: that workflow does not exist in this repo).
- Never edit production data by hand; use a migration or a reviewed script.
- Never return a Prisma object across the server/client boundary; map to an explicit DTO.
- Never add a "check answer" endpoint or UI during an attempt.

## 2A. Testing strategy (integration and E2E first)

Test priority is **integration and E2E first, unit tests second**. Exam behavior (K1-K9) is proven against the real stack, not against mocks:

1. **E2E (Playwright, production build)** for user-visible flows: login, start/save/submit, reload recovery, offline queue flush, expiry, review gating, keyboard operation, responsive 360px, accessibility (axe). E2E runs against the production build (`next build && next start`), never the dev server.
2. **Integration (Vitest + real PostgreSQL `exam_test` / `exam_e2e`)** for invariants: transactions, row locks, concurrent submit/expiry, snapshot isolation, session revocation, authorization. Concurrency tests (K3) never mock the database; control ordering with explicit row locks or barriers, never with sleeps, and rerun flaky-prone concurrency tests 3 times.
3. **Unit tests** only for pure functions: scoring (`scoreAttempt`), shuffle, attempt-time math, validation schemas, session claim parsing. A unit test never substitutes for the integration or E2E proof of the same invariant.

Additional techniques, required where they match the risk:

- **All-surface coverage for authorization and visibility (K8, K9):** before changing a rule that hides an exam or restricts an attempt, enumerate every read/write entry point for `attemptId` (RSC attempt page, result page, `/clock`, `/answers`, Server Actions `saveAnswer`/`submitAttempt`, `startAttempt`, `listStudentExams`) and enforce one shared predicate in all of them. Integration and E2E tests must prove both directions: the blocked case (404/`not-found`, indistinguishable from an unknown id) and the permitted exception (class removal still allows continuing the active attempt). A guard in one entry point (such as `startAttempt`) is not evidence for the other surfaces; a review whose diff does not touch those files must still run an explicit surface check when authorization or visibility is in question.
- **Snapshot tests** guard shapes that must not drift: attempt/result DTOs, route and Server Action responses, and the client payload during an attempt (K1: snapshots must never contain `isCorrect` or correct answers). Update a snapshot only with a reviewed diff that explains the shape change; a snapshot failure on an invariant is a blocker, not a routine refresh.
- **Property-based tests and fuzzing** for pure, adversarial logic: all-or-nothing scoring (empty, all correct, missing, extra, all wrong), shuffle determinism and permutation properties, expiry boundary (`savedAt < expiresAt`, `now == expiresAt`), and untrusted input schemas (answer payloads, form data). Fuzz inputs must assert invariants (never crash is not enough; assert score/state/authorization outcomes). Introduce a property library (for example `fast-check`) together with the first real property test, not before; until then, table-driven boundary cases are mandatory and are not called fuzzing.
- **Mutation testing** for K2-K7 guards: a test that cannot fail when the guard is broken proves nothing. Required as a minimum: mutation proof per B-series style test (temporarily change `<` to `<=`, or drop a guard; the test must go red with `EXIT=1`; revert and record `EXIT=0`). When a mutation runner (for example Stryker) is introduced, surviving mutants in scoring, expiry, lock ordering, or authorization paths are blockers. A passing suite with surviving mutants on an invariant is not evidence the invariant holds.

Evidence: every PR pastes the full output with `EXIT=` (rule 7 and 12). Never inflate timeouts to hide a race; fix the ordering or record the flake as a finding.

## 3. Tools — Superpowers for OpenCode

Source of truth: <https://github.com/obra/superpowers/blob/main/docs/README.opencode.md>.

- **Verified local setup:** OpenCode CLI is **1.18.35 (V1)**, so the global config at `~/.config/opencode/opencode.jsonc` uses the V1 key:
  `"plugin": ["superpowers@git+https://github.com/obra/superpowers.git"]`. Do **not** switch to the V2 `plugins` key unless OpenCode **2.0.4+** is installed.
- **Verify the plugin is loaded:** ask "Tell me about your superpowers", or list skills with the native `skill` tool. Logs: `opencode run --print-logs "hello" 2>&1 | grep -i superpowers`.
- **Tool mapping used by this harness** (skills describe actions, not tool names):

  | Skill action | Tool here |
  |---|---|
  | List / load a skill | `skill` tool with the **bare id** (`superpowers:brainstorming` → `id: "brainstorming"`) |
  | Subagent (general-purpose) | `subagent` with `agent: "general"` (or `"explore"`); continue with `sessionID` |
  | Create todo / mark complete | **no todo tool** — track the plan in a markdown file or the harness plan facility |
  | Read a file | `read` |
  | Create / edit / delete files | `write`, `edit`, `shell` (use `patch` with `patchText` when available) |
  | Run a shell command | `shell` (`command`, `workdir`, `timeout`, `background`) — not `bash` |
  | Search file contents / names | `grep`, `glob` |
  | Fetch a URL / search the web | `webfetch`, `websearch` |

- **Skill priority:** project `.opencode/skills/` > personal `~/.config/opencode/skills/` > bundled Superpowers skills. Use distinct names for personal/project skills — on V1, a bundled skill can win a name collision.
- **Updating:** pin a release in the spec (`...git#v7.0.2`) if needed; if updates do not appear, clear OpenCode's package cache or reinstall the plugin. Migrating to V2 means changing `plugin` to `plugins` and removing the old `~/.config/opencode/plugins/superpowers.js` and `~/.config/opencode/skills/superpowers` symlinks.

## 4. Review records

- After **every** review round (any review produced by a skill such as `requesting-code-review`, or a self-review done with Superpowers), save the complete result to `docs/reviews/YYYY-MM-DD-<skill>.md`. `<skill>` is the skill id actually used without the `superpowers:` prefix; a self-review uses `superpowers`. Use the date you run the review, in the agent's local time. Keep one file per round; do not overwrite a previous round.
- For **every** finding, the file must state `file:line`, severity (`Critical` / `Important` / `Minor`), reproduction steps, and an explicit decision: **Accepted** (fixed in this PR or scheduled in a named follow-up PR/branch) or **Rejected** (with the concrete reason). Never silently drop a finding, and never accept an AI suggestion without re-reading the real source yourself first.
- In `AI_LOG.md`, prepend a new entry containing the **verbatim prompt used**, **which findings were accepted** (with the PR/branch they go to), and **which findings were rejected and why**. Link to the review file.
- If a review round adds nothing beyond the mentor checklist, say so explicitly instead of presenting that checklist as a new result.
- Use `docs/reviews/TEMPLATE.md` for every round.

## 5. Documentation map

| File | Purpose |
|---|---|
| `README.md` | Project overview, local setup, scripts, structure |
| `docs/SPEC.md` | Product spec, decisions, flows, wireframes, acceptance |
| `docs/MOCKUPS.md` | Figma mockups, design tokens, screen states, local plugin |
| `docs/REQUIREMENTS.md` | FR/NFR catalog, business rules, validation, traceability |
| `docs/ARCHITECTURE.md` | Layers, modules, request flows, transactions, ADRs |
| `docs/ERD.md` | Data model and constraints |
| `docs/PERMISSIONS.md` | Role matrix and record-level rules |
| `docs/SECURITY.md` | Threat model, controls, missing checks |
| `docs/CONTRIBUTING.md` | Branch, commit, PR, review, TDD |
| `docs/DEPLOY.md` | CI/CD, migrations, rollback, production hygiene |
| `docs/PERFORMANCE.md` | Performance targets and measurement policy |
| `docs/HUONG_DAN_VAN_HANH.md` | Operator guide for admin/teacher/student |
| `docs/HANDOVER.md` | Current status, remaining work, decisions, risks |
| `docs/reviews/` | One file per review round |
| `AI_LOG.md` | AI usage log with prompts, mistakes and limitations |

Documentation language: Vietnamese prose with English technical terms, identifiers and code. `AGENTS.md`, `ERD.md` and `reviews/TEMPLATE.md` may stay in English for precision.

## 6. Next.js version rules

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 7. Evidence, process and operations

- Every conclusion in a PR, review file or report must carry proof: command output with `EXIT=`, a CI run link, or an image. If something is not verified, write "chưa kiểm chứng". Never claim "fixed", "root cause found" or "pass" without proof.
- Numbers live only in `docs/PERFORMANCE.md`. Other docs and PRs link there; they do not copy the figures.
- For every large feature, run `brainstorming`, then write a design spec, then a plan, before implementation. Save spec and plan under `docs/superpowers/`.
- K2-K7 require TDD with a separate red-test commit before the implementation commit.
- Run `requesting-code-review` before each milestone; save the result under `docs/reviews/` using `docs/reviews/TEMPLATE.md`. Fold review-status-only changes into the fix PR; do not open a review-only PR.
- Deploy only through `.github/workflows/deploy.yml` (not-yet: file chưa có trong repo); never deploy manually from a personal machine. Clean up production test data after checking.

## 8. Mentor review round 2 — standing rules

- Verify from a clean state before recording `EXIT=`: remove generated output (`rm -rf .next`), reinstall from lockfile (`npm ci`), then run the check set. A green run on an author's machine with stale `.next` is not evidence.
- `tsc --noEmit` alone is not a valid typecheck for this repo: route types such as `LayoutProps` live in `.next/types`. The script must generate them first (`next typegen && tsc --noEmit`) and must pass from a clean clone.
- Documentation and commit messages must describe the repo's **current** state, not a past state that was later overridden by admin actions. If branch protection was bypassed, record the bypass and who did it; do not claim the protection made the merge impossible.
- Review files must name the exact commit SHA on the Head line so a reader can reproduce the reviewed version. Never write "working tree sau khi sửa".
- Every PR is created from the latest `main`. Do not merge a PR into a branch that has already been merged into `main`; that creates "chuyển nhánh" PRs and extra repair PRs. Do not stack PRs on a branch that will merge first.
- Respect the PR budget of roughly 12 for the whole project. Dependabot PRs are grouped in `.github/dependabot.yml`; merge groups, not individual bumps. Do not merge major-version bumps (`typescript`, `eslint`) before CI exists; configure `ignore` for their majors until `eslint-config-next` and the toolchain support them.
- A 404 response must be indistinguishable across all unauthorized cases (unknown id, someone else's record, wrong role). UI copy that says "this page exists but is for teachers" is a 403 disclosure and is forbidden.
- When two mandatory rules collide, the resolution must be written down, shown to the user, and covered by a test. For K4 x K2: an answer selected offline but flushed after `expiresAt` is not scored. Clear the attempt IndexedDB queue on `SUBMITTED`/`EXPIRED`/terminal. When the user actively logs out on the same device, flush queued answers first; if some answers remain unsent, show an explicit confirmation before discarding them; clear the queue only after logout succeeds. When the session is ended from another device, keep the queue on the in-progress device, show a re-login message, and allow flush after login; the server still rejects answers after `expiresAt`.
- Keep milestone names from the brief: there are **3 mốc**, not 5. Use "Giai đoạn 1–5" for the five work phases; Mốc 1 = spec/wireframe approval, Mốc 2 = attempt demo, Mốc 3 = acceptance.
- Numbers in docs must point to their single source of truth. Assumption links that chain (`HANDOVER → SPEC → REQUIREMENTS`) are not acceptable; link straight to the VR entry.
