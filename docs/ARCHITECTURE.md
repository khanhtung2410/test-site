# KIẾN TRÚC — SITE THI TRẮC NGHIỆM ONLINE

> **Trạng thái:** scaffold Next.js 16.4.6, Prisma 7 + PostgreSQL, session JWT, `requireRole`, luồng học viên thật và các màn teacher/admin đã nối query/action thật trên `main`. K1-K8 có bằng chứng test/E2E và mapping tại [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md).
> **Ngày:** 2026-11-26 (cập nhật 2026-12-04)
> **Nguồn quyết định:** [`SPEC.md`](SPEC.md) mục 3. Tài liệu này giải thích **cách** xây, không lặp lại **vì sao** chọn sản phẩm.

---

## 1. Mục đích và giới hạn

Tài liệu này đủ để một lập trình viên khác tiếp tục dự án mà không cần hỏi lại người viết: biết code nằm ở đâu, luồng đi qua những tầng nào, chỗ nào dễ sai và test nào bảo vệ.

**Giới hạn:** scaffold, script kiểm tra, test, CI, schema Prisma, migration, ba database local, seed demo, `/api/health`, session JWT, `requireRole`, `runSerializable`, luồng học viên thật và các màn teacher/admin đã nối query/action thật trên `main`. Import CSV/thống kê/lớp học, màn xem lại đáp án đầy đủ, CodeQL/secret scan chuyên dụng và deploy production đã kiểm chứng chưa có; trạng thái hiện tại ở [`HANDOVER.md`](HANDOVER.md).

---

## 2. Tổng quan hệ thống

Một ứng dụng Next.js duy nhất, deploy trên Vercel, database PostgreSQL. Không có backend REST riêng, không có service thứ hai.

```mermaid
flowchart LR
    B[Trình duyệt] -->|HTTPS| N[Next.js 16 trên Vercel]
    N --> RSC[Server Components]
    N --> SA[Server Actions]
    N --> RH[Route Handlers]
    RSC --> Q[Query functions]
    SA --> D[Domain services]
    RH --> D
    Q --> P[Prisma Client]
    D --> P
    P --> DB[(PostgreSQL)]
    GH[GitHub Actions] -->|lint, test, build, e2e| N
    GH -->|deploy sau khi CI xanh| N
```

| Thành phần | Vai trò |
|---|---|
| Server Components | Đọc dữ liệu, render HTML; không gửi Prisma object thẳng xuống client |
| Server Actions | Mọi thao tác ghi: đăng nhập, tạo câu hỏi, lưu đáp án, nộp bài |
| Route Handlers | Chỉ dùng cho health check, cron nội bộ (nếu sau này cần) và tệp tải xuống; không dùng làm REST API |
| Query functions | Hàm đọc dữ liệu, đặt trong `src/features/*/queries/` |
| Domain services | Logic thuần và transaction: chấm điểm, xáo trộn, bắt đầu/nộp lượt |
| Prisma | Truy cập PostgreSQL, migration, seed |
| PostgreSQL | Nguồn dữ liệu duy nhất; không dùng SQLite ở bất kỳ môi trường nào |

---

## 3. Công nghệ

### 3.1. Scaffold hiện có

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Next.js | 16.4.6 | App Router; đọc hướng dẫn trong `node_modules/next/dist/docs/` trước khi viết code |
| React | 19.3.1 | Server Components mặc định |
| TypeScript | 5.x, strict | `tsconfig.json`; script `typecheck` |
| Tailwind CSS | 4.3.5 | Mobile-first; `src/app/globals.css` giữ import Tailwind, token font `--font-heading`/`--font-body` và nền/chữ tối thiểu; font Lexend/Source Sans 3 self-host qua `next/font/google` với `display: optional`; không font Geist; design token xem `MOCKUPS.md` |
| ESLint | 9.x | `eslint-config-next`; major được `ignore` trong Dependabot tới khi có CI |
| Prettier | 3.x | `format` và `format:check`; cấu hình trong `.prettierrc` |
| Prisma | 7.10.1 | Generator `prisma-client` (không phải `prisma-client-js`), sinh TypeScript vào `src/generated/prisma` — thư mục này **gitignore**, phải chạy `npm run db:generate` sau mỗi `npm ci` |
| Driver adapter | `@prisma/adapter-pg` 7.10.1 | Prisma 7 không dùng engine nhị phân cho PostgreSQL; client nhận `new PrismaPg({ connectionString })` |
| PostgreSQL | 16 trở lên | Máy local đang dùng 17.6; ba database `exam_dev`, `exam_test`, `exam_e2e` |
| Constants | `src/constants/` | Nhãn vai trò/trạng thái dùng chung, không phụ thuộc React; xem mục 4 |

### 3.2. Kế hoạch bổ sung

| Thành phần | Phiên bản dự kiến | Vai trò |
|---|---|---|
| Zod | 4.x | Validate input ở server |
| jose | 6.x | Ký và xác minh JWT phiên |
| Vitest | 5.1.2 | Unit và integration test |
| Playwright | 1.x | E2E, quét a11y, chụp màn hình |
| @axe-core/playwright | 4.x | Kiểm tra accessibility |
| @lhci/cli | 0.15.x | Lighthouse CI |

Không thêm thư viện UI lớn. Component dùng Tailwind và HTML gốc để giữ bundle nhỏ và ngữ nghĩa tốt.

---

## 4. Phân tầng

```text
Trình duyệt
  └── src/app/**/page.tsx, layout.tsx        (Server Components)
        ├── src/features/*/queries/*.ts      (đọc)
        └── form + Server Action             (ghi)
              └── src/features/*/actions/*.ts
                    ├── Zod schema
                    ├── getSession / requireRole / ownership inline
                    ├── domain service (transaction)
                    └── Prisma
                          └── PostgreSQL
```

Quy tắc:

- `src/app` chủ yếu compose feature; không gọi Prisma trực tiếp.
- Client Component chỉ dùng khi cần state, event hoặc browser API. Màn làm bài là Client Component cho phần chọn đáp án và đồng hồ; dữ liệu vẫn do server truyền xuống.
- Không import Prisma (kể cả `@/generated/prisma/client`) trong file có `"use client"`. Dùng `import "server-only"` ở query/action.
- Không trả nguyên Prisma object qua ranh giới server → client. Luôn map sang DTO.
- Client Prisma chỉ được tạo trong `src/features/shared/db.ts` (singleton, khởi tạo khi `getPrisma()` được gọi; cache bằng `globalThis` ở dev). Thiếu `DATABASE_URL` chỉ phát sinh lỗi tại lần gọi getter, để `/api/health` có thể trả `503`. `prisma/seed.ts` tạo client riêng vì file kia có `server-only` và chỉ cho phép database local trong allowlist.
- Nhãn vai trò và trạng thái đọc từ `src/constants/roles.ts` và `src/constants/statuses.ts`; không hard-code chuỗi tiếng Việt trong component. Giá trị lạ rơi về `UNKNOWN_STATUS_CONFIG` thay vì `undefined`.
- `/api/health` là Route Handler duy nhất có mặt ở giai đoạn này: gọi `await connection()` để buộc xử lý ở request time (repo bật `cacheComponents`, `export const dynamic` đã bị bỏ), chạy `SELECT 1`, trả `200 { status: 'ok', db: 'up' }` hoặc `503 { status: 'error', db: 'down' }`. Không trả dữ liệu nghiệp vụ; khi lỗi chỉ log tên lỗi, không log chuỗi kết nối.

---

## 5. Bản đồ module

```text
src/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (student)/
│   │   ├── exams/page.tsx
│   │   └── attempts/[attemptId]/
│   │       ├── page.tsx
│   │       └── result/page.tsx
│   ├── (teacher)/teacher/
│   │   ├── questions/page.tsx
│   │   ├── questions/[questionId]/page.tsx
│   │   ├── exams/page.tsx
│   │   ├── exams/[examId]/page.tsx
│   │   └── exams/[examId]/results/page.tsx
│   ├── (admin)/admin/users/page.tsx
│   └── api/health/route.ts
├── features/
│   ├── auth/          session, login, logout, rate limit
│   ├── users/         admin tạo/khóa/đổi vai trò/đặt lại mật khẩu
│   ├── questions/     ngân hàng câu hỏi, tag, lưu trữ
│   ├── exams/         tạo/sửa đề, danh sách đề cho học viên
│   ├── attempts/      bắt đầu, làm tiếp, lưu, nộp, hết hạn
│   ├── scoring/       hàm chấm thuần, thống kê
│   └── shared/        db, domain types, validation, format ngày/giờ, permission helpers
└── constants/         role, trạng thái, nhãn tiếng Việt
```

Mỗi feature tự chứa `components/`, `actions/` (hoặc `actions.ts`), `queries/`, `lib/`, `mocks/` nếu cần; test đặt cạnh code.

---

## 6. Luồng request

### 6.1. Đăng nhập

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as Login page
    participant A as loginAction
    participant DB as PostgreSQL
    B->>P: POST form
    P->>A: username, password
    A->>A: Zod validate
    A->>DB: đọc User theo username
    A->>A: kiểm tra locked, bcrypt.compare
    A->>DB: ghi LoginAttempt
    alt hợp lệ
        A->>A: ký JWT (sub, sv)
        A-->>B: Set-Cookie exam_session + redirect
    else sai hoặc bị khóa
        A-->>B: lỗi chung "Thông tin đăng nhập không đúng"
    end
```

Rate limit: 5 lần sai / tên đăng nhập / 15 phút và 20 lần sai / IP / 15 phút. Đếm bằng bảng `LoginAttempt`, không dùng bộ nhớ vì Vercel chạy nhiều instance.

### 6.2. Bắt đầu lượt làm

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as startAttempt
    participant DB as PostgreSQL
    B->>A: examId
    A->>A: requireRole("STUDENT") + đọc đề
    A->>DB: BEGIN Serializable
    A->>DB: sweep lượt quá hạn của (exam, student)
    A->>DB: tìm lượt IN_PROGRESS
    alt có lượt dở
        DB-->>A: lượt cũ
    else chưa có
        A->>A: kiểm tra khung giờ + số lượt
        A->>A: sinh seed, tính expiresAt, maxScore
        A->>DB: tạo Attempt + snapshot câu/đáp án
    end
    A->>DB: COMMIT
    A-->>B: redirect tới /attempts/[id]
```

Chốt chặn race: unique `(examId, studentId, attemptNumber)`. Nếu hai transaction cùng tính `attemptNumber`, một bên nhận lỗi unique; action đọc lại lượt đã thắng và trả về lượt đó.

### 6.3. Lưu đáp án

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as saveAnswer
    participant DB as PostgreSQL
    B->>A: attemptId, questionId, optionIds[], clientSeq, clientId
    A->>A: requireRole("STUDENT") + Zod
    A->>DB: BEGIN (Serializable)
    A->>DB: đọc Attempt + AttemptQuestion (kèm quyền sở hữu)
    alt serverNow >= expiresAt
        A->>DB: chuyển EXPIRED + chấm điểm
        A-->>B: { status: "terminal" }
    else còn hạn
        A->>A: kiểm tra optionIds thuộc câu
        A->>DB: upsert AttemptAnswer (attemptId, attemptQuestionId, clientSeq, clientId)
        A-->>B: { status: "accepted" } hoặc { status: "stale", currentOptionIds }
    end
    A->>DB: COMMIT
```

`saveAnswer` **không** trả đáp án đúng, không trả điểm. Kết quả là một trong `{ status: saved }`, `{ status: stale, currentOptionIds }`, `{ status: terminal }`, `{ status: invalid }`, `{ status: not-found }`; `currentOptionIds` chỉ là lựa chọn của chính học viên đang thắng trên máy chủ. Browser nhận `accepted | stale | terminal | invalid`; `stale` kèm `currentOptionIds`; `not-found` trả 404 giống mọi trường hợp không có quyền. Server coi bản ghi là `stale` khi `clientSeq` gửi lên nhỏ hơn `clientSeq` đã lưu trên server cho cùng câu (so sánh toàn cục theo lượt, không phân biệt `clientId`); bản ghi có `clientSeq` lớn hơn sẽ được ghi nhận. Quy tắc này khớp SPEC D-21 và code hiện tại.

Hàng đợi offline (D-21):

- `AttemptView` ghi mỗi lựa chọn vào IndexedDB (`answers`) kèm `clientSeq` tăng dần, `clientId` và `currentQuestionIndex`, rồi mới gọi Server Action.
- `clientId` là id ngẫu nhiên của hồ sơ trình duyệt, lưu trong object store `client-profile` và giữ nguyên khi tải lại trang hoặc mở tab thứ hai. Nếu IndexedDB không mở được, `getOrCreateClientId` trả id dự phòng trong bộ nhớ để việc lưu qua server không bị chặn.
- Khi mất mạng, UI hiện cảnh báo và giữ hàng đợi. Khi có mạng lại hoặc tải lại trang, `AttemptView` đẩy hàng đợi qua `POST /api/attempts/[attemptId]/answers` theo thứ tự `clientSeq`, chỉ một lần đẩy chạy tại một thời điểm; một bản ghi chỉ bị xóa khỏi hàng đợi khi đúng `clientSeq` của nó được xác nhận (`removeQueuedAnswerIfSeq`), nên xác nhận bản cũ không xóa lựa chọn mới hơn.
- `clientSeq` là bộ đếm logic, không phải mili giây; `reserveClientSeq(attemptId, floor)` cấp số trong một transaction đọc-ghi trên object store `attempt-state` và lấy `max(floor, số đã lưu) + 1`. Hai tab cùng origin dùng chung IndexedDB nên dùng chung một dãy số; tải lại trang không lùi số. `floor` là `Attempt.lastClientSeq`, mốc lớn nhất server đã nhận. Nếu IndexedDB không mở được, bộ đếm dự phòng trong bộ nhớ vẫn cấp số và việc lưu qua server không bị chặn.
- Khi server trả `stale`, `AttemptView` chỉ áp `currentOptionIds` khi lựa chọn đang hiển thị vẫn đúng lựa chọn đã gửi kèm `clientSeq` đó (so sánh theo tập mã đáp án) và sau khi xóa bản ghi theo `clientSeq` không còn bản ghi mới hơn cho cùng câu trong hàng đợi; ngoài hai điều kiện đó, giao diện giữ lựa chọn mới của máy này và hiện "Chưa lưu". Phản hồi `accepted` cũng chỉ báo "Đã lưu" khi lựa chọn đang hiển thị vẫn khớp lựa chọn đã gửi, nên phản hồi đến muộn của lần chọn cũ không ghi đè lần chọn mới.
- Trang offline tĩnh `public/offline-attempt.html` + `offline-attempt.js` được service worker phục vụ khi điều hướng `/attempts/[id]` thất bại; trang này đọc snapshot trong IndexedDB và tự nạp lại khi có sự kiện `online`. Trang tĩnh không gửi `clientId` (payload chỉ có `questionId`, `optionIds`, `clientSeq`, `savedAt`), nên khi hàng đợi được đẩy lên server bản ghi có thể mang `clientId` rỗng; server vẫn quyết định theo `clientSeq` toàn cục theo lượt (D-21), không theo "lượt đến sau thắng" theo `clientId`.
- Hàng đợi bị xóa khi lượt `SUBMITTED`/`EXPIRED`. Khi người dùng chủ động đăng xuất trên cùng thiết bị, client cố flush hàng đợi trước rồi chỉ xóa sau logout thành công; nếu còn câu chưa gửi thì hỏi xác nhận trước khi bỏ. Nếu phiên bị kết thúc từ thiết bị khác, giữ hàng đợi để đăng nhập lại rồi flush; server vẫn từ chối đáp án sau `expiresAt`.

### 6.4. Nộp bài

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as submitAttempt
    participant DB as PostgreSQL
    B->>A: attemptId
    A->>A: requireRole("STUDENT")
    A->>DB: BEGIN (Serializable), expireDueAttemptsForStudent() khóa lượt quá hạn trước
    A->>DB: đọc Attempt + snapshot, chỉ lấy answers có savedAt < expiresAt
    alt status != IN_PROGRESS
        A-->>B: trả điểm đã có (idempotent)
    else còn hạn
        A->>A: scoreAttempt(snapshot, answersLoc)
        A->>DB: updateMany WHERE id AND status=IN_PROGRESS
        A->>DB: ghi awardedPoints/isCorrect cho từng câu, submittedAt = now
        A-->>B: score, SUBMITTED
    else quá hạn
        A->>A: scoreAttempt(snapshot, answersLoc)
        A->>DB: updateMany WHERE id AND status=IN_PROGRESS → EXPIRED
        A->>DB: ghi awardedPoints/isCorrect, submittedAt = expiresAt
        A-->>B: score, EXPIRED
    end
    A->>DB: COMMIT
```

`updateMany` có điều kiện trạng thái là trọng tài: chỉ một request thắng. Request thua đọc lại kết quả, không ghi điểm lần hai. `finalizeAttempt` là hàm dùng chung cho nộp, hết hạn và quét hết hạn, nên chỉ có một đoạn code quyết định `SUBMITTED`/`EXPIRED` và `submittedAt`.

Thứ tự khóa (D-20): `saveAnswer` từ chối mọi ghi có `now >= expiresAt` trong cùng transaction; `expireDueAttempts` chạy trước khi chấm. Bộ lọc chấm điểm là `savedAt < expiresAt`, kể cả khi transaction lưu commit sau hạn. Bắt buộc có integration test fake timer tại ranh giới `expiresAt`: lưu ngay trước hạn được tính, lưu đúng hoặc sau hạn bị từ chối và không vào điểm.

### 6.5. Xem kết quả theo đề (giáo viên)

1. `requireRole("TEACHER")`.
2. Đọc đề; nếu không sở hữu → 404.
3. Sweep lượt quá hạn của đề trước khi tính.
4. Đọc các lượt, join User, sắp xếp theo thời điểm nộp.
5. Trả DTO: tên học viên, trạng thái, điểm, thời điểm nộp.

---

## 7. Xác thực và phân quyền

### 7.1. Phiên

- Cookie tên `exam_session`, chứa JWT HS256 ký bằng `AUTH_SECRET`.
- Payload đã ký: `sub` (user id), `sv` (sessionVersion), `iat`, `exp`. Không đưa `role` hay dữ liệu hiển thị vào token; `getSession()` đọc lại User để lấy role.
- Thuộc tính cookie: `httpOnly`, `sameSite=lax`, `secure` ở production, `path=/`, thời hạn 12 giờ.
- `getSession()` xác minh chữ ký, sau đó **đọc lại User** và kiểm tra `locked`, `role`, `sessionVersion`. Không tin payload một mình.
- Khóa, đổi vai trò, đặt lại mật khẩu hoặc đăng xuất toàn cục (C3 Option B) → tăng `sessionVersion`; phiên cũ bị từ chối ở request kế tiếp.

### 7.2. Kiểm tra quyền

```ts
// src/features/auth/require-role.ts
export async function requireRole(...roles: Role[]) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!roles.includes(session.role)) notFound();
  return session;
}
```

- Mọi page và Server Action gọi `requireRole` (hoặc `getSession`) ở đầu.
- Bản ghi không thuộc người dùng → `notFound()` (404).
- Repo **không** có `src/proxy.ts` hay `middleware.ts`; mọi chặn quyền nằm trong page/action qua `requireRole`/`getSession`.

### 7.3. Ma trận quyền

Chi tiết ở [`PERMISSIONS.md`](PERMISSIONS.md). Tóm tắt: admin quản lý tài khoản; giáo viên quản lý nội dung của mình; học viên làm bài và xem lượt của mình.

---

## 8. Mô hình thời gian

| Khái niệm | Nơi lưu | Ai đặt |
|---|---|---|
| `Exam.opensAt`, `Exam.closesAt` | PostgreSQL, UTC | Giáo viên nhập giờ địa phương, server đổi sang UTC |
| `Attempt.startedAt` | PostgreSQL, UTC | Server khi bắt đầu |
| `Attempt.durationSeconds`, `windowClosesAt` | PostgreSQL | Server chụp từ đề khi bắt đầu |
| `Attempt.expiresAt` | PostgreSQL, UTC | Server: `LEAST(startedAt + durationSeconds, windowClosesAt)` |
| `serverNow` gửi client | Không lưu | Server mỗi lần render và mỗi lần gọi `/api/attempts/[id]/clock` |
| Đồng hồ hiển thị | Client | Tính từ `expiresAt - serverNow` theo offset, làm tròn lên, tick mỗi giây; cập nhật tại chỗ khi `serverNow` hoặc `expiresAt` đổi |

- Không dùng giờ client để quyết định hạn.
- Khi tab focus lại, `visibilitychange` hoặc mỗi 30 giây: gọi `GET /api/attempts/[id]/clock` để lấy `serverNow` và `expiresAt` mới; request thành công thì dùng ngay giá trị server, request lỗi tạm thời thì giữ ước tính hiện tại.
- `GET /api/attempts/[id]/clock` trả 404 cho lượt không tồn tại/không thuộc người gọi, hoặc lượt `IN_PROGRESS` còn hạn trên đề bị ẩn; lượt `IN_PROGRESS` đã quá hạn trả `status = EXPIRED`, lượt terminal trả trạng thái thật (D-23).
- Khi đồng hồ về 0: gọi `GET /api/attempts/[id]/clock`, flush hàng đợi rồi mới chuyển trang kết quả; UI hiện "Đang chốt bài...", đặt `inert` cho phần nền, tự thử lại mỗi 1 giây và có nút "Thử lại ngay" khi flush còn dở hoặc mất mạng. Nếu `/clock` trả lỗi vĩnh viễn 4xx (trừ 408/425/429), client dừng thử lại, bỏ trạng thái chờ, ẩn nội dung đề, ghi thông báo vào `sessionStorage` và chuyển về `/exams`; `LoginForm` và `ExamsClient` đọc thông báo một lần để hiển thị bằng `role="alert"`. Lỗi 5xx hoặc mất mạng vẫn giữ trạng thái chờ và thử lại. Chỉ bỏ trạng thái chờ khi server xác nhận lượt đã kết thúc; nếu server báo còn giờ thì đồng hồ tiếp tục chạy theo `expiresAt` mới.
- Hết hạn xử lý lazy (D-06). Hàm `expireDueAttemptsForStudent(studentId, now)` chạy trước các thao tác đọc/ghi liên quan; `finalizeAttempt` dùng chung cho nộp và hết hạn.

---

## 9. Bản chụp, xáo trộn, chấm điểm

### 9.1. Snapshot

Khi bắt đầu, trong một transaction:

1. Tạo `Attempt` với `seed`, `expiresAt`, `maxScore`.
2. Với mỗi `ExamQuestion`, tạo `AttemptQuestion` (nội dung, loại, điểm, thứ tự) và `AttemptOption` (nội dung, thứ tự, `isCorrect`, `sourceOptionId`).
3. Không tạo `AttemptAnswer` cho đến khi học viên chọn.

`AttemptQuestion.sourceQuestionId` là FK nullable, `onDelete: SetNull`; `AttemptOption.sourceOptionId` là chuỗi không FK, dùng cho thống kê sau này.

### 9.2. Xáo trộn

- `seed` là chuỗi hex 32 ký tự (128-bit) từ `crypto.randomBytes(16)`.
- Hàm `shuffle<T>(items: T[], seed: string, salt: string): T[]` dùng PRNG có seed (ví dụ mulberry32) + Fisher–Yates.
- Câu: `shuffle(examQuestions, seed, "questions")`.
- Đáp án câu i: `shuffle(options, seed, "options:" + questionId)`.
- Hàm thuần, không đụng DB; unit test kiểm tra cùng input → cùng output, hai seed khác → thứ tự khác, và mọi phần tử còn đủ.

### 9.3. Chấm điểm

```ts
// src/features/scoring/score-attempt.ts
type SnapshotQuestion = {
  id: string;
  type: "SINGLE" | "MULTI";
  points: number;
  correctOptionIds: string[];
};

export function scoreAttempt(
  questions: SnapshotQuestion[],
  answers: Record<string, string[]>,
): { score: number; maxScore: number; perQuestion: Map<string, boolean> }
```

- Hàm thuần, không async, không Prisma.
- So sánh **tập** ID, không so thứ tự.
- `SINGLE`: `selected.length === 1 && selected[0] === correct[0]`.
- `MULTI`: cùng kích thước và mọi phần tử selected nằm trong correct.
- Không trừ điểm.

---

## 10. Giao dịch và đồng thời

| Thao tác | Cơ chế | Lỗi cần xử lý |
|---|---|---|
| Bắt đầu | `$transaction` isolation `Serializable`; `runSerializable` thử lại `P2034` tối đa 5 lần với backoff; unique `(examId, studentId, attemptNumber)` | `P2002` → đọc lại lượt đã thắng |
| Lưu đáp án | `$transaction` Serializable + `runSerializable`; upsert theo `(attemptId, attemptQuestionId)`; kiểm tra hạn trong transaction; bỏ qua `clientSeq` nhỏ hơn | Hết hạn → `terminal`; câu/đáp án sai → `invalid`; tranh chấp kỹ thuật được thử lại thay vì trả lỗi |
| Nộp / hết hạn | `finalizeAttempt` dùng `updateMany` với `status = IN_PROGRESS`; chỉ bên thắng ghi điểm | Bên thua đọc lại điểm, không ghi |
| Khóa tài khoản | `update` + tăng `sessionVersion` | Không có race đáng kể |

`runSerializable` là điểm duy nhất xử lý `P2034`. Nếu PostgreSQL hủy giao dịch vì ghi đồng thời, toàn bộ giao dịch được chạy lại; đây là lý do một lần chọn đáp án không bị mất khi có hai tab hoặc khi hàng đợi offline được đẩy lên cùng lúc.

Không dùng khóa trong bộ nhớ. Mọi thứ dựa trên database để đúng khi Vercel scale nhiều instance.

---

## 11. Xử lý lỗi

| Loại | Cách trả |
|---|---|
| Validate | `{ ok: false, fieldErrors: Record<string, string[]> }`; form hiện lỗi từng trường |
| Nghiệp vụ (hết hạn, hết lượt, đề đóng) | `{ ok: false, code: "EXPIRED" \| "NO_ATTEMPTS" \| "CLOSED" }` + thông báo tiếng Việt |
| Không có quyền | `notFound()` → trang 404 |
| Chưa đăng nhập | `redirect("/login")` |
| Lỗi không mong đợi | `error.tsx` + log server; không trả stack trace |

Không hiển thị chi tiết kỹ thuật cho người dùng. Log server có thể kèm `requestId`, `userId`, `attemptId` nhưng không log mật khẩu, token hay nội dung đáp án đúng.

---

## 12. Quyết định kiến trúc

| ID | Quyết định | Lý do |
|---|---|---|
| ADR-01 | Một Next.js app, không backend riêng | Phạm vi nhỏ; Server Components/Actions đủ; giảm vận hành |
| ADR-02 | PostgreSQL ở mọi môi trường, không SQLite | Test đồng thời và transaction phải giống production |
| ADR-03 | Snapshot câu hỏi vào lượt làm | K5; đề đã thi không bị sửa ngược |
| ADR-04 | Seed xáo trộn ở server | K6; tải lại ổn định, không phụ thuộc client |
| ADR-05 | Chấm all-or-nothing | K7; đơn giản, dễ giải thích, dễ test |
| ADR-06 | Hết hạn lazy, không cron | Giảm hạ tầng; kết quả xác định khi truy cập |
| ADR-07 | Lưu trữ câu hỏi thay vì xóa cứng | Bảo toàn đề cũ và K5 |
| ADR-08 | JWT trong cookie + đọc lại DB mỗi request | Thu hồi phiên tức thì; đơn giản hơn session table |
| ADR-09 | bcryptjs thay vì native argon2 | Chạy được trên Vercel không cần build native |
| ADR-10 | Tailwind + HTML gốc, không thư viện UI | Bundle nhỏ, a11y kiểm soát được, mobile-first |

---

## 12.1 Quy tắc hiển thị đề theo lớp (FR-27, Task 2/3)

- Nguồn quyết định visibility duy nhất nằm ở `src/features/exams/lib/exam-visibility.ts`.
- `studentVisibleExamWhere(studentId)`: chỉ trả đề không bị ẩn; đề không gán lớp thì hiển thị; đề có gán lớp thì chỉ hiển thị khi học viên thuộc ít nhất một lớp được gán.
- `studentListedExamWhere(studentId)`: gồm điều kiện visible, hoặc đề học viên đã có attempt (để giữ lịch sử hoặc tiếp tục sau khi mất quyền lớp).
- `listStudentExams` dùng `studentListedExamWhere` ở query layer.
- `startAttempt` kiểm tra visibility sau nhánh resume lượt `IN_PROGRESS` hiện có: lượt đang làm vẫn tiếp tục được; tạo lượt mới bị chặn khi không còn quyền.

## 12.2 Class service dùng chung cho teacher/admin (FR-27, Task 4/8)

- `src/features/classes/lib/class-service.ts` chứa logic dùng chung cho thao tác lớp (đổi tên, xóa, thêm/xóa thành viên) với `scope { ownerId? }`.
- Teacher actions (`src/features/classes/actions.ts`) và admin actions (`src/features/classes/admin-actions.ts`) gọi service chung; kiểm tra quyền và validation nằm ở action/schema.
- Quy tắc nghiệp vụ giữ nguyên: chỉ thêm user role `STUDENT`, idempotent khi thêm trùng, chặn xóa lớp đang được gán đề (`P2003`).


## 13. Chưa có / chưa làm

- Production đã có URL và workflow deploy (`.github/workflows/deploy.yml`). Lần deploy xanh gần nhất cần đối chiếu [`DEPLOY.md`](DEPLOY.md) mục 10 (run theo SHA merge, không ghi tay).
- K1-K8 có bằng chứng test/E2E và chạy trong CI jobs `test`/`e2e`; nghiệm thu chính thức cần link CI xanh của commit/PR (xem [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md)).
- Should đã có trên `main`: import CSV (FR-24), thống kê từng câu (FR-25), xem lại bài kèm đáp án đúng (FR-26), gán lớp (FR-27). FR-25 còn thiếu nối dữ liệu thật vào giao diện trang kết quả giáo viên (xem HANDOVER/AI_LOG review 2026-12-29).
- Chưa có cron; nếu chủ dự án muốn quét hết hạn nền, thêm Route Handler + Vercel Cron ở phiên bản sau.
- Chưa có `mustChangePassword` bắt buộc đổi mật khẩu lần đầu.

---

## 14. Tham chiếu

- [`SPEC.md`](SPEC.md) — quyết định sản phẩm, luồng, wireframe.
- [`REQUIREMENTS.md`](REQUIREMENTS.md) — FR/NFR.
- [`ERD.md`](ERD.md) — mô hình dữ liệu.
- [`PERMISSIONS.md`](PERMISSIONS.md) — ma trận quyền.
- [`SECURITY.md`](SECURITY.md) — mối đe dọa và kiểm soát.
