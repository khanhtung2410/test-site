# Thiết kế: constants dùng chung + Prisma 7 + PostgreSQL

> **Trạng thái:** Đã duyệt (chủ dự án xác nhận 2026-12-01)
> **Ngày:** 2026-12-01
> **Liên quan:** [`../plans/`](../plans/), [`docs/ERD.md`](../../ERD.md), [`docs/ARCHITECTURE.md`](../../ARCHITECTURE.md), [`docs/DEPLOY.md`](../../DEPLOY.md), [`AGENTS.md`](../../../AGENTS.md).
> **Phạm vi đã chốt với chủ dự án:** phương án B — nền tảng dữ liệu + seed demo; UI vẫn đọc mock, chưa nối DB.

## 1. Ý định và lý do

Repo hiện là tầng UI mock cho cả ba vai trò; chưa có `src/constants/`, chưa có `prisma/`. Yêu cầu: đưa các giá trị role/trạng thái đang hard-code trong component về một nguồn duy nhất, và dựng nền tảng dữ liệu thật (schema, migration, database local, seed) để giai đoạn auth và nghiệp vụ có chỗ bám vào.

Mẫu tham chiếu là dự án ant-jewelry (`src/constants/roles.ts`, `statuses.ts` cùng test). Khác biệt domain: ant-jewelry có `EDITOR`, trạng thái sản phẩm/blog; repo này có `ADMIN | TEACHER | STUDENT`, trạng thái tài khoản/đề/câu/lượt làm và loại câu `SINGLE | MULTI`.

## 2. Mục tiêu

- Một nguồn duy nhất cho giá trị enum, nhãn tiếng Việt và tone badge; component không còn chuỗi nhãn hard-code.
- `prisma/schema.prisma` khớp `docs/ERD.md`: 12 model, 3 enum, unique/index/onDelete đã chốt.
- Có `prisma.config.ts`, client singleton dùng driver adapter, migration đầu tiên, ba database local và seed demo idempotent.
- Bộ check hiện có vẫn xanh; CI không cần database để chạy `static`, `test`, `build`.

## 3. Không nằm trong phạm vi (non-goals)

- Không nối trang nào vào Prisma; mock giữ nguyên. Chưa có `requireRole` nên đọc dữ liệu thật sẽ vi phạm K8.
- Không làm auth, session, hash so sánh mật khẩu, rate limit, Zod, scoring. Seed chỉ tạo dữ liệu mẫu.
- Không thêm bảng Should (`Class`, `ClassMember`, `ExamClass`).
- Không đổi text hiển thị: E2E đang khẳng định `Đang dùng`, `Đã khóa`, `Đã lưu trữ`, `Đang mở`, `Đã đóng`.

**Anti-goals:** thêm `"type": "module"` chỉ để Prisma chạy mà không kiểm chứng; commit client generate; seed chạy được trên production; đổi nhãn tiếng Việt làm vỡ E2E.

## 4. Ràng buộc

- Prisma 7.10.1 (docs ghi 7.x; bản 8 mới là RC), PostgreSQL 16+ (máy local đang 17), Node 22.
- `AGENTS.md`: không `migrate reset`; database test/e2e riêng; không log mật khẩu; chỉ chữ Việt/Anh; TDD RED trước; mọi kết luận phải có output kèm `EXIT=`.
- Prisma 7: ESM, generator `prisma-client` bắt buộc `output`, URL nằm trong `prisma.config.ts`, cần `@prisma/adapter-pg`, seed không tự chạy sau migrate.
- Repo là CommonJS (`package.json` không có `type`), `vitest.config.ts` dùng `module.exports`.

## 5. Phương án đã cân nhắc

| Phương án | Đánh giá |
|---|---|
| A. Chỉ nền tảng, không seed | Đủ hạ tầng nhưng DB rỗng, khó chứng minh schema chạy đúng. |
| **B. Nền tảng + seed (đã chọn)** | Chứng minh được migration + quan hệ + unique bằng dữ liệu thật; seed nhỏ, idempotent. |
| C. B + nối một màn hình đọc DB | Cần auth trước; rủi ro K8 và kéo PR sang phạm vi khác. |

Cách xử lý ESM của Prisma 7:

| Cách | Đánh giá |
|---|---|
| **B1. Giữ CommonJS, chỉ dùng client ESM trong code server (đã chọn)** | Ít blast radius nhất; Next/Turbopack và Vitest đều xử lý ESM. Phải chứng minh bằng chạy thật. |
| B2. Thêm `"type": "module"` toàn repo | Đúng khuyến nghị Prisma nhưng phải đổi `vitest.config.ts`, kiểm lại Playwright/Next/ESLint; rủi ro cao cho một PR đang mở. |

Nếu B1 thất bại ở `prisma generate`, `next build` hoặc `vitest`, chuyển sang B2 trong cùng PR và ghi lại bằng chứng.

## 6. Thiết kế

### 6.1. `src/constants/statuses.ts`

```ts
export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';
export type StatusConfig = { label: string; tone: StatusTone };

export const accountStatus = { ACTIVE: 'ACTIVE', LOCKED: 'LOCKED' } as const;
export const examStatus = { OPEN: 'OPEN', CLOSED: 'CLOSED' } as const;
export const questionStatus = { ACTIVE: 'ACTIVE', ARCHIVED: 'ARCHIVED' } as const;
export const attemptStatus = {
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  EXPIRED: 'EXPIRED',
} as const;
export const questionType = { SINGLE: 'SINGLE', MULTI: 'MULTI' } as const;
```

- Config map cho từng nhóm, giữ đúng nhãn hiện tại: `Đang dùng`/`Đã khóa`, `Đang mở`/`Đã đóng`, `Đang dùng`/`Đã lưu trữ`, `Đang làm`/`Đã nộp`/`Quá hạn` (`Quá hạn` là chuỗi đang render ở trang kết quả; `docs/HUONG_DAN_VAN_HANH.md` đang ghi `Hết giờ` sẽ được sửa theo).
- `QUESTION_TYPE_LABEL`: `Một đáp án`/`Nhiều đáp án` (không phải trạng thái nên không có tone).
- `UNKNOWN_STATUS_CONFIG = { label: 'Không rõ', tone: 'neutral' }`.
- Hàm: `isAccountStatus`, `isExamStatus`, `isQuestionStatus`, `isAttemptStatus`, `isQuestionType`; `getAccountStatusConfig(locked)`, `getExamStatusConfig(open)`, `getQuestionStatusConfig(archived)`, `getAttemptStatusConfig(status)`.
- Không dùng `Proxy` như ant-jewelry: UI hiện truy cập khóa tĩnh, Proxy chỉ thêm phức tạp. Hàm `get*Config` đã trả fallback.

### 6.2. `src/constants/roles.ts`

```ts
export const role = { ADMIN: 'ADMIN', TEACHER: 'TEACHER', STUDENT: 'STUDENT' } as const;
export type Role = (typeof role)[keyof typeof role];
export const ROLE_CONFIG: Record<Role, StatusConfig> = {
  ADMIN: { label: 'Quản trị', tone: 'warning' },
  TEACHER: { label: 'Giáo viên', tone: 'neutral' },
  STUDENT: { label: 'Học viên', tone: 'neutral' },
};
export const ROLE_OPTIONS = [ADMIN, TEACHER, STUDENT]; // đúng thứ tự select hiện tại
export function isRole(value: unknown): value is Role;
export function getRoleLabel(value: Role): string;
```

`src/features/shared/domain/types.ts` dùng lại `Role`, `AttemptStatus`, `QuestionType` từ constants thay vì khai báo union trùng.

### 6.3. Nối constants vào UI (không đổi text)

Nối mọi chỗ đang render cùng một khái niệm, không chỉ bảy file ban đầu:

- `UsersTable.tsx`, `admin/users/[userId]/page.tsx`: nhãn vai trò, `Đang dùng`/`Đã khóa`.
- `ExamTable.tsx`, `teacher/exams/[examId]/page.tsx`: `Đang mở`/`Đã đóng`.
- `QuestionBank.tsx`, `QuestionDetail.tsx`: `Đang dùng`/`Đã lưu trữ`; thay chỗ in enum thô `MULTI` bằng `QUESTION_TYPE_LABEL`.
- `teacher/exams/[examId]/results/page.tsx`, `ResultSummary.tsx`, `LockedResultScreen.tsx`: trạng thái lượt (`Đã nộp`/`Quá hạn`).
- `RoleSwitch.tsx`: map `student|teacher` sang `STUDENT|TEACHER`.

Không đổi `QuestionNavigator.tsx:57`: `Đang làm` ở đó là chip "câu hiện tại", không phải trạng thái lượt. Chuỗi `Đã nộp · Điểm đã có` trong E2E là câu ghép, không phải nhãn trạng thái, nên không bị ảnh hưởng.

Chuẩn hoá có chủ ý: `RoleSwitch` đang ghi `Admin`, đổi thành `Quản trị` cho khớp bảng quản trị và `ROLE_CONFIG`. Đây là thay đổi chữ duy nhất trên UI; E2E không khẳng định nhãn này.

### 6.4. `prisma/schema.prisma`

- `generator client { provider = "prisma-client"; output = "../src/generated/prisma" }`.
- `datasource db { provider = "postgresql" }` — URL ở `prisma.config.ts` (Prisma 7).
- Enum `Role`, `QuestionType`, `AttemptStatus` trùng giá trị constants.
- 12 model theo ERD, giữ nguyên tên trường; `String` của PostgreSQL là `text`.
- Ràng buộc: `User.username @unique`; `Tag.name @unique`; `@@id` cho `QuestionTag`, `ExamQuestion`; `@@unique([examId, sortOrder])`, `@@unique([attemptId, sortOrder])`, `@@unique([attemptQuestionId, sortOrder])`, `@@unique([attemptId, attemptQuestionId])`, `@@unique([examId, studentId, attemptNumber])`.
- Index theo bảng trong ERD.
- onDelete: `QuestionOption`/`AttemptQuestion`/`AttemptOption`/`AttemptAnswer` Cascade; `ExamQuestion.questionId`, `Question.authorId`, `Exam.authorId`, `Attempt.studentId` Restrict; `AttemptQuestion.sourceQuestionId` SetNull; `AttemptOption.sourceOptionId` là `String?` không FK.
- Không `@@map`: dùng tên model làm tên bảng, giảm sai lệch giữa ERD và migration.

### 6.5. `prisma.config.ts`, client, seed

```ts
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: { url: env('DATABASE_URL') },
});
```

- `src/features/shared/db.ts`: `import 'server-only'`, `PrismaPg` + `PrismaClient`, singleton qua `globalThis` khi không phải production.
- `src/app/api/health/route.ts` (đã nằm trong `ARCHITECTURE.md`): gọi `await connection()` từ `next/server` để buộc render ở request time, chạy `select 1` qua client, trả `200 { status: 'ok', db: 'up' }` hoặc `503 { status: 'error', db: 'down' }`. Không dùng `export const dynamic` vì Next 16.4.6 bật `cacheComponents` và đã bỏ route segment config này; `connection()` là API thay thế đúng trong `node_modules/next/dist/docs`. Route này là bằng chứng Prisma 7 chạy được dưới Next/Turbopack, không trả dữ liệu nghiệp vụ nên không cần auth; E2E và CI không gọi vì CI không có database.
- `prisma/seed.ts`: chặn `NODE_ENV === 'production'`; upsert 3 tài khoản demo (`admin`, `teacher`, `student`, mật khẩu `Demo@12345`, hash bcrypt cost 12), 2 tag, 3 câu hỏi (SINGLE, MULTI, một câu lưu trữ), 1 đề đang mở gồm 2 câu, 1 lượt làm đã nộp kèm `AttemptQuestion`/`AttemptOption`/`AttemptAnswer` (chụp nội dung, có điểm) và 2 bản ghi `LoginAttempt` (một thành công, một thất bại). Nhờ vậy seed chạm cả bảng snapshot, unique `(examId, studentId, attemptNumber)` và `(attemptId, attemptQuestionId)`. Idempotent theo `username`/`name`/nội dung câu và `(attemptId, attemptNumber)`.
- `src/generated/` vào `.gitignore`, `eslint` ignore, `.prettierignore`.

### 6.6. Scripts, database, CI

`package.json`:

```json
"db:generate": "prisma generate",
"db:migrate:dev": "prisma migrate dev",
"db:migrate:deploy": "prisma migrate deploy",
"db:seed": "prisma db seed",
"db:create": "node scripts/create-databases.mjs",
"db:studio": "prisma studio"
```

- `scripts/create-databases.mjs` dùng `pg`, đọc `DATABASE_URL`, tạo `exam_dev`, `exam_test`, `exam_e2e` nếu chưa có (bỏ qua nếu tồn tại), không in mật khẩu.
- Thứ tự setup ghi vào README: `npm ci` → tạo `.env` → `npm run db:create` → `npm run db:generate` → `npm run db:migrate:dev` → `npm run db:seed`.
- Migration đầu: `prisma migrate dev --name init` trên `exam_dev`; `prisma migrate deploy` cho `exam_test`, `exam_e2e`.
- CI: thêm bước `npm run db:generate` (với `DATABASE_URL` giả) vào job `static`, `test`, `build` nếu `prisma generate` đòi biến môi trường; e2e không cần vì không import Prisma. Không thêm service PostgreSQL vào CI ở PR này.

### 6.7. Test

- `src/constants/roles.test.ts`, `statuses.test.ts` theo mẫu ant-jewelry: guard, nhãn, thứ tự options, fallback.
- Test chống lệch schema: đọc `prisma/schema.prisma`, so enum với constants (`Role`, `QuestionType`, `AttemptStatus`).
- TDD: viết test đỏ trước cho constants và test schema; DB được kiểm bằng `migrate status`, `db:seed` chạy hai lần (idempotent) và một truy vấn đếm bản ghi.
- Bằng chứng Prisma chạy dưới Next: gọi `/api/health` trên `next dev` và trên `next start` sau build, nhận `200` với `db: 'up'`; dừng database thì nhận `503` (kiểm một lần, ghi output).

## 7. Ảnh hưởng tài liệu

`ERD.md` (bỏ câu "chưa có schema"), `ARCHITECTURE.md` (Prisma 7 + adapter + generated client, PostgreSQL 16+/local 17), `README.md` (trạng thái, setup, script, tài khoản demo), `DEPLOY.md` (ghi chú local 17), `HANDOVER.md`, `AI_LOG.md`, `docs/reviews/2026-12-01-superpowers.md`. PR #21 được cập nhật theo yêu cầu "same pr"; tiêu đề mở rộng sang nền tảng dữ liệu.

## 8. Rủi ro và cách xử lý

| Rủi ro | Xử lý |
|---|---|
| Prisma 7 ESM không chạy khi repo CJS | Thử B1 bằng chạy thật; thất bại thì chuyển B2 trong cùng PR, ghi bằng chứng. |
| `prisma generate` đòi `DATABASE_URL` | Thêm biến giả trong CI; ghi rõ trong README. |
| Generated client lọt vào lint/format/typecheck | Ignore ở eslint/prettier/git; tsc vẫn cần để resolve type. |
| Seed lỡ chạy production | Guard `NODE_ENV === 'production'` + mật khẩu demo chỉ ghi trong README. |
| Nhãn tiếng Việt đổi làm vỡ E2E | Giữ nguyên chuỗi; test constants khẳng định đúng chuỗi E2E đang dùng. |
| PostgreSQL local 17 khác tài liệu 16 | Schema không dùng tính năng riêng 17; cập nhật tài liệu thành 16+. |

## 9. Việc để builder quyết

- Tên chính xác của index trong migration (Prisma tự sinh).
- Có thêm `db:reset` tiện dụng hay không (không bắt buộc; nếu có phải chặn production).
- Nội dung câu hỏi mẫu trong seed.
- Có giữ `db:studio` hay không.

## 10. Quyết định sau builder check

| Câu hỏi | Quyết định |
|---|---|
| Chuỗi tiếng Việt chuẩn | `Quá hạn` cho `EXPIRED` (đúng chuỗi đang render; sửa `HUONG_DAN_VAN_HANH.md` từ `Hết giờ`). `Quản trị` cho `ADMIN`; `RoleSwitch` đổi từ `Admin` sang `Quản trị` — thay đổi chữ duy nhất trên UI, đã được chủ dự án duyệt. |
| Phạm vi nối constants | Mọi chỗ render cùng khái niệm (danh sách ở §6.3), trừ chip "câu hiện tại" của `QuestionNavigator`. |
| Union nào thay bằng type constants | Chỉ ba union trùng thật: `Attempt.status`, `UserAccount.role`, `Question.type`. Giữ nguyên `User.role: 'STUDENT'`, `ResultRow.status: 'SUBMITTED' \| 'EXPIRED'` và `AttemptQuestion.type: 'single' \| 'multiple'` vì chúng hẹp/different vocabulary có chủ ý; đổi sẽ nới DTO ở ranh giới K1/K8 và làm vỡ `types.test.ts`. |
| Bằng chứng B1 (ESM) | Thêm `/api/health` để Next/Turbopack thật sự import client; nếu route không chạy hoặc build lỗi thì chuyển B2. |
| Seed có chạm bảng attempt | Có: thêm 1 lượt đã nộp + snapshot + đáp án + 2 `LoginAttempt`, để unique/cascade được chứng minh. |
