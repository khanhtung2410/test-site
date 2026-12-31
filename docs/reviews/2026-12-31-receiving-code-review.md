# Code review — A1-A4 domain check trong deploy.yml, gitleaks rules, redact mật Postgres, quy tắc không dán secret vào chat (2026-12-31)

- **Skill:** receiving-code-review
- **Phạm vi:** `.github/workflows/deploy.yml` (A1), `.gitleaks.toml` và `.github/workflows/ci.yml` (A2), `docs/superpowers/plans/2026-12-04-student-flow-real-states.md` và 2 file `.superpowers\sdd\...` (A3), `AGENTS.md`, `docs/DEPLOY.md`, `docs/SECURITY.md` (A4), `prisma/seed-safety.test.ts`, `scripts/seed-prod-admin.test.ts`, `AI_LOG.md`.
- **Base:** 09e0fabd7b8fef057734b6b72a17198d0d3ff9e9 | **Head:** c31c495a3e50e0e72d68582ee6a9b4d0fd4ea91e
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - A1-A4: domain check trong deploy.yml, gitleaks rules, redact mật Postgres, quy tắc không dán secret vào chat`.

## Phương pháp

- Nhận review findings A1-A4 (bằng văn bản trong prompt), đọc lại source thật từ `09e0fab`, kiểm chứng từng finding, sửa, rồi chạy lại bộ kiểm tra đầy đủ từ trạng thái sạch (`rm -rf .next`, `npm ci`, `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`, `npm run db:migrate:deploy` + `npm run db:seed` cho `exam_e2e`, `npm run test:e2e`).
- Tái hiện bằng gitleaks 8.24.2. Vì CI checkout chỉ gồm file tracked và chạy `gitleaks detect --source . --no-git --redact`, tôi tạo mirror bằng `git archive HEAD` (chỉ file tracked) để quét đúng ngữ cảnh CI; đồng thời quét cả working tree để phân biệt artifact gitignored. Secret giả postgres phải đỏ với config mới (EXIT=1) và xanh với config cũ (EXIT=0); file fake2 (postgres URL + JWT + RSA private key) phải đỏ với đủ 3 rule.
- Kiểm tra cú pháp toàn bộ khối `run:` của `deploy.yml` và `ci.yml` bằng Git Bash `bash -n` sau khi thay các biểu thức `${{ ... }}` bằng token an toàn; parse YAML bằng js-yaml.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| A1 | Critical · `.github/workflows/deploy.yml:206-281` | Bước "Capture current production deployment" dùng `GET /v6/deployments?...&limit=1` (trả bản READY mới nhất, không phải deployment đang đứng sau domain); rollback target sai; domain production có thể không trỏ deployment mới trước smoke. | **Accepted (sửa trong nhánh này)** — bước capture đổi sang `GET /v4/aliases?domain={domain}&teamId={org}&limit=100`, lọc đúng `x.alias === DOMAIN_HOST` và lấy `deploymentId`; bước deploy resolve id mới qua `GET /v13/deployments/{host}`; bước mới "Ensure production domain serves the new deployment" so sánh id domain với id mới, nếu khác gọi `POST /v10/projects/{projectId}/promote/{newId}` với `Content-Type: application/json` + body `{}` (theo đúng Vercel CLI/OpenAPI), rồi kiểm lại, vẫn khác thì exit 1 trước smoke; rollback giữ target `steps.previous.outputs.id` và đã có điều kiện `!= ''`. Toàn bộ 46 khối `run:` của 2 workflow qua `bash -n`. |
| A2 | Important · `.gitleaks.toml:1-32`, `.github/workflows/ci.yml:19` | Cấu hình chỉ có `[allowlist]`, không `[extend] useDefault = true`, nên nếu được nạp thì gitleaks chạy với 0 luật; luật mặc định không bắt postgres URL có password. | **Accepted (sửa trong nhánh này)** — thêm `[extend] useDefault = true`, thêm rule `postgresql-url-with-password` (regex `postgres(?:ql)?://[^:\s]+:([^@\s]+)@`, `secretGroup = 1`); allowlist thu gọn còn 6 giá trị exact có neo `^...$` (`postgres`, `<password>`, `mật-khẩu`, `StrongPass123`, `NewStrongPass123`, `phase1-test-secret-...`) sau khi quét mirror `git archive HEAD`; KHÔNG đưa mật Postgres thật hay prefix token vào config. Thêm `--config .gitleaks.toml` vào lệnh CI (đã chứng minh bản 8.24.2 tự nạp config khi `--source .`, nhưng khai báo tường minh). |
| A3 | Important · `docs/superpowers/plans/2026-12-04-student-flow-real-states.md:81,356` và 2 file `.superpowers\sdd\...` | Chuỗi mật Postgres cũ còn trong repo công khai (đã redact bằng `postgres:***@`). | **Accepted (sửa trong nhánh này)** — thay bằng `postgres:***@`; quét lại working tree (kể cả file ẩn, trừ `.git`) không còn chuỗi mật cũ; mật khẩu local hiện tại chỉ nằm trong `.env*` đã gitignore; lịch sử git vẫn còn chuỗi cũ theo quyết định không viết lại lịch sử. |
| A4 | Minor · `AGENTS.md:73-76` | Quy tắc "không dán secret vào chat" chưa có. | **Accepted (sửa trong nhánh này)** — thêm quy tắc "Never paste secret values into chat; read secret values from environment variables (for example `PROD_ADMIN_PASSWORD`)." |
| B1 | Important · `prisma/seed-safety.test.ts:13`, `scripts/seed-prod-admin.test.ts:74,97` | Placeholder `secret`/`pass` trong URL postgres test bị cho allowlist regex `secret`/`pass` (quá rộng, có thể che mật thật chứa "pass"). | **Accepted (sửa trong nhánh này)** — thay bằng `***`; bỏ allowlist `secret`/`pass`. |
| B2 | Minor · `AI_LOG.md:9` | Prompt nguyên văn chứa ví dụ `postgresql://user:mật-khẩu@host`; gitleaks (rule postgres) báo leak. | **Accepted (cho allowlist regex `mật-khẩu` trong `.gitleaks.toml` thay vì viết lại prompt).** |
| B3 | Minor · 2 file `.superpowers\sdd\...` | Chuỗi mật Postgres cũ còn sót (bị che bởi allowlist tạm). | **Accepted (redact bằng `postgres:***@`; file gitignored nên không nằm trong commit).** |
| B4 | Minor · `.next` (build output) | Repo scan gitleaks (chạy sau `npm run build`) bắt 8 generic-api-key trong `.next/server/*` (khóa ký tự tự sinh của build). | **Rejected (không sửa)** — `.next` là artifact build, không phải file repo; CI secret scan chạy trên checkout sạch không có `.next`. Đã xóa `.next` trước scan cuối và ghi rõ. |

## Không đánh giá

- Chưa chạy được Vercel API thật (thiếu VERCEL_TOKEN) nên chưa xác nhận bước domain check/promote và rollback target bằng một deploy run trên GitHub Actions; chỉ đối chiếu hợp đồng API và `bash -n`.
- Chưa chạy thật các script `run: |` trên runner ubuntu; mới kiểm tra cú pháp bằng `bash -n` (Git Bash 5.2) cho 46 khối.
- Mật khẩu admin production chưa đổi (thao tác ngoài repo, cần owner/chủ dự án).
- `.superpowers\` là gitignored nên 2 file redact không nằm trong commit; lịch sử git vẫn còn mật Postgres cũ và quyết định của owner là không viết lại lịch sử.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| gitleaks config mặc định được extend (useDefault) | `a4-gitleaks-version.txt` (8.24.2); file fake2 scan đủ 3 leaks (`private-key`, `jwt`, `postgresql-url-with-password`) | Đạt |
| rule postgres URL có password bắt được | `a4-gitleaks-fake-new.txt`: `leaks found: 1`, EXIT=1; config cũ `a4-gitleaks-fake-old.txt`: `no leaks found`, EXIT=0 | Đạt |
| checkout sạch (chỉ file tracked) không dính secret | mirror `git archive HEAD`: `a4-gitleaks-mirror-auto.txt` (lệnh CI không `--config`, tự nạp config) và `a4-gitleaks-mirror-explicit.txt` đều `no leaks found`, EXIT=0 | Đạt |
| allowlist không che secret thật | `a4-gitleaks-worktree-summary.txt`: quét cả working tree còn 181 finding/41 file nhưng 100% file gitignored (`.env*`, `.smoke/`, `.superpowers/`), 0 finding tracked; không còn mật Postgres/prefix token trong `.gitleaks.toml` | Đạt |
| placeholder `secret`/`pass` trong test files thay bằng `***` | `a4-targeted-tests.txt`: 2 files, 24 tests passed, EXIT=0; chuỗi `***` được gitleaks tự bỏ qua | Đạt |
| toàn bộ check set từ trạng thái sạch | `ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`: tất cả EXIT=0 (unit 79 files/735 tests; e2e 122 tests trên chromium + pixel7) | Đạt |
| workflow YAML hợp lệ và run block đúng cú pháp bash | parse js-yaml OK; `a4-bash-n.txt`: 46/46 khối `run:` qua `bash -n`, EXIT=0 | Đạt |

## Output kiểm chứng

Toàn bộ stdout/stderr kèp mã thoát của từng lệnh kiểm tra đã được dán nguyên văn trong PR body theo `AGENTS.md` rule 12. Các file tạm lưu output:

- `ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt` (full check từ trạng thái sạch: `npm ci`, `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`, `npm run db:migrate:deploy`, `npm run db:seed`, `npm run test:e2e`)
- `a4-gitleaks-version.txt` (version `8.24.2`, sha256 `E2B9BA6BAA1CD385033B37572B084188F351D48EC586EB2CFBC5AF10C72BFEB9`)
- `a4-gitleaks-mirror-auto.txt` (mirror `git archive HEAD`, lệnh CI không `--config`: `no leaks found`, EXIT=0)
- `a4-gitleaks-mirror-explicit.txt` (mirror với `--config .gitleaks.toml`: `no leaks found`, EXIT=0)
- `a4-gitleaks-fake-new.txt` (postgres URL giả + config mới: `leaks found: 1`, EXIT=1)
- `a4-gitleaks-fake-old.txt` (cùng secret + config cũ: `no leaks found`, EXIT=0)
- `a4-gitleaks-fake2-new.txt` (postgres + JWT + RSA key + config mới: `leaks found: 3`, EXIT=1)
- `a4-gitleaks-fake2-old.txt` (fake2 + config cũ: `no leaks found`, EXIT=0)
- `a4-gitleaks-worktree-summary.txt` (quét working tree: 181 finding/41 file gitignored, 0 tracked, EXIT=1 — kết quả mong đợi với artifact local)
- `a4-bash-n.txt` (`bash -n` 46 khối run workflow: EXIT=0)
- `a4-targeted-tests.txt` (2 test files, 24 tests passed, EXIT=0)
- `a4-prettier-files.txt` ("All matched files use Prettier code style!", EXIT=0)
- `a4-check-language.txt` ("All tracked text files use Vietnamese and English letters only.", EXIT=0)

## Giới hạn

- Chưa chạy được Vercel API (thiếu VERCEL_TOKEN) nên chưa kiểm chứng bằng run thật trên GitHub Actions/ubuntu cho bước domain check/promote và rollback target (cần log id domain khớp); hợp đồng API đã đối chiếu tài liệu chính thức: `GET /v4/aliases` trả `aliases[].deploymentId`, promote là `POST /v10/projects/{projectId}/promote/{deploymentId}` với body JSON `{}` (201/202; 422 nếu deployment không phải production target).
- Đã chạy `bash -n` bằng Git Bash 5.2 cho 46 khối `run:` của `deploy.yml`/`ci.yml` (EXIT=0) sau khi thay `${{ ... }}`; chưa chạy thật các script trên runner ubuntu.
- Mật khẩu admin production chưa đổi (thao tác ngoài repo, cần owner/chủ dự án).
- `.superpowers\` là gitignored nên 2 file redact không nằm trong commit.
- Quét toàn bộ working tree với config mới báo 181 finding trong 41 file gitignored/untracked (`.env*`, `.smoke/`, `.superpowers/`), 0 finding tracked; các artifact này từng khiến allowlist cũ phình to và chứa cả mật Postgres thật. Owner nên dọn `.smoke/`, `.superpowers/` trên máy và cân nhắc xoay token/mật khẩu trong `.env.production` nếu file từng được chia sẻ. `.next` là artifact build và đã bị xóa trước các lần scan mirror.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - A1-A4: domain check trong deploy.yml, gitleaks rules, redact mật Postgres, quy tắc không dán secret vào chat`.
