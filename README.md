# SITE THI TRẮC NGHIỆM ONLINE

Website cho trung tâm đào tạo tổ chức thi trắc nghiệm online. Giáo viên soạn câu hỏi một lần và dùng lại cho nhiều đề; học viên làm bài có giới hạn thời gian trên điện thoại hoặc máy tính; hệ thống tự chấm ngay khi nộp và thống kê kết quả theo đề.

Repo: <https://github.com/khanhtung2410/test-site>

> **Trạng thái:** `main` đã có scaffold Next.js 16.4.6, Prisma 7 + PostgreSQL, session JWT/`requireRole`, luồng học viên thật và các màn teacher/admin đọc/ghi PostgreSQL. K1-K8 có bằng chứng test/E2E tại [`docs/reviews/2026-12-09-acceptance-k1-k8.md`](docs/reviews/2026-12-09-acceptance-k1-k8.md); nghiệm thu chính thức cần link CI xanh của commit/PR. Deploy production qua GitHub Actions (`.github/workflows/deploy.yml`). CI xanh: run [50250954529](https://github.com/khanhtung2410/test-site/actions/runs/50250954529) (sha `238171d`). Deploy xanh: run [50251478200](https://github.com/khanhtung2410/test-site/actions/runs/50251478200) (sha `238171d`, smoke/health production `{"status":"ok","db":"up"}`). Xem [`docs/HANDOVER.md`](docs/HANDOVER.md).

---

## 1. Bài toán

Trung tâm đang thi trên giấy: in đề, chấm tay, nhập Excel. Mỗi đợt mất 2–3 ngày mới có kết quả và không biết câu nào quá dễ hay quá khó.

Ba việc website phải làm:

1. Giáo viên soạn câu hỏi một lần, dùng lại cho nhiều đề.
2. Học viên làm bài online có giới hạn thời gian, trên điện thoại hoặc máy tính.
3. Hệ thống tự chấm ngay khi nộp và thống kê kết quả theo đề, theo câu hỏi.

Điều trung tâm lo nhất là **gian lận** (xem đáp án, kéo dài thời gian, làm lại quá số lần) và **mất bài** khi mạng chập chờn. Vì vậy K1–K4 trong [`docs/SPEC.md`](docs/SPEC.md) là ràng buộc không thể thương lượng.

---

## 2. Vai trò

| Vai trò | Việc chính |
|---|---|
| Admin | Tạo tài khoản, gán vai trò, khóa tài khoản, đặt lại mật khẩu |
| Giáo viên | Ngân hàng câu hỏi, tạo đề, xem kết quả đề của mình |
| Học viên | Làm đề đang mở, tự lưu, nộp bài, xem điểm của mình |

Không có tự đăng ký, thanh toán, đăng nhập mạng xã hội, câu tự luận, câu có hình/công thức, giám sát camera hay chống chụp màn hình.

---

## 3. Công nghệ

| Thành phần | Hiện có | Kế hoạch |
|---|---|---|
| Framework | Next.js 16.4.6 (App Router) | Giữ nguyên |
| UI | React 19.3.1, Tailwind CSS 4.3.5 | Thiết kế mobile-first |
| Ngôn ngữ | TypeScript 5.x strict | Giữ nguyên |
| Database / ORM | Prisma 7.10.1 (`@prisma/adapter-pg`), PostgreSQL 17.6 local | PostgreSQL managed cho production |
| Validation | — | Zod 4 |
| Authentication | — | JWT HS256 trong cookie `httpOnly`, bcryptjs |
| Test | Vitest 5, Playwright, axe | Lighthouse CI |
| Lint / Format | ESLint 9, Prettier 3 | Giữ nguyên; major được Dependabot `ignore` tới khi có CI |

Ứng dụng là **một Next.js project duy nhất**: Server Components cho phần đọc, Server Actions cho mutation. Không có backend REST riêng. Kiến trúc chi tiết ở [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 4. Chạy local từ clone mới

Yêu cầu: **Node.js 22**, **npm 10 trở lên**, **Git**, **PostgreSQL 16 trở lên** (máy đang dùng 17.6, cài sẵn hoặc chạy Docker).

```bash
git clone https://github.com/khanhtung2410/test-site.git
cd test-site
cp .env.example .env
```

Sửa `DATABASE_URL` trong `.env` cho đúng PostgreSQL local. Đặt `AUTH_SECRET` là chuỗi ngẫu nhiên (không dùng giá trị mẫu; có thể tạo bằng `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`).

Ví dụ local:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/exam_dev?schema=public"
AUTH_SECRET="thay-bang-chuoi-ngau-nhien-du-dai"
```

`.env` và `.env.local` đã nằm trong `.gitignore`; chỉ `.env.example` được commit.

Nếu chưa có PostgreSQL, chạy Docker:

```bash
docker run --name exam-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=exam_dev \
  -p 5432:5432 \
  -d postgres:16
```

Cài dependency, tạo database, migrate, seed rồi kiểm tra:

```bash
npm ci
npm run db:create
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

Chạy test (Vitest dùng `exam_test`; đặt `DATABASE_URL` trỏ tới `exam_test` trước khi chạy):

```bash
# PowerShell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/exam_test?schema=public"
npm test
```

Chạy E2E (Playwright dùng `exam_e2e`, production build). Thay `<password>` bằng mật khẩu PostgreSQL local (xem `.env`/`.env.e2e` trên máy chạy):

```bash
# PowerShell
$env:DATABASE_URL="postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public"
npm run db:migrate:deploy
npm run db:seed
npm run build
npm run test:e2e
```

Ghi chú: `db:migrate:deploy` và `db:seed` dùng `DATABASE_URL` hiện tại; vì vậy cần chạy lại hai lệnh này khi đổi sang `exam_test`/`exam_e2e`. Nếu muốn giữ `.env` cho `exam_dev`, chỉ đổi `DATABASE_URL` trong shell/session hiện tại.

Chạy ứng dụng:

```bash
npm run dev
```

Mở `http://localhost:3000`. Mặc định sẽ vào `/login`.

---

## 5. Tài khoản demo

Sau khi chạy `npm run db:seed`, các tài khoản demo (mật khẩu chung `Demo@12345`):

| Vai trò | Tên đăng nhập | Ghi chú |
|---|---|---|
| Admin | `admin`, `admin2`, `admin3` | Cùng thấy toàn bộ người dùng |
| Giáo viên | `teacher` | 6 câu hỏi, 4 đề |
| Giáo viên | `teacher2` | 2 câu hỏi, 1 đề riêng |
| Giáo viên | `teacher3` | 2 câu hỏi, 1 đề riêng |
| Học viên | `student` | 2 lượt làm bài |
| Học viên | `student2` | 3 lượt làm bài |
| Học viên | `student3` | 3 lượt làm bài |
| Học viên | `locked` | Tài khoản bị khóa, dùng để kiểm tra chặn đăng nhập |

Đây là tài khoản demo cho local/test.

Tài khoản demo production (để kiểm tra 3 vai trò, không dùng cho dữ liệu thật):

| Vai trò | Tên đăng nhập | Ghi chú |
|---|---|---|
| Admin | `admin` | Tài khoản quản trị production (mật khẩu do owner quản lý, không ghi trong repo) |
| Giáo viên | `demo_teacher01` | Tài khoản demo production |
| Học viên | `demo_student01` | Tài khoản demo production |

Mật khẩu demo production quản lý bằng secret `PROD_ADMIN_PASSWORD` (environment `production` trên GitHub Actions), không ghi trong repo. Khi bàn giao thật, tạo tài khoản thật bằng script quản trị và đổi/xóa tài khoản demo.

---

## 6. Scripts

| Lệnh | Trạng thái | Mục đích |
|---|---|---|
| `npm run dev` | Có | Dev server có hot reload |
| `npm run build` | Có | Build production |
| `npm run start` | Có | Chạy bản build |
| `npm run lint` | Có | ESLint |
| `npm run typecheck` | Có | `next typegen && tsc --noEmit`; kiểm chứng từ clone sạch, xem `docs/DEPLOY.md` |
| `npm test` | Có | Vitest unit |
| `npm run test:watch` | Có | Vitest watch |
| `npm run test:e2e` | Có | Playwright trên production build |
| `npm run smoke:perf` | Có | Seed tạm, đăng nhập thật, Lighthouse mobile trên `/attempts/<id>`, xoá dữ liệu; cần `SITE_URL`, `DATABASE_URL` |
| `npm run smoke:cleanup` | Có | Xoá dữ liệu smoke theo `.smoke/manifest.json` (idempotent) |
| `node --env-file=.env.demo scripts/record-demo.mjs` | Có | Quay video demo D3 trên site thật theo kịch bản ở mục 6.1 |
| `npm run format` / `format:check` | Có | Prettier ghi / kiểm tra |
| `npm run db:create` | Có | Tạo `exam_dev`, `exam_test`, `exam_e2e` nếu chưa có |
| `npm run db:migrate:dev` | Có | Tạo/áp dụng migration local |
| `npm run db:migrate:deploy` | Có | Áp dụng migration có sẵn (không tạo mới) |
| `npm run db:migrate:extra` | Có | Áp migration cho `exam_test` và `exam_e2e` |
| `npm run db:generate` | Có | Generate Prisma Client |
| `npm run db:seed` | Có | Dữ liệu demo local/test |
| `npm run db:studio` | Có | Prisma Studio |
| `npx tsx scripts/seed-prod-admin.ts` | Có | Tạo đúng một ADMIN cho production; idempotent, không đổi mật khẩu/khoá đã có |
| `npm run check:language` | Có | Kiểm tra quy tắc chữ Việt/Anh |
| `npm run audit:production` | Kế hoạch | `npm audit --omit=dev --audit-level=high` |

Smoke production cục bộ (dùng `exam_dev` và `next dev`, vì cookie `secure` chỉ bật khi `NODE_ENV=production`):

```bash
SMOKE_TAG=local1 DATABASE_URL="postgresql://..." SITE_URL="http://localhost:3000" npm run smoke:perf
npm run smoke:cleanup
```

Không chạy smoke này trên production bằng tay; production chỉ chạy qua `deploy.yml`.

Tóm tắt `EXIT=` nằm trong `AI_LOG.md` mục ngày 2026-11-26; output đầy đủ từ trạng thái sạch nằm trong [`docs/reviews/2026-11-27-mentor-document-state.md`](docs/reviews/2026-11-27-mentor-document-state.md) mục "Bổ sung sau fix".

### 6.1. Quay video demo D3

Video demo D3 quay lại trên bản production build (`https://test-site-kappa-dusky.vercel.app`) đã có bản sửa đồng hồ, tổng timeline ~159 giây (≤ 3 phút), chứa cảnh hai tab có khung tab 2 hình trong hình và cảnh hết giờ hiện "Đang chốt bài...". File trong repo: [`docs/demo-d3-prod.webm`](demo-d3-prod.webm) (video chính), [`docs/demo-d3-prod-tab2.webm`](demo-d3-prod-tab2.webm) (khung tab 2), [`docs/demo-d3-prod-timeline.json`](demo-d3-prod-timeline.json) (thời gian các cảnh). Máy không có ffmpeg nên commit webm; nếu cần MP4, chạy `ffmpeg -i docs/demo-d3-prod.webm -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart docs/demo-d3-prod.mp4`.

Script `scripts/record-demo.mjs` dùng Playwright quay các cảnh trên giao diện điện thoại: đăng nhập, làm bài và tải lại trang, mất mạng rồi có mạng lại, nộp bài, hết giờ ở đề ngắn, nộp bài từ hai tab. Ở cảnh hai tab, script quay thêm tab 2 và in lệnh `ffmpeg` ghép tab 2 thành khung nhỏ (picture-in-picture) để người xem thấy cả tab 1 và tab 2. Video đầu ra nằm trong `demo-videos/` (đã gitignore), không commit file video hay thông tin đăng nhập.

Tạo `.env.demo` ở thư mục gốc repo (đã gitignore, không commit) với các biến sau:

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `DEMO_BASE_URL` | Có | URL site cần quay, ví dụ `https://test-site-kappa-dusky.vercel.app` |
| `DEMO_STUDENT_USERNAME` | Có | Tài khoản học viên demo dùng riêng để quay |
| `DEMO_STUDENT_PASSWORD` | Có | Mật khẩu tài khoản học viên demo |
| `DEMO_EXAM_MAIN` | Có | Tên đề chính đúng như học viên thấy; cần từ 3 câu, ít nhất 2 lượt làm |
| `DEMO_EXAM_SHORT` | Có | Tên đề ngắn dùng cho cảnh hết giờ; nên có thời lượng khoảng 1 phút |
| `DEMO_SHORT_SECONDS` | Không | Thời lượng đề ngắn (giây) để chờ cảnh hết giờ, mặc định `45` |
| `DEMO_EXAM_TWO_TABS` | Không | Tên đề cho cảnh hai tab, mặc định dùng `DEMO_EXAM_MAIN` và cần thêm một lượt |
| `DEMO_PACE` | Không | Hệ số nghỉ giữa các thao tác, mặc định `1`; giảm xuống khoảng `0.3`–`0.5` nếu video dài quá 180 giây |
| `DEMO_HEADED` | Không | Đặt `1` để mở trình duyệt hiển thị khi quay |

Chạy quay:

```bash
node --env-file=.env.demo scripts/record-demo.mjs
```

Nếu một cảnh lỗi, script vẫn lưu phần video đã quay và in tên cảnh bị lỗi để sửa selector hoặc cấu hình. Khi chạy trên production, script tạo lượt làm bài thật: chỉ dùng tài khoản học viên demo, không dùng tài khoản cá nhân, và dọn dữ liệu thử sau khi quay theo `docs/DEPLOY.md` mục 9. Các tài khoản, câu hỏi, đề tạm đã tạo để quay phải được xóa sau khi kiểm tra xong.

Sau khi quay xong, script lưu `demo-videos/demo-d3.webm`, `demo-videos/demo-d3-tab2.webm`, `demo-videos/demo-d3-timeline.json` và in sẵn lệnh `ffmpeg` ghép tab 2 thành khung nhỏ (picture-in-picture) trong video chính. Chạy lệnh `ffmpeg` đó để tạo MP4 rồi kiểm tra thời lượng (cần cài `ffmpeg` và `ffprobe`):

```bash
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 demo-videos/demo-d3.mp4
```

Nếu chỉ cần video chính không có khung tab 2, có thể tự chuyển `demo-videos/demo-d3.webm` sang MP4 bằng `ffmpeg -i demo-videos/demo-d3.webm -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart demo-videos/demo-d3.mp4`, nhưng bản nộp nên dùng lệnh ghép tab 2 để cảnh hai tab thấy rõ cả hai tab.

Thời lượng phải nhỏ hơn hoặc bằng 180 giây. Sau đó tải video lên YouTube (unlisted), Google Drive (chia sẻ bằng link) hoặc đính kèm lên GitHub bằng `gh pr comment --attach` và dán link vào mục Video demo ở đầu mục 6.1.

---

## 7. Cấu trúc dự án (đích đến)

```text
test-site/
├── src/
│   ├── app/
│   │   ├── (auth)/login/          # Đăng nhập
│   │   ├── (student)/exams/       # Danh sách đề, làm bài, kết quả
│   │   ├── (teacher)/teacher/     # Câu hỏi, đề, kết quả
│   │   ├── (admin)/admin/users/   # Quản lý tài khoản
│   │   └── api/health/            # Health check
│   ├── features/
│   │   ├── auth/                  # Session, login, rate limit
│   │   ├── users/                 # Quản lý tài khoản
│   │   ├── questions/             # Ngân hàng câu hỏi, tag
│   │   ├── exams/                 # Tạo/sửa đề, danh sách đề
│   │   ├── attempts/              # Bắt đầu, lưu, nộp, hết hạn
│   │   ├── scoring/               # Hàm chấm thuần, thống kê
│   │   └── shared/                # DB, domain, validation, format
│   ├── constants/                 # Role, trạng thái, nhãn
│   └── proxy.ts                   # Chuyển hướng UX, không phải phân quyền
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── e2e/                           # Playwright specs
├── docs/                          # Tài liệu dự án
├── public/                        # Static assets
└── package.json
```

Mỗi feature tự chứa `components/`, `actions/`, `queries/`, `lib/`, test đặt cạnh code. Trang trong `src/app` chủ yếu compose feature, không gọi Prisma trực tiếp.

---

## 8. Database

- PostgreSQL 16 cho local, test, e2e và production. Không dùng SQLite.
- Local: `exam_dev`; test: `exam_test`; e2e: `exam_e2e`.
- Schema hiện có: [`docs/ERD.md`](docs/ERD.md) và `prisma/schema.prisma`.
- Migration PostgreSQL có sẵn trong `prisma/migrations/`; không sửa database production bằng tay.
- Chi tiết deploy và rollback: [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## 9. Kiểm thử

Các lệnh dưới đây đã có script; kết quả kiểm thử phải được xác minh trên đúng commit đang xét.

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
npm run test:e2e
```

- **Unit:** hàm chấm điểm, xáo trộn, validate, permission, format thời gian.
- **Integration:** bắt đầu/nộp song song, lưu sau hạn, snapshot, session revocation — dùng PostgreSQL thật.
- **E2E:** luồng thường, tải lại, mất mạng, hết giờ, quét rò đáp án, bàn phím, axe.

Bằng chứng clone mới (clean-clone): toàn bộ lệnh và `EXIT=` từng bước từ bản sao sạch của `main` nằm ở [`docs/reviews/2026-12-25-clone-fresh-evidence.md`](docs/reviews/2026-12-25-clone-fresh-evidence.md) (67 file / 544 test unit, 104 test E2E, mọi lệnh `EXIT=0`).

TDD bắt buộc cho K2–K7; chi tiết ở [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).

---

## 10. Deploy

Production deploy **chỉ qua GitHub Actions**, không deploy tay:

- CI: lint, typecheck, test, build, e2e, Lighthouse.
- Deploy: migration gate → Vercel prebuilt → liveness check → production smoke (seed tạm, đăng nhập thật, Lighthouse mobile trên màn làm bài) → cleanup → rollback nếu smoke fail.
- URL production: TBD.

Quy trình, biến môi trường và rollback: [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## 11. Tài liệu

| File | Nội dung |
|---|---|
| [`docs/SPEC.md`](docs/SPEC.md) | Đặc tả sản phẩm, quyết định, luồng, state machine, wireframe, nghiệm thu |
| [`docs/MOCKUPS.md`](docs/MOCKUPS.md) | Mockup Figma: 22 frame mobile/desktop, design token, trạng thái, plugin local |
| [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) | FR-01…FR-27, NFR, quy tắc nghiệp vụ, validation, truy vết K |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Kiến trúc, module, luồng request, transaction, ADR |
| [`docs/ERD.md`](docs/ERD.md) | Mô hình dữ liệu, ràng buộc, index |
| [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md) | Ma trận quyền, quy tắc bản ghi |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Mô hình đe dọa, kiểm soát, việc còn thiếu |
| [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) | Nhánh, commit, PR, review, TDD |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | CI/CD, migration, rollback, vệ sinh dữ liệu |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Ngưỡng hiệu năng và cách đo |
| [`docs/HUONG_DAN_VAN_HANH.md`](docs/HUONG_DAN_VAN_HANH.md) | Hướng dẫn cho admin, giáo viên, học viên |
| [`docs/HANDOVER.md`](docs/HANDOVER.md) | Trạng thái, việc còn lại, quyết định, rủi ro |
| [`docs/reviews/TEMPLATE.md`](docs/reviews/TEMPLATE.md) | Mẫu ghi review |
| [`AGENTS.md`](AGENTS.md) | Quy tắc cho coding agent, Superpowers, K1–K8 |
| [`AI_LOG.md`](AI_LOG.md) | Nhật ký sử dụng AI |

Ngôn ngữ tài liệu: tiếng Việt, giữ nguyên thuật ngữ kỹ thuật và identifier tiếng Anh. `AGENTS.md` và `ERD.md` dùng tiếng Anh để chính xác.

---

## 12. License

Repository chưa có file `LICENSE`; loại license đang để TBD.
