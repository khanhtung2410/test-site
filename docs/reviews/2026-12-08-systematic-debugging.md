# Code review — Deploy silent skip khi không có migration pending (2026-12-08)

- **Skill:** systematic-debugging
- **Phạm vi:** `.github/workflows/deploy.yml` (jobs `bootstrap-admin`, `deploy`), `scripts/deploy-workflow.test.ts`
- **Base:** `828c40d` | **Head:** `828c40d` (fix dang trong working tree, chua commit)
- **Prompt nguyen van da dung:** xem `AI_LOG.md` mục `2026-12-08 - Sua deploy bi skip im lang khi khong co migration pending`.

## Phương pháp

- Load skill `systematic-debugging` bang id `systematic-debugging`; nguồn context deploy workflow la file repo.
- Doc day du job `migrate`, `bootstrap-admin`, `deploy` trong `.github/workflows/deploy.yml`.
- Xac minh semantics GitHub Actions qua run that: Deploy run databaseId `47992705680` (HEAD `828c40d`) -> job `migrate` skip -> job `bootstrap-admin` skip -> job `deploy` skip, ket qua run Deploy van success; Deploy run databaseId `47742957161` (HEAD `01cd4c0`) -> `migrate-check`, `migrate`, `deploy` skip.
- RED/GREEN voi `scripts/deploy-workflow.test.ts`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| F1 | Critical · `.github/workflows/deploy.yml:148` va `:183` | Khi không có migration pending, job `migrate` bi skip, va GitHub skip job `needs` khi job `if` khong co `always()`. Deploy run `47992705680` (HEAD `828c40d`) da cho thay: `migrate` skip, `bootstrap-admin` va `deploy` skip, run van success. | **Accepted (sua trong nhanh nay)** — them `always() && !cancelled()` vao `bootstrap-admin` va `deploy`. |
| F2 | Minor · `.github/workflows/deploy.yml:139-143` | Draft comment dan run that sai: `47993114072` la run CI `test(ci): trigger the needs test on push`, khong phai run Deploy. | **Accepted (sua trong nhanh nay)** — sua run thanh `47742957161` va `47992705680`. |

## Không đánh giá

- Run deploy that sau khi apply fix (can push commit len main va cho CI chay tiep).
- K1-K8: thay đổi nam trong deploy workflow va test CI workflow, không đổi payload attempt, clock, scoring hoặc authorization.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Job `bootstrap-admin`/`deploy` vẫn chạy khi job `migrate` skip | RED: stash fix -> vitest (2 failed); GREEN: pop stash -> vitest (4 passed) | RED/GREEN xanh sau khi pop |
| Workflow deploy.yml con dien dung (prettier) | `npx prettier --check .github/workflows/deploy.yml` | clean |

## Output kiểm chứng

- RED: stash fix -> `npx vitest run scripts/deploy-workflow.test.ts` -> 2 failed; pop -> rerun -> 4 passed.
- `gh run view 47992705680 --json conclusion,jobs` -> deploy run success voi `migrate`, `bootstrap-admin` va `deploy` skipped.
- `npx prettier --check .github/workflows/deploy.yml` -> All matched files use Prettier code style!

## Giới hạn

- Chưa có run deploy mới sau khi apply fix; chưa commit/push.
- `npm test`, `npm run test:e2e`, `npm run check:language` không pass trong phiên nay do môi trường (DATABASE_URL, `.smoke/` local artifact).

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-08 - Sua deploy bi skip im lang khi khong co migration pending`.