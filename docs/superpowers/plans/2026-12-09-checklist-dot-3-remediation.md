# Kế hoạch triển khai: xử lý checklist đợt 3

> **Dành cho agent thi hành:** DÙNG SUB-SKILL BẮT BUỘC: `subagent-driven-development` (khuyến nghị) hoặc `executing-plans` để làm từng task. Theo dõi tiến độ bằng checkbox `- [ ]` trong file này.

**Mục tiêu:** Đưa 7 lỗi đúng/sai (A1–A7), 6 khoảng trống bằng chứng test (B1–B6), 6 điểm bảo mật/cấu hình (C1–C6) và các vấn đề quy trình/tài liệu (D1–D6) của checklist đợt 3 về trạng thái có bằng chứng, mỗi mục một PR nhỏ.

**Kiến trúc:** Sửa tại chỗ theo tầng đã có (query → service → action/route → component). Không thêm tầng mới. Hai migration: `AttemptAnswer.clientId` cho A2 và `Exam.hiddenFromStudents` cho A6. Bộ đếm `clientSeq` chuyển từ biến module sang IndexedDB; mỗi browser profile có một `clientId` ngẫu nhiên. Mọi đường chốt lượt dùng chung `finalizeAttempt` khóa hàng trước khi đọc đáp án.

**Stack:** Next.js 16.4.6 (App Router, Server Actions), Prisma 7.10.1 + PostgreSQL, Vitest 5 (unit/integration), Playwright, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-checklist-dot-3-remediation-design.md`

## Ràng buộc chung

- Không làm trên `main`. Mỗi task: `git fetch origin`, tạo nhánh từ `origin/main`.
- Mỗi PR < 400 dòng thay đổi không tính lockfile; một việc một PR.
- A1–A7 và B1–B4 theo TDD: commit test đỏ riêng trước commit sửa.
- B-series không chỉ cho "có thể xanh ngay". Bắt buộc mutation proof cho test mới: test xanh trước, tạm phá code (ví dụ đổi `<` thành `<=`, hoặc bỏ một guard), test phải đỏ, revert mutation, test xanh lại; lưu output `EXIT=1` và `EXIT=0`. Test chứng minh claim mới tính.
- Trước mỗi PR chạy đủ: `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run build`, `npm run check:language`; thêm `npm run test:e2e` khi hành vi đổi. Ghi output đầy đủ kèm `EXIT=` bằng Node `spawnSync` UTF-8 (`NO_COLOR=1`), không dùng chuyển hướng của PowerShell.
- K1: không đưa `isCorrect`/đáp án đúng vào DTO, RSC payload, action response. Không thêm endpoint "kiểm tra đáp án".
- K2: không dùng đồng hồ client để quyết định; `expiresAt` chỉ do server đặt.
- K3: chỉ `IN_PROGRESS → SUBMITTED | EXPIRED`; `updateMany` có guard trạng thái; giữ unique `(examId, studentId, attemptNumber)` và partial unique `attempt_one_active`.
- K4: lưu mỗi lần chọn; upsert theo `(attemptId, attemptQuestionId)`; không xóa hàng đợi khi chưa xác nhận đúng `clientSeq`.
- K8: mọi page/action gọi `requireRole`/`assertOwn*`; 404 giống nhau cho mọi trường hợp không có quyền.
- Không log mật khẩu, token, `AUTH_SECRET`, đáp án đúng.
- Không `prisma migrate reset` / `--force-reset`; chỉ `exam_test`/`exam_e2e`.
- Chỉ chữ cái Việt/Anh trong file, commit message, PR body. Chạy `npm run check:language`.
- Sau mỗi PR: prepend entry `AI_LOG.md` (prompt nguyên văn, tự kiểm chứng, "AI sai ở đâu", limitations) và lưu review vào `docs/reviews/2026-12-09-requesting-code-review-<mã>.md` theo `docs/reviews/TEMPLATE.md`.
- Không sửa/xóa nội dung lịch sử đã merge; sửa trạng thái thì sửa cho đúng hiện tại kèm ngày.

## Review Focus

Năm lớp đầu vào mà spec không nói hết nhưng dễ làm sai người dùng, mỗi dòng đã có test ở task tương ứng:

1. Lưu đáp án đúng tại ranh giới `now == expiresAt` và `expiresAt - 1 ms` — phải từ chối và không chấm câu lưu sau hạn (Task 8).
2. Hai tab/thiết bị cùng chọn một câu, cùng nộp, hoặc nộp đồng thời với chốt hạn — chỉ một điểm, không mất lựa chọn mới (Task 2, 3, 9).
3. Giáo viên sửa khung giờ/thời lượng/`allowReview` khi có lượt đang làm — đáp án không được mở sớm, `expiresAt` của lượt đang làm không đổi (Task 1, 10).
4. IndexedDB không mở được hoặc ghi lỗi (chế độ riêng tư, hết quota) — vẫn lưu được qua server, không kẹt `clientSeq` (Task 2).
5. `prisma migrate status` trả output lạ (lỗi kết nối, migration failed, chuỗi rỗng) — deploy phải dừng, không được coi là "không pending" (Task 7).

---

### Task 0: Baseline và nhánh làm việc

**Files:** không sửa file.

**Interfaces:**
- Consumes: `main` tại `e148058`.
- Produces: log baseline dùng để so sánh ở các PR sau.

- [ ] **Bước 1: Đồng bộ và tạo nhánh cho task đầu tiên**

```bash
git fetch origin
git switch -c fix/a1-reveal-gating origin/main
```

- [ ] **Bước 2: Chạy bộ kiểm tra trên trạng thái sạch**

```bash
rm -rf .next
npm ci
```
- [ ] Chuẩn bị `.env` local không commit: nếu `scripts/setup-env.mjs` đã có (Task 14 hoặc clone sau merge),
  chạy `node scripts/setup-env.mjs`; ở baseline `e148058` chưa có script, copy `.env.example`
  sang `.env` **nếu `.env` chưa tồn tại** rồi set `AUTH_SECRET` random >=32 byte. Hoặc chỉ chạy
  baseline với `.env` local đã hợp lệ; không in secret. Không bắt buộc `cp` overwrite `.env` hiện có.
```bash
npm run db:create
npm run db:migrate:deploy
npm run db:seed
```

Kỳ vọng: mỗi lệnh `EXIT=0`. Lưu output vào `C:\Users\Hello\AppData\Local\Temp\opencode\verify-2026-12-09\baseline.log`.

- [ ] **Bước 3: Ghi lại số test hiện tại**

Chạy `npm test` và ghi lại số file/test pass (baseline). Không cần PR cho task này.

---

### Task 1: A1 — Đáp án chỉ mở khi không còn lượt nào ghi được

**Files:**
- Modify: `src/features/attempts/queries.ts:135-202`
- Modify: `src/features/attempts/lib/attempt-time.ts:28`
- Modify: `src/features/exams/actions.ts:58-72`
- Test: `src/features/attempts/queries.integration.test.ts` (tạo mới)
- Test: `src/features/exams/actions.integration.test.ts` (tạo mới hoặc dùng lại ở Task 10)

**Interfaces:**
- Consumes: `saveExamAction(_previousState, formData)` từ `@/features/exams/actions`; session fixture `@/test/session-fixture`.
- Produces: `canReviewAttempt(allowReviewAtStart: boolean, revealAt: Date, now: Date): boolean` (đổi tên tham số, logic không đổi). `Result.revealAt: string` là mốc tính theo D-03-01.

- [ ] **Bước 1: Viết test đỏ**

```ts
// @vitest-environment node
// mock 'server-only', 'next/navigation', 'next/cache', 'next/headers' theo mẫu
// src/features/shared/action-authorization.integration.test.ts:1-30
it('giữ đáp án khóa khi còn lượt khác làm được dù closesAt bị rút ngắn', async () => {
  // exam: opensAt 16:00Z hôm trước, closesAt 10:00Z, allowReview true, 1 câu 5 điểm
  // attempt A: SUBMITTED, expiresAt 08:20Z, windowClosesAt 10:00Z, điểm 5
  // attempt B: IN_PROGRESS, expiresAt 08:55Z, windowClosesAt 10:00Z
  // gọi saveExamAction với closesAt = '2026-12-10T08:30:00.000Z' (rút ngắn)
  const result = await getStudentResult(attemptA);
  expect(result.canReviewAnswers).toBe(false);
  expect(result.breakdown).toEqual([]);
  expect(result.revealAt).toBe('2026-12-10T08:55:00.000Z');
});

it('mở đáp án khi mọi lượt đã kết thúc và closesAt đã qua', async () => {
  // cùng dữ liệu nhưng attempt B đã SUBMITTED và now > 10:00Z
  expect(result.canReviewAnswers).toBe(true);
  expect(result.breakdown).toHaveLength(1);
});

it('chặn gia hạn closesAt sau khi đáp án đã mở', async () => {
  // exam closesAt đã qua; revealAt hiện tại <= now; attempt đã kết thúc; allowReview true
  // gọi saveExamAction với closesAt muộn hơn closesAt cũ
  expect(result.ok).toBe(false);
  // closesAt trong DB không đổi; không có lượt mới trước hạn mở rộng
  // và không tạo thêm khả năng chia sẻ đáp án đã lộ.
});
```

- [ ] **Bước 2: Chạy test, xác nhận đỏ**

Run: `npx vitest run --project integration src/features/attempts/queries.integration.test.ts`
Expected: FAIL ở test đầu (`canReviewAnswers` là `true`).

- [ ] **Bước 3: Commit test đỏ**

```bash
git add src/features/attempts/queries.integration.test.ts
git commit -m "test(attempts): prove K1 reveal must wait for live attempts"
```

- [ ] **Bước 4: Sửa `getStudentResult`**

Thay `attempt.exam.closesAt` bằng mốc tính theo D-03-01:

```ts
const now = new Date();
const live = await getPrisma().attempt.aggregate({
  where: { examId: attempt.examId, status: 'IN_PROGRESS', expiresAt: { gt: now } },
  _max: { expiresAt: true },
});
const revealAt = new Date(
  Math.max(attempt.exam.closesAt.getTime(), live._max.expiresAt?.getTime() ?? 0),
);
```

Dùng `revealAt` cho `canReviewAttempt`, cho `Result.revealAt` và cho `breakdown`/`correctCount`.
Đổi tên tham số thứ hai của `canReviewAttempt` thành `revealAt`.

**A1 khi gia hạn:** Trong `saveExamAction`, khi `input.examId`, trong cùng transaction đọc `exam.opensAt`,
`exam.closesAt`, `exam.allowReview`, `exam.attempts`... hoặc query `revealAt` hiện tại trước khi `update`.
Nếu `input.closesAt > exam.closesAt` và `revealAtTruocKhiSua <= new Date()`, trả `{ ok: false, message: ... }`
không update. `revealAtTruocKhiSua = max(exam.closesAt, max(expiresAt của attempts IN_PROGRESS expiresAt > now))`.
Không chỉ kiểm tra `closesAt` sau update. Nếu người chủ dự án chọn mitigation khác của A1, thay bằng
field `answersRevealedAt` + migration và test tương ứng; không bỏ test.

- [ ] **Bước 5: Chạy test, xác nhận xanh**

Run: `npx vitest run --project integration src/features/attempts/queries.integration.test.ts`
Expected: PASS cả hai test.

- [ ] **Bước 6: Chạy bộ kiểm tra đầy đủ, commit, mở PR**

```bash
git add src/features/attempts/queries.ts src/features/attempts/lib/attempt-time.ts
git commit -m "fix(attempts): gate answer reveal on attempts that can still write"
```

PR title: `fix(attempts): keep answers locked while another attempt can still be saved`.
Body: mô tả A1, tái hiện, test mới, output đầy đủ kèm `EXIT=`.

---

### Task 2: A2 — `clientSeq` không lùi; `stale` không còn là "Đã lưu"

**Files:**
- Modify: `src/features/attempts/lib/offline-answers.ts:27-37,186-193`
- Modify: `src/features/attempts/lib/attempt-service.ts:214-284`
- Modify: `src/features/attempts/actions.ts:71-100`
- Modify: `src/features/shared/action-state.ts`
- Modify: `src/app/api/attempts/[attemptId]/answers/route.ts`
- Modify: `src/features/shared/validation.ts` (schema answer thêm `clientId`)
- Modify: `src/features/attempts/components/AttemptView.tsx:105-162,328-374`
- Modify: `src/features/attempts/components/AttemptView.test.tsx:21-33`
- Modify: `prisma/schema.prisma` (`AttemptAnswer.clientId`)
- Create: `prisma/migrations/20261209110000_attempt_answer_client_id/migration.sql`
- Modify: `docs/ERD.md` (cột `AttemptAnswer.clientId`)
- Test: `src/features/attempts/lib/offline-answers.test.ts` (tạo mới), `src/features/attempts/components/AttemptView.test.tsx`, `src/app/api/attempts/[attemptId]/answers/route.test.ts`, `src/features/attempts/lib/attempt-service.integration.test.ts`
- Modify: `package.json` (devDependency `fake-indexeddb`)

**Interfaces:**
- Produces: `reserveClientSeq(attemptId: string, floor: number): Promise<number>`; bỏ `nextClientSeq`.
- Produces: `getOrCreateClientId(): Promise<string>`; `clientId` random per browser profile, chia sẻ qua IndexedDB giữa hai tab cùng origin, có fallback ngẫu nhiên trong memory khi IndexedDB lỗi. Không dùng `clientId` từ client khác cho stale check ngoài trường hợp nó tự gửi `clientId` ngẫu nhiên của nó; server chỉ so sánh, không tin là user id.
- Produces: `SaveAnswerResult = { status: 'saved' } | { status: 'stale'; currentOptionIds: string[] } | { status: 'terminal' } | { status: 'invalid' } | { status: 'not-found' }`.
- Produces: incoming `clientId: string` + `clientSeq: number`; server `saveAnswer` nhận `clientId`.
- Stale iff `existing.clientId === incoming.clientId && existing.clientSeq > incoming.clientSeq`. Khi `clientId` khác, **latest arrival wins**; không trả `stale`. Không so `savedAt` cho stale; không so `clientSeq` giữa hai browser.
- Produces: `ActionState` thêm `stale?: boolean; currentOptionIds?: string[]`.
- Consumes: bản ghi `attempt-state` có dạng `{ attemptId, currentQuestionIndex, lastClientSeq }`.
- Prisma `AttemptAnswer.clientId String @default("")`; migration `ALTER TABLE "AttemptAnswer" ADD COLUMN "clientId" TEXT NOT NULL DEFAULT '';`; create/update đều ghi `clientId`. Hàng cũ `clientId=''` không chặn `clientId` ngẫu nhiên mới vì check không match.

- [ ] **Bước 1: Cài `fake-indexeddb` và viết test đỏ cho bộ đếm**

```bash
npm i -D fake-indexeddb@^6
```

```ts
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { cacheAttempt, getOrCreateClientId, reserveClientSeq, saveCurrentQuestionIndex } from './offline-answers';

it('không lùi số sau khi tải lại trang', async () => {
  // cacheAttempt(attempt, title, questions) cho attemptId 'a1'
  const first = await reserveClientSeq('a1', 10); // 11
  vi.resetModules();
  const reloaded = await import('./offline-answers');
  const second = await reloaded.reserveClientSeq('a1', 10);
  expect(first).toBe(11);
  expect(second).toBe(12);
});

it('hai lời gọi song song nhận hai số khác nhau', async () => {
  const [a, b] = await Promise.all([reserveClientSeq('a2', 0), reserveClientSeq('a2', 0)]);
  expect(new Set([a, b]).size).toBe(2);
});

it('đổi câu hiện tại không xóa bộ đếm', async () => {
  const before = await reserveClientSeq('a3', 0);
  await saveCurrentQuestionIndex('a3', 2);
  expect(await reserveClientSeq('a3', 0)).toBe(before + 1);
});

it('vẫn cấp số khi IndexedDB không mở được', async () => {
  const open = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(await reserveClientSeq('a5', 5)).toBe(6);
  open.mockRestore();
});

it('giữ cùng clientId sau reload và chia sẻ cho hai tab cùng origin', async () => {
  const first = await getOrCreateClientId();
  const reloaded = await import('./offline-answers');
  expect(await reloaded.getOrCreateClientId()).toBe(first);
  // Hai instance module không được tạo hai clientId khi cùng đọc một profile IndexedDB.
});
```

- [ ] **Bước 2: Chạy test, xác nhận đỏ**

Run: `npx vitest run --project unit src/features/attempts/lib/offline-answers.test.ts`
Expected: FAIL, `reserveClientSeq is not a function`.

- [ ] **Bước 3: Commit test đỏ**

```bash
git add package.json package-lock.json src/features/attempts/lib/offline-answers.test.ts
git commit -m "test(attempts): prove clientSeq must survive reload and two tabs"
```

- [ ] **Bước 4: Cài `reserveClientSeq` và đọc-ghi state**

Trong `offline-answers.ts`: thêm `reserveClientSeq` chạy một transaction `readwrite` trên
`stateStoreName`: đọc bản ghi, `next = Math.max(floor, record?.lastClientSeq ?? 0, fallback) + 1`,
ghi `{ ...record, attemptId, lastClientSeq: next }`, resolve `next` ở `transaction.oncomplete`.
Giữ biến module `fallbackSeq` chỉ làm dự phòng khi IndexedDB lỗi (bọc `try/catch`, trả
`Math.max(floor, fallbackSeq) + 1`). `saveCurrentQuestionIndex` phải đọc bản ghi rồi merge, không
`put` đè. Xóa `nextClientSeq`.

- [ ] **Bước 5: Chạy test bộ đếm, xác nhận xanh**

Run: `npx vitest run --project unit src/features/attempts/lib/offline-answers.test.ts`
Expected: PASS 3 test.

- [ ] **Bước 6: Viết test đỏ cho `stale` ở server và component**

`answers/route.test.ts`:

```ts
it('trả currentOptionIds khi server đã có bản mới hơn trong cùng client', async () => {
  getSession.mockResolvedValue({ id: 's1', role: 'STUDENT' });
  saveAnswer.mockResolvedValue({ status: 'stale', currentOptionIds: ['o2'] });
  const response = await POST(request(validBody), ctx);
  expect(await response.json()).toEqual({ status: 'stale', currentOptionIds: ['o2'] });
});
```

`AttemptView.test.tsx`:

```ts
it('hiện Chưa lưu và áp dụng đáp án server khi stale', async () => {
  saveAnswerAction.mockResolvedValue({
    ok: false,
    stale: true,
    currentOptionIds: ['o2'],
    message: 'Đáp án trên máy chủ đã mới hơn.',
    fieldErrors: {},
  });
  // chọn o1, chờ
  expect(await screen.findByText('Chưa lưu')).toBeInTheDocument();
  expect(screen.queryByText('Đã lưu')).not.toBeInTheDocument();
});
```

- [ ] **Bước 7: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit src/app/api/attempts/[attemptId]/answers/route.test.ts src/features/attempts/components/AttemptView.test.tsx`
Expected: FAIL ở hai test mới.

```bash
git add src/app/api/attempts/[attemptId]/answers/route.test.ts src/features/attempts/components/AttemptView.test.tsx
git commit -m "test(attempts): prove stale save must not report success"
```

**A2 hai thiết bị (Review Focus #2):** integration test trên PostgreSQL thật cho cùng `attemptId`,
cùng `questionId`, hai `clientId` khác nhau (`laptop`, `phone`):
```
laptop clientSeq=7 ghi o1 -> accepted
phone  clientSeq=1 ghi o2 sau đó -> accepted   // không stale vì clientId khác; latest arrival wins
```
Phiên bản lỗi `existing.clientSeq > incoming.clientSeq` sẽ trả `stale`; test phải đỏ. Test thứ hai:
```
laptop clientSeq=8 ghi o3 sau đó -> accepted
laptop clientSeq=7 đến muộn -> stale currentOptionIds=o3
```
chỉ retry/đến muộn trong cùng `clientId` mới bị `stale`. Khi `stale`, response trả bản server đang
thắng; client không được ghi đè bản mới hơn cục bộ nếu một thao tác cùng client seq lớn hơn đã phát sinh;
nếu không có thao tác mới hơn, áp `currentOptionIds`. (A3 kiểm hàng đợi không bị xóa nhầm.)

- [ ] **Bước 8: Đổi hợp đồng `saveAnswer` và các nơi gọi**

`saveAnswer` trả object theo interface ở trên; chỉ khi
`existing.clientId === incoming.clientId && existing.clientSeq > incoming.clientSeq` trả
`{ status: 'stale', currentOptionIds: existing.selectedOptionIds }` (select thêm `selectedOptionIds`).
Khi `existing.clientId !== incoming.clientId`, không so `clientSeq`; incoming write thành write mới
nhất theo thời điểm server nhận, `latest arrival wins`, luôn `upsert` và không trả `stale`. Field DB
là `AttemptAnswer.clientId`, không nhầm với `User.id`. `route.ts` map sang body; `saveAnswerAction`
trả `{ ok: false, stale: true, currentOptionIds, message: 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.', fieldErrors: {} }`.
`AttemptView`: `toggleOption` lấy `clientId = await getOrCreateClientId()`, gọi
`reserveClientSeq(attempt.id, attempt.lastClientSeq)` rồi `persist(question.id, next, seq, clientId)`;
nhánh `stale` (flush và persist) áp `currentOptionIds` vào `answers`, đặt `savedByQuestion[questionId] = true`,
xóa hàng đợi qua `removeQueuedAnswerIfSeq` (Task 3 kiểm tra seq; không xóa seq mới hơn), hiện `state.message`.
A3 khi `stale` chỉ xóa hàng đợi khi không có `clientSeq` cục bộ lớn hơn bản đã gửi.

- [ ] **Bước 9: Chạy toàn bộ test liên quan, commit, mở PR**

Run: `npx vitest run --project unit src/features/attempts src/app/api/attempts`
Expected: PASS.

```bash
git commit -am "fix(attempts): persist client sequence and treat stale as resync"
```

PR title: `fix(attempts): stop losing newer answers across reload, tabs and stale saves`.
Body phải nêu rõ K4 và mô tả hai tab.

---

### Task 3: A3 — Xóa hàng đợi chỉ khi `clientSeq` khớp

**Files:**
- Modify: `src/features/attempts/lib/offline-answers.ts:182-184`
- Modify: `src/features/attempts/components/AttemptView.tsx:132,355`
- Test: `src/features/attempts/lib/offline-answers.test.ts`

**Interfaces:**
- Produces: `removeQueuedAnswerIfSeq(attemptId: string, questionId: string, clientSeq: number): Promise<boolean>`; xóa `removeQueuedAnswer`.

- [ ] **Bước 1: Viết test đỏ**

```ts
it('không xóa lựa chọn mới hơn khi xác nhận một seq cũ', async () => {
  await savePendingAnswer({ attemptId: 'a4', questionId: 'q1', optionIds: ['A'], clientSeq: 8, savedAt: iso }, 0);
  await savePendingAnswer({ attemptId: 'a4', questionId: 'q1', optionIds: ['B'], clientSeq: 9, savedAt: iso }, 0);
  expect(await removeQueuedAnswerIfSeq('a4', 'q1', 8)).toBe(false);
  expect(await getQueuedAnswers('a4')).toHaveLength(1);
  expect((await getQueuedAnswers('a4'))[0]?.optionIds).toEqual(['B']);
  expect(await removeQueuedAnswerIfSeq('a4', 'q1', 9)).toBe(true);
  expect(await getQueuedAnswers('a4')).toHaveLength(0);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit src/features/attempts/lib/offline-answers.test.ts`
Expected: FAIL, `removeQueuedAnswerIfSeq is not a function`.

```bash
git commit -am "test(attempts): prove queue delete must check clientSeq"
```

- [ ] **Bước 3: Cài `removeQueuedAnswerIfSeq`**

Một transaction `readwrite` trên `storeName`: `get([attemptId, questionId])`; nếu
`entry?.clientSeq === clientSeq` thì `delete` và resolve `true`, ngược lại resolve `false`.
Bọc trong `openDatabase`/`close` giống `clearAttemptQueue`. Thay hai chỗ gọi trong `AttemptView`
bằng `removeQueuedAnswerIfSeq(attempt.id, questionId, seq)`.

- [ ] **Bước 4: Chạy test và bộ kiểm tra, commit, mở PR**

Run: `npx vitest run --project unit src/features/attempts/lib/offline-answers.test.ts src/features/attempts/components/AttemptView.test.tsx`
Expected: PASS.

PR title: `fix(attempts): delete queued answers only when their sequence is confirmed`.

---

### Task 4: A4 — Lấy thời gian bên trong transaction

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts:89-98,187-229,231-283`
- Modify: `src/features/attempts/actions.ts:41,82-89`
- Modify: `src/app/api/attempts/[attemptId]/answers/route.ts:34-41`
- Modify: `src/features/attempts/queries.ts:17,61,93-99,147-153`
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`

**Interfaces:**
- Produces: `type Clock = () => Date`; `startAttempt({ examId, studentId, clock?: Clock })`, `saveAnswer({ ..., clock?: Clock })`, `expireDueAttemptsForStudent(studentId: string, clock?: Clock)`, `expireDueAttemptsForExam(examId: string, clock?: Clock)`.
- Consumes: caller không truyền `now`; caller không dùng client clock. `now` chỉ do server `clock`.
- Compatibility: Task 4 đi trước Task 5; test có `clientId` nếu Task 2 đã merge, không làm giảm test A2.

- [ ] **Bước 1: Viết test đỏ cho retry**

```ts
it('retry sau xung đột Serializable phải tính lại thời gian', async () => {
  // attempt expiresAt = 10:15:30Z; clock trả 10:15:29.999Z lần đầu, 10:15:31Z từ lần hai
  let calls = 0;
  const clock = () =>
    new Date(calls++ === 0 ? '2026-12-03T10:15:29.999Z' : '2026-12-03T10:15:31.000Z');

  // transaction giữ khóa hàng Attempt, cố tình commit sau khi saveAnswer đã đọc hàng
  const holder = getPrisma().$transaction(async (tx) => {
    await tx.attempt.updateMany({ where: { id: attemptId }, data: { updatedAt: new Date() } });
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
  const pending = saveAnswer({ ..., clock }); // đọc hàng, rồi UPDATE sẽ xung đột 40001
  await holder;
  const result = await pending;

  expect(calls).toBeGreaterThanOrEqual(2);
  expect(result.status).toBe('terminal'); // lần retry thấy now > expiresAt
  expect(await getPrisma().attemptAnswer.count({ where: { attemptId } })).toBe(0);
});
```

Cơ chế: transaction giữ khóa commit trong lúc `saveAnswer` đã `SELECT` xong; `UPDATE` của
`saveAnswer` vì thế nhận `40001` và `runSerializable` chạy lại toàn bộ callback. Nếu thời gian
được lấy ngoài callback (code cũ), lần chạy lại vẫn dùng `10:15:29.999Z` và test đỏ ở
`result.status`.

**Baseline check:** `saveAnswer` hiện đã `updateMany` khóa hàng `Attempt` và `updatedAt` trước khi
đọc `AttemptQuestion` (`attempt-service.ts:244-248` baseline `e148058`); điểm cần sửa là `now`,
không phải giả sử `saveAnswer` không ghi attempt row.

**Fallback nếu không tạo được contention 40001:** test không phải "maybe red". Mock transaction
để `$transaction` ném lỗi retryable `P2034`/`originalCode='40001'`/`kind='TransactionWriteConflict'`
đúng một lần trên attempt đầu, sau đó chạy callback lại; assert `clock` được gọi ít nhất hai lần và
hai lần thấy `clock()` khác nhau. Không kiểm `calls` trên test không thể tạo `40001`.

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t "retry"`
Expected: FAIL.

```bash
git commit -am "test(attempts): prove save uses the time of the winning transaction"
```

- [ ] **Bước 3: Thay tham số `now: Date` bằng `clock`**

Trong mỗi hàm, bỏ `now` khỏi tham số, thêm `clock = () => new Date()`, và đặt
`const now = clock();` ở **dòng đầu callback** của `$transaction` (không đặt ngoài `runSerializable`).
`expireDueAttempts`: dùng `clock()` cho truy vấn chọn lượt quá hạn và cho `finalizeAttempt`.
Cập nhật `queries.ts` gọi `expireDueAttemptsForStudent(session.id)`; giữ `const now = new Date()`
chỉ để hiển thị. Cập nhật 4 chỗ test đang truyền `now:` thành `clock: () => new Date(...)` và
`src/app/api/attempts/[attemptId]/answers/route.test.ts:79` từ `now: expect.any(Date)` thành
`clock: expect.any(Function)`.

- [ ] **Bước 4: Chạy test và bộ kiểm tra, commit, mở PR**

Run: `npm run test:integration`
Expected: PASS.

PR title: `fix(attempts): evaluate the attempt clock inside the transaction on every retry`.

---

### Task 5: A5 — Chốt lượt khóa hàng trước khi đọc đáp án

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts:187-204,232-283,286-350`
- Modify: `src/features/attempts/queries.ts:93-99,147-153`
- Modify: `src/features/attempts/actions.ts:102-115` (`submitAttemptAction`)
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`
- Test: `src/features/attempts/actions.integration.test.ts` hoặc `src/features/attempts/lib/attempt-service.integration.test.ts` cho submit path thật

**Interfaces:**
- Consumes: `clock` từ Task 4.
- Produces: `finalizeAttempt` giữ nguyên chữ ký, nhưng thứ tự bên trong là khóa → đọc → chấm → ghi.

- [ ] **Bước 1: Viết test đỏ tất định bằng `saveAnswer` thật**

```ts
it('không bỏ sót đáp án đã commit trước khi lượt bị chốt', async () => {
  // attempt expiresAt = T; câu 1 đúng, 5 điểm
  let release!: () => void;
  const paused = new Promise<void>((resolve) => (release = resolve));
  let acquired!: () => void;
  const lockAcquired = new Promise<void>((resolve) => (acquired = resolve));

  const prisma = getPrisma();
  const originalTransaction = prisma.$transaction.bind(prisma);
  let intercept = true;
  // Bọc transaction của chính saveAnswer: sau khi PostgreSQL trả về updateMany
  // (đã giành row lock) và trước khi saveAnswer insert answer, tạm dừng transaction.
  vi.spyOn(prisma, '$transaction').mockImplementation((operation, options) => {
    if (!intercept) return originalTransaction(operation, options);
    intercept = false;
    return originalTransaction(async (tx) => {
      const instrumentedTx = {
        ...tx,
        attempt: {
          ...tx.attempt,
          async updateMany(args: Parameters<typeof tx.attempt.updateMany>[0]) {
            const result = await tx.attempt.updateMany(args);
            acquired();
            await paused;
            return result;
          },
        },
      };
      return (operation as (client: typeof tx) => Promise<unknown>)(instrumentedTx as typeof tx);
    }, options);
  });

  const save = saveAnswer({
    attemptId,
    studentId,
    questionId: attemptQuestionId,
    optionIds: [correctId],
    clientSeq: 1,
    clientId: 'review-device',
    clock: () => new Date(T - 1000),
  });
  await lockAcquired;
  const expire = expireDueAttemptsForStudent(studentId, () => new Date(T + 1000));
  await new Promise((r) => setTimeout(r, 200)); // expire đã chạy tới chờ khóa, không chỉ đang khởi động
  release();
  await Promise.all([save, expire]);

  const attempt = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { score: true, status: true } });
  expect(attempt).toEqual({ score: 5, status: 'EXPIRED' });
});
```

Không dùng holder test-made `updateMany`; holder test-made chỉ chứng minh finalize chờ một khóa
test tự tạo. Phần nào không instrument được transaction nội bộ thì test cạnh tranh `saveAnswer` +
`expireDueAttemptsForStudent` bằng real PostgreSQL + barrier ở PostgreSQL, hoặc test inject
`40001` cho A4; không giảm claim về holder test-made.

- [ ] **Bước 2: Chạy, xác nhận đỏ**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t "bỏ sót"`
Expected: FAIL, score `0`.

- [ ] **Bước 3: Commit test đỏ**

```bash
git commit -am "test(attempts): prove finalize must lock before reading answers"
```

- [ ] **Bước 4: Đổi thứ tự trong `finalizeAttempt`**

```ts
const lock = await transaction.attempt.updateMany({
  where: { id: attemptId, status: 'IN_PROGRESS' },
  data: { updatedAt: now },
});
if (!lock.count) {
  const current = await transaction.attempt.findUnique({ where: { id: attemptId }, select: { status: true } });
  return current?.status ?? null;
}
// rồi mới findUnique include questions/answers, chấm điểm, và update trạng thái + score
```

Bỏ nhánh `if (attempt.status !== 'IN_PROGRESS') return ...` ở đầu (đã được nhánh `lock.count` thay).

**Serializable check, chọn đường đơn giản hơn của review:** Giữ lock-first trong `finalizeAttempt`
và `saveAnswer`, kiểm tra baseline `submitAttemptAction`, `getStudentAttempt`, `getStudentResult`,
`expireDueAttempts` và hai/ nhiều chỗ gọi trong `queries.ts`; baseline hai chỗ `queries.ts`
đã dùng `runSerializable`, không phải `$transaction` trần. Không đổi `ATTEMPT_TRANSACTION_OPTIONS`
(Read Committed) sang `ATTEMPT_SERIALIZABLE_OPTIONS` cho đường chốt. `finalizeAttempt` +
`saveAnswer` đã tuần tự hóa bằng khóa hàng `Attempt`; `startAttempt` K3 có thể giữ Serializable
riêng không thuộc A5. Nếu implementation chọn Serializable thay vì đường này, mọi `$transaction`
liên quan bắt buộc bọc `runSerializable`, kể cả `submitAttemptAction`; `40001`/P2034 không được
thành 500. Ưu tiên lock-first + Read Committed vì không cần retry `40001`.

- [ ] **Bước 5: Chạy test, chạy lặp 3 lần để chắc không chập chờn**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts` (3 lần)
Expected: PASS cả ba lần.

- [ ] **Bước 6: Commit, mở PR**

PR title: `fix(attempts): serialize expiry with the attempt row lock before scoring`.

---

### Task 6: A6 — Smoke production không để lại tài khoản/đề dùng được

**Files:**
- Create: `prisma/migrations/20261209120000_exam_hidden_from_students/migration.sql`
- Modify: `prisma/schema.prisma:100-118`
- Modify: `src/features/attempts/queries.ts:14-28`
- Modify: `e2e/helpers/attempt-fixture.ts:4,26-41,137-208,244-265`
- Modify: `scripts/smoke-perf.ts:16,120-134,145-156`
- Modify: `scripts/smoke-lib.ts:140-185`
- Modify: `scripts/smoke-cleanup.ts`
- Modify: `.github/workflows/deploy.yml:246-259`
- Modify: `docs/ERD.md` (cột mới)
- Test: `e2e/helpers/attempt-fixture.ts` được dùng bởi E2E; thêm test unit cho `deleteSmokeRowsByTag` nếu tách phần SQL khỏi kết nối

**Interfaces:**
- Produces: `Exam.hiddenFromStudents: boolean` (default `false`); `listStudentExams` chỉ trả đề có `hiddenFromStudents: false`.
- Produces: `seedAttempt(options)` thêm `tag?: string; password?: string; hashRounds?: number; hiddenFromStudents?: boolean`.
- Produces: `deleteSmokeRowsByTag(connectionString: string, tag: string): Promise<void>`.

- [ ] **Bước 1: Viết test đỏ cho danh sách đề**

`src/features/attempts/queries.integration.test.ts` thêm:

```ts
it('không trả đề hiddenFromStudents cho học viên', async () => {
  // hai đề: một hiddenFromStudents true, một false
  const exams = await listStudentExams();
  expect(exams.map((exam) => exam.title)).toContain('Đề hiện');
  expect(exams.map((exam) => exam.title)).not.toContain('Đề smoke');
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project integration src/features/attempts/queries.integration.test.ts -t "hiddenFromStudents"`
Expected: FAIL (đề hidden vẫn xuất hiện).

- [ ] **Bước 3: Thêm cột và migration**

```sql
ALTER TABLE "Exam" ADD COLUMN "hiddenFromStudents" BOOLEAN NOT NULL DEFAULT false;
```

`schema.prisma`: `hiddenFromStudents Boolean @default(false)` trong `model Exam`.
`listStudentExams`: `where: { hiddenFromStudents: false }`.
Ghi một dòng trong `docs/ERD.md`: cột chỉ dùng để ẩn đề fixture smoke, không phải tính năng ẩn đề.

- [ ] **Bước 4: Sinh mật khẩu ngẫu nhiên và dọn theo tag**

`seedAttempt`: `const id = options.tag ?? tag();`, `hashSync(options.password ?? DEMO_PASSWORD, options.hashRounds ?? 4)`,
chèn `hiddenFromStudents` vào câu INSERT `"Exam"`. Khi `options.tag` được truyền cho cleanup path,
validate tag **safety before creating fixture** và prefix generated ids/usernames bằng tag; không chỉ
set title. `id`, `teacherId`, `studentId`, `examId`, `attemptId`, `questionId`, `optionId`, `username`
generated cho smoke đều bắt đầu `${tag}-`. `tag()` local không bắt đầu smoke không bị ảnh hưởng
nếu không truyền `options.tag`.
`smoke-perf.ts`: `const password = randomBytes(24).toString('base64url');` rồi truyền
`{ tag: smokeTag, password, hashRounds: 12, hiddenFromStudents: true }`; đăng nhập bằng `password`
(thay `PASSWORD`). `smokeTag` bắt buộc `smoke-...`, không dùng `local-verify`; ví dụ
`smoke-local-verify-20261209`.

`smoke-lib.ts`: `deleteSmokeRowsByTag(connectionString, tag): Promise<void>`:
- **Validate before query:** `tag.startsWith('smoke-')`; `tag.length >= MIN_SMOKE_TAG_LENGTH`
  (không nhỏ hơn `smoke-` + random suffix, đề xuất `16`; không mặc định `local-verify`).
  Reject empty, short, no-prefix, `e2e`, `Demo`, `smoke` trơn. Không cho tag chứa `%`, `_`, `\`
  hoặc whitespace nếu không escape; pattern match anchored không bị wildcard injection.
- **Match anchored on prefix, not substring.** Không `strpos(id, tag)`, không `LIKE '%' + tag + '%'`.
  Dùng PostgreSQL `starts_with(column, $1 || '-')` hoặc equivalent regex `^`. Check đúng prefix
  `${tag}-`, không match một id thật nằm giữa hoặc cuối string. `User.username`, `Exam.id`,
  `Question.id`, `Attempt.id`, `LoginAttempt.username`... chỉ match nếu generated bắt đầu `${tag}-`;
  không delete LoginAttempt username không anchored.
- **Bound + rollback:** trong **một transaction**, trước mọi DELETE, đếm số hàng match per table và
  kiểm `counts`. `EXPECTED_SMOKE_ROWS` = số hàng `smoke-perf` thật sự tạo (User 2, Exam 1, Question 5
  cho smoke perf, Attempt 1, LoginAttempt chỉ số đã quan sát/cấp cap, các bảng con phụ thuộc nếu count
  trực tiếp); **abort transaction + throw if any count would exceed what fixture creates**, hoặc nếu
  tổng số hàng sẽ xóa > total rows fixture creates. Không partial delete. Không match hàng thật.
  Test chèn thêm một hàng match tag + hàng khác chứa tag ở giữa + hàng real; expect reject và
  transaction rollback, không hàng nào bị xóa. Test invalid short/no-prefix tag reject trước query.
- Xóa dependent `Attempt`, `Exam`, `Question`, `User`, `LoginAttempt`, và bảng con chỉ nếu count check
  đã tính; dùng ids thu thập trước hoặc CASCADE nhưng vẫn check số hàng sẽ ảnh hưởng trước khi delete.

`smoke-cleanup.ts`: nếu không có manifest thì dùng `process.env.SMOKE_TAG` để gọi hàm trên; invalid/
short/no-prefix tag fail-closed, không print skip success; không `local-verify`. Không delete theo
substring. `smoke-cleanup` khi không có tag không matching print `chưa kiểm chứng`, không claim cleanup.
`deploy.yml`: bỏ `continue-on-error: true`, thêm
`SMOKE_TAG: smoke-${{ github.run_id }}-${{ github.run_attempt }}` vào env bước cleanup; tag prefix
`smoke-`, length đủ; match anchored on `${SMOKE_TAG}-`. `SMOKE_TAG` local chỉ dùng `smoke-...`.

- [ ] **Bước 5: Kiểm tra migration và seed cục bộ**

```bash
npm run db:migrate:dev
npx vitest run --project integration src/features/attempts/queries.integration.test.ts
```
Expected: PASS. Bắt buộc test `deleteSmokeRowsByTag` trên PostgreSQL thật hoặc unit test phần SQL
không kết nối; không chỉ infer từ smoke. Test invalid tag (`''`, `x`, `local-verify`, `e2e_...`,
`smoke-`, không `smoke-`), no-substring match, anchored prefix match, count cap + transaction abort,
real rows not deleted, extra matching row rollback. Bước 6 chạy smoke cục bộ rồi đếm hàng còn lại.

- [ ] **Bước 6: Chạy smoke cục bộ để chứng minh không dùng mật khẩu trong repo**

```bash
npm run dev          # cửa sổ khác
SMOKE_TAG=smoke-local-verify-20261209 npm run smoke:perf
npm run smoke:cleanup
```
Expected: smoke xanh; sau cleanup, query hàng created by tag, không query substring title mơ hồ:
`SELECT count(*) FROM "Exam" WHERE id LIKE 'smoke-local-verify-20261209-%'` trả 0; `User`, `Question`,
`Attempt`, `LoginAttempt`, `Exam` matching rows trả 0. Không dùng `SMOKE_TAG=local-verify`.

- [ ] **Bước 7: Commit, mở PR**

PR title: `fix(deploy): keep smoke accounts and exams out of production for students`.
Body nêu rõ ba thay đổi và migration.

---

### Task 7: A7 — `migrate status` fail-closed

**Files:**
- Create: `scripts/migrate-status.ts`
- Test: `scripts/migrate-status.test.ts`
- Modify: `.github/workflows/deploy.yml:94-106`

**Interfaces:**
- Produces: `classifyMigrateStatus(output: string, exitCode: number): 'pending' | 'up-to-date'` ném lỗi với mọi trường hợp không rõ.
- CLI: `npx tsx scripts/migrate-status.ts` chạy `npx prisma migrate status`, in `pending=true|false`, exit 1 khi không phân loại được.

- [ ] **Bước 1: Viết test đỏ; test failure patterns first**

**Real fixtures từ Prisma `prisma@7.10.1`, `@prisma/client@7.10.1`, pinned trong `package.json`.**
Capture output thật (không sửa chuỗi bằng tay) từ DB test `exam_test`, không `prisma migrate reset`.
Fixture directory ví dụ `scripts/__fixtures__/migrate-status/prisma-7.10.1/`. Cần output mỗi case,
kèm `command`, `exitCode`, `DATABASE_URL database name`, `prisma migrate status --schema=...` không
chứa secret. **Cases:**
- `up-to-date`: output có `Database schema is up to date!`, exit 0. Baseline local `exam_dev` output
  tại 2026-12-09 là `Database schema is up to date!`; vẫn capture `exam_test`.
- `pending`: `Following migration have not yet been applied` / `Following migration have not yet...`
  output thật, tên migration `Following migration` số ít hay `Following migrations` số nhiều,
  exit 1. Không hand-type string.
- `failed`: output `Following migration have failed` / `Following migrations have failed`,
  `Migration ... failed`, output `migrate status` trên DB có
  migration failed trong `_prisma_migrations`, exit 1. **Check failed before pending** vì message có
  prefix `Following migration`, không được match `Following migration` trơn. Failed output không
  được classify `pending`. Nếu không tạo được DB failed trên exam_test, test unit fixture output
  đã capture + ghi `chưa kiểm chứng live failed state`, không claim real failed fixture.
- `unreachable`: output `P1001`, can't reach database server, exit 1.
- `drift`: output schema drift / migration mismatch / edited or deleted migration / manual changes,
  exit 1 hoặc output lạ; không classify up-to-date/pending.
- `empty`: `''`, exit 0 hoặc 1; throw.
- `unknown`: output `Following migration ...` không rõ kind, `Following migration have failed`
  shares prefix nhưng không phải pending marker; throw.
- `exit-mismatch`: output `Database schema is up to date!` với exit 1; `Following...not yet...`
  với exit 0; throw.

```ts
it.each([
  ['Database schema is up to date!', 0, 'up-to-date'],
  ['Following migration have not yet been applied:\n2026_x', 1, 'pending'], // replace bằng real fixture Prisma 7.10.1
  ['Following migration have failed:\n2026_x', 1, 'error'], // replace bằng real fixture Prisma 7.10.1
  ['Following migration have failed:\n2026_x\nFollowing migration have not yet been applied', 1, 'error'],
  ['Error: P1001: Can\'t reach database server', 1, 'error'],
  ['', 1, 'error'],
])('phân loại output: %s', (output, code, expected) => {
  if (expected === 'error') expect(() => classifyMigrateStatus(output, code)).toThrow();
  else expect(classifyMigrateStatus(output, code)).toBe(expected);
});
```
Test `failed` trước `pending`, output failure fixtures trước positive patterns. Mutation proof: temporarily
add `Following migration` trơn vào pending pattern; test `failed` phải đỏ; revert. Temporarily change
`Following migration` real syntax `have not yet been applied` sai; pending test phải đỏ.

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit scripts/migrate-status.test.ts`
Expected: FAIL, module không tồn tại.

```bash
git add scripts/migrate-status.test.ts
git commit -m "test(deploy): prove migrate status check fails closed"
```

- [ ] **Bước 3: Viết script và sửa workflow**

`classifyMigrateStatus`: order checks **failed / unknown trước pending**, không regex `Following migration`
trơn. Chỉ trả `up-to-date` khi output chứa `Database schema is up to date!`, không chứa failed/
pending/drift markers, và exit code 0. Trả `pending` chỉ khi output khớp output thật của Prisma
`migration(s)` + `have not yet been applied`, không khớp `have failed`, `failed`, `Following migration`
trơn; ví dụ pattern `/Following migrations? have not yet been applied/i`, sửa chính xác sau khi đọc
fixture Prisma `7.10.1`. Không dùng `/not yet been applied|Following migration/i`. Có `not yet
been applied` phải đi cùng pending wording `Following migration(s)`, không match `Following migration
have failed`. Mọi trường hợp khác ném. Workflow: thay bước hiện tại bằng `npx tsx scripts/migrate-status.ts`,
giữ `id: status` và `pending` output; bỏ `|| true`. Unknown output, unreachable, failed, drift, empty,
wrong exit + failed/pending/up-to-date output => step đỏ, deploy dừng.

- [ ] **Bước 4: Chạy test và thử ba tình huống tại chỗ**

```bash
npx vitest run --project unit scripts/migrate-status.test.ts
npx tsx scripts/migrate-status.ts   # với DB đã migrate: pending=false
DATABASE_URL=postgresql://bad npx tsx scripts/migrate-status.ts; echo "EXIT=$?"
```
Expected: test PASS; lệnh thứ hai `EXIT=1`.

- [ ] **Bước 5: Commit, mở PR**

PR title: `fix(deploy): stop deploying when migration status is unknown`.

---

### Task 8: B1 — Test bộ lọc `savedAt < expiresAt` và ranh giới

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.integration.test.ts` (thêm `describe('K2 boundary (B1)')`)

**Interfaces:**
- Consumes: `clock` (Task 4), `finalizeAttempt`, `saveAnswer`.

- [ ] **Bước 1: Viết ba test**

```ts
it('không chấm đáp án có savedAt >= expiresAt', async () => {
  // hai câu, mỗi câu 5 điểm; câu 1 savedAt = expiresAt - 1ms (đúng), câu 2 savedAt = expiresAt (đúng)
  expect(attempt.score).toBe(5);
});

it('chấm đáp án có savedAt = expiresAt - 1ms', async () => {
  expect(attempt.score).toBe(5);
});

it('từ chối lưu khi now == expiresAt', async () => {
  const result = await saveAnswer({ ..., clock: () => new Date(expiresAt) });
  expect(result.status).toBe('terminal');
  expect(await getPrisma().attemptAnswer.count({ where: { attemptId } })).toBe(0);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ (behavior hiện tại chưa chứng minh)**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t "K2 boundary"`
Expected: ít nhất một test FAIL trước khi Task 4/Task 5 merge, hoặc PASS ngay nếu đã merge — ghi rõ
trong PR là test bổ sung bằng chứng, không phải sửa lỗi.

- [ ] **Bước 3: Commit, mở PR**

PR title: `test(attempts): pin K2 expiry filter and boundary`.

---

### Task 9: B2 — Test nộp/chốt đồng thời trên PostgreSQL thật

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.integration.test.ts`
- Rename test dòng 274 thành `resumes an existing active attempt when one already exists`

**Interfaces:**
- Consumes: `submitAttemptAction` với session fixture, `expireDueAttemptsForStudent`.

- [ ] **Bước 1: Viết hai test đồng thời**

```ts
it('hai lần nộp song song cho đúng một điểm và một submittedAt', async () => {
  const results = await Promise.allSettled([submitAttemptAction(attemptId), submitAttemptAction(attemptId)]);
  const attempt = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { status: true, score: true, submittedAt: true } });
  expect(attempt?.status).toBe('SUBMITTED');
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
});

it('nộp và chốt hạn song song cho đúng một trạng thái cuối', async () => {
  await Promise.allSettled([
    submitAttemptAction(attemptId),
    expireDueAttemptsForStudent(studentId, () => new Date(expiresAt.getTime() + 1000)),
  ]);
  const finals = await prisma.attempt.count({ where: { id: attemptId, status: { in: ['SUBMITTED', 'EXPIRED'] } } });
  expect(finals).toBe(1);
});
```

- [ ] **Bước 2: Chạy lặp 3 lần, xác nhận ổn định**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t "song song"` (3 lần)
Expected: PASS cả ba; nếu chập chờn thì sửa test (không nới timeout) và ghi lý do.

- [ ] **Bước 3: Commit, mở PR**

PR title: `test(attempts): prove K3 concurrent submit and expiry stay single`.

---

### Task 10: B3 — K5 đi qua action thật

**Files:**
- Create: `src/features/exams/actions.integration.test.ts`
- Modify: `src/features/attempts/lib/attempt-service.integration.test.ts:295-322`

**Interfaces:**
- Consumes: `saveQuestionAction`, `saveExamAction`, session fixture, `finalizeAttempt`.

- [ ] **Bước 1: Viết test đỏ cho sửa câu hỏi**

```ts
it('sửa câu hỏi sau khi bắt đầu không đổi nội dung snapshot, thứ tự hay điểm', async () => {
  // startAttempt, rồi saveQuestionAction đổi text/điểm/đáp án đúng
  // finalizeAttempt → điểm theo snapshot cũ
  expect(attempt?.score).toBe(5);
  expect(snapshot?.text).toBe('Câu hỏi nguồn');
});
```

- [ ] **Bước 2: Viết test cho sửa đề**

```ts
it('sửa đề sau khi bắt đầu không đổi expiresAt của lượt đang làm', async () => {
  // saveExamAction đổi durationMinutes và closesAt
  expect(attemptAfter?.expiresAt).toEqual(expiresAtTruoc);
  expect(attemptAfter?.windowClosesAt).toEqual(windowClosesAtTruoc);
});
```

- [ ] **Bước 3: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project integration src/features/exams/actions.integration.test.ts`
Expected: FAIL trước khi có test (file mới) và ít nhất test sửa câu hỏi đỏ nếu chạy trên code cũ.

- [ ] **Bước 4: Commit, mở PR**

PR title: `test(exams): prove K5 snapshot survives real teacher actions`.

---

### Task 11: B4 — K6 xáo đề qua `startAttempt`, không qua SQL fixture

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.integration.test.ts`

**Interfaces:**
- Consumes: `startAttempt`, `shuffle` từ `@/features/attempts/lib/shuffle`.

- [ ] **Bước 1: Viết test tất định**

```ts
it('hai lượt khác nhau có bố cục theo seed, đọc lại giữ nguyên', async () => {
  // exam 8 câu; startAttempt cho hai học viên
  // với mỗi lượt: map sourceQuestionId → sortOrder phải bằng shuffle(examQuestions, seed, 'questions')
  // gọi startAttempt lần nữa cho học viên 1 → cùng id và cùng thứ tự
  expect(seedA).not.toBe(seedB);
  expect(orderA).toEqual(expectedOrderFromSeedA);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit**

Run: `npx vitest run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t "bố cục"`

PR title: `test(attempts): prove K6 shuffle is deterministic per attempt through startAttempt`.

---

### Task 12: B5, B6 — Lấp chỗ trống nhỏ và thay bảng nghiệm thu

**Files:**
- Modify: `src/features/scoring/score-attempt.test.ts:12-18`
- Modify: `src/features/shared/action-authorization.integration.test.ts:236-240`
- Create: `docs/reviews/2026-12-09-acceptance-k1-k8.md`
- Modify: `docs/HANDOVER.md` (link sang bảng mới)

**Interfaces:**
- Produces: bảng nghiệm thu mới trỏ đúng test của Task 1–11.

- [ ] **Bước 1: Thêm ca K7 và kiểm dữ liệu ghi thật**

`score-attempt.test.ts`: thêm biến thể `SINGLE` với `['một đáp án, chọn sai', ['option-b'], false]`.
`action-authorization.integration.test.ts`: trong nhánh "được phép", đọc lại DB và khẳng định bản
ghi đã đổi (ví dụ `question.text` mới), không chỉ "không 404".

- [ ] **Bước 2: Chạy test**

Run: `npx vitest run --project unit src/features/scoring/score-attempt.test.ts && npx vitest run --project integration src/features/shared/action-authorization.integration.test.ts`
Expected: PASS.

- [ ] **Bước 3: Tạo bảng nghiệm thu mới**

Nội dung theo bảng cũ nhưng cập nhật: K2 trỏ test B1 + A4; K3 trỏ test B2; K5 trỏ test B3;
K6 trỏ test B4; K4 trỏ test A2/A3; ghi rõ `answers/route.test.ts` và `clock/route.test.ts` là test
ánh xạ trạng thái, không phải bằng chứng K2/K4. Không sửa file `2026-12-06-acceptance-k1-k8.md`.

- [ ] **Bước 4: Commit, mở PR**

PR title: `test(review): update K1-K8 evidence table and close scoring gaps`.

---

### Task 13: C1 — Rate limit không vượt được bằng request song song

**Files:**
- Modify: `src/features/auth/actions.ts:37-68`
- Modify: `docs/SECURITY.md`
- Test: `src/features/auth/actions.integration.test.ts`

**Interfaces:**
- Consumes: `loginAction(_previousState, formData)`.
- Produces: hành vi mới — tối đa 5 lần sai được chấp nhận cho một username trong 15 phút, kể cả khi gửi song song.

- [ ] **Bước 1: Viết test đỏ**

```ts
it('không cho vượt 5 lần khi 10 request sai chạy song song', async () => {
  const uname = username('burst');
  await Promise.all(Array.from({ length: 10 }, (_, i) => {
    const fd = new FormData();
    fd.set('username', uname);
    fd.set('password', `wrong-${i}`);
    return loginAction({ message: '', fieldErrors: {} }, fd);
  }));
  expect(await prisma.loginAttempt.count({ where: { username: uname } })).toBe(5);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ**

Run: `npx vitest run --project integration src/features/auth/actions.integration.test.ts -t "song song"`
Expected: FAIL (10 dòng được ghi).

- [ ] **Bước 3: Commit test đỏ**

```bash
git commit -am "test(auth): prove parallel logins cannot bypass the rate limit"
```

- [ ] **Bước 4: Cài advisory lock**

Tách phần đếm + ghi thành `reserveLoginAttempt(username, ip)`:

```ts
await prisma.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${username}))`;
  const [byUsername, byIp] = await Promise.all([
    tx.loginAttempt.count({ where: { username, success: false, createdAt: { gte: since } } }),
    tx.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  if (byUsername >= 5 || byIp >= 20) return null;
  return tx.loginAttempt.create({ data: { username, ip, success: false }, select: { id: true } });
});
```

Nếu `null` → trả `invalidCredentials`, không chạy bcrypt. Ngược lại chạy bcrypt, rồi
`update({ where: { id }, data: { success } })`.

- [ ] **Bước 5: Ghi đánh đổi vào `docs/SECURITY.md`**

Một đoạn: giới hạn theo IP là best-effort; biết username có thể khóa tài khoản 15 phút (đánh đổi
đã chấp nhận); advisory lock là PostgreSQL-specific và đã đúng với ràng buộc repo.

- [ ] **Bước 6: Chạy test, bộ kiểm tra, commit, mở PR**

PR title: `fix(auth): serialize login attempts so the rate limit cannot be raced`.

---

### Task 14: C2, C6 — Secret mẫu không được dùng production; `DIRECT_URL` có tác dụng

**Files:**
- Modify: `.env.example:2`
- Modify: `README.md` (mục setup)
- Modify: `prisma.config.ts`
- Modify: `package.json` (script `setup:env`)
- Create: `scripts/setup-env.mjs`
- Modify: `src/features/auth/session.ts`
- Test: `src/features/auth/session.test.ts` hoặc `src/features/auth/env-example.test.ts`, `scripts/setup-env.test.mjs` nếu tách logic

**Interfaces:**
- Produces: `prisma.config.ts` dùng `process.env.DIRECT_URL ?? process.env.DATABASE_URL`, ném lỗi rõ nếu cả hai thiếu.
- Produces: `SAMPLE_AUTH_SECRET` export từ `session.ts` hoặc module env; `session.ts` không kiểm `getSecret()`
  chỉ độ dài 32 byte; thêm check `if (process.env.NODE_ENV === 'production' && secret === SAMPLE_AUTH_SECRET) throw`.
  Secret mẫu phải là placeholder >= 32 byte hoặc vẫn <32; production **luôn từ chối** khi bằng sample,
  không được silently work. Local `NODE_ENV!='production'` dùng sample để `node scripts/setup-env.mjs`
  không bắt buộc `openssl`.
- `scripts/setup-env.mjs` (Node `crypto.randomBytes`, Windows-safe): nếu `.env` chưa có, copy `.env.example`;
  thay `AUTH_SECRET="..."` hoặc `AUTH_SECRET=...` bằng `AUTH_SECRET="<random base64/url 32+ byte>"`;
  không in secret; không overwrite `.env` hiện có trừ khi `--force`; exit rõ. `.env.example` chỉ chứa
  sample `SAMPLE_AUTH_SECRET`, không chứa secret thật.

- [ ] **Bước 1: Viết test đỏ**

```ts
it('production từ chối AUTH_SECRET trùng sample', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('AUTH_SECRET', SAMPLE_AUTH_SECRET);
  await expect(createSession({ id: 'u1', sessionVersion: 0 })).rejects.toThrow(/AUTH_SECRET/);
  vi.unstubAllEnvs();
});

it('AUTH_SECRET random production hợp lệ nếu đủ byte', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('AUTH_SECRET', randomBytes(32).toString('base64'));
  await expect(createSession({ id: 'u1', sessionVersion: 0 })).resolves.toBeUndefined();
  vi.unstubAllEnvs();
});
```
Cần mock `cookies()` khi test `createSession`, hoặc export `getSecret` test trực tiếp nếu không muốn
side effect. Test không log secret. Test `.env.example` nếu sample đã >=32 byte chỉ bổ sung, không
thay test production rejection. **Không** require sample `.env.example` dùng được silently in production.

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit src/features/auth/session.test.ts src/features/auth/env-example.test.ts`
Expected: FAIL ở test reject sample; test random chưa xanh trước khi implement.

- [ ] **Bước 3: Sửa `.env.example`, `session.ts`, `scripts/setup-env.mjs`, README**

Sample `.env.example`: `AUTH_SECRET="dev-only-secret-change-me-0123456789abcdef"` cho local test;
để `getSecret()` chỉ reject matching sample khi `NODE_ENV==='production'`. Không dùng sample cho
production. README thay `cp .env.example .env` trong setup phát triển bằng `node scripts/setup-env.mjs`
(script tự copy + random secret); production dùng secret manager/`AUTH_SECRET`, không copy sample.
README không còn hướng dẫn `openssl rand`; `openssl` không reliably available trên Windows. Package
script `"setup:env": "node scripts/setup-env.mjs"`.

- [ ] **Bước 4: Sửa `prisma.config.ts`**

```ts
const migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!migrationUrl) throw new Error('Thiếu DIRECT_URL hoặc DATABASE_URL cho Prisma CLI');
export default defineConfig({ ..., datasource: { url: migrationUrl } });
```

Kiểm chứng: `DIRECT_URL=<url> npx prisma migrate status` chạy được; `npx prisma migrate status`
không có `DIRECT_URL` vẫn chạy bằng `DATABASE_URL`.

- [ ] **Bước 5: Commit, mở PR**

PR title: `fix(config): reject sample secret in production and route migrations through DIRECT_URL`.

---

### Task 15: C3, C4 — Đăng xuất thu hồi token; không dùng chung `Response`

**C3 blocked on explicit project-owner decision:** Xem D-03-12. **Không implement `sessionVersion`
increment khi chưa chọn Option B.** Ban đầu chọn Option A per-session `jti` + revocation table hay
Option B accept global logout không được agent tự quyết. C4 có thể tách PR riêng không phụ thuộc C3.

**Files chung C4:**
- Modify: `src/app/api/attempts/[attemptId]/answers/route.ts:5,20,42`
- Modify: `src/app/api/attempts/[attemptId]/clock/route.ts:4,13,19`
- Test: `src/app/api/attempts/[attemptId]/answers/route.test.ts`, `src/app/api/attempts/[attemptId]/clock/route.test.ts`

**C3 Option A files nếu project owner chọn per-session revocation:**
- Modify: `src/features/auth/actions.ts`, `src/features/auth/session.ts`
- Create migration `RevokedSession` + update `prisma/schema.prisma`, `docs/ERD.md`
- Test: `src/features/auth/actions.integration.test.ts`, `src/features/auth/session.integration.test.ts` nếu có

**C3 Option B files nếu project owner chọn accept global logout:**
- Modify: `src/features/auth/actions.ts`, `docs/SECURITY.md`, `docs/HUONG_DAN_VAN_HANH.md`, `docs/CONTRIBUTING.md`
  chọn đúng file sản phẩm; test `src/features/auth/actions.integration.test.ts`

**Interfaces:**
- Produces `notFoundResponse(): Response` tạo `new Response(null, { status: 404 })` mỗi lần gọi.
- **Option A:** JWT `jti`; `revokedSession` table keyed `jti`; `logoutAction()` chỉ revoke session hiện
  tại + delete cookie; `getSession()` reject revoked token; sessionVersion vẫn hỗ trợ global revocation.
- **Option B:** `logoutAction()` increment `User.sessionVersion` của người đang đăng nhập + delete cookie;
  document global logout everywhere + offline K4 trade-off.

- [ ] **Bước 1: C4 test đỏ**

```ts
it('hai request 404 trả hai đối tượng Response khác nhau', async () => {
  const first = await POST(request, context);
  const second = await POST(request, context);
  expect(first).not.toBe(second);
  expect(first.status).toBe(404);
});
```
Chạy test hai route; expected FAIL vì trả chung `Response`. Commit test đỏ riêng.

- [ ] **Bước 2: C4 implement**
Bỏ hằng `NOT_FOUND`, thêm `function notFoundResponse() { return new Response(null, { status: 404 }); }`
và thay **tất cả** chỗ trả 404 shared (answers + clock; baseline kiểm tra số chỗ, không chỉ ba nếu code
đã đổi). Không tái sử dụng `Response`. Test cả hai route.

- [ ] **Bước 3: C3 test đỏ sau quyết định**
**Option A test:** hai session cùng user `jtiA`,`jtiB`. `logoutAction()` cho session `jtiA`.
`jtiA` không dùng lại được; `jtiB` vẫn `getSession()` hợp lệ; token chưa revoke không bị reject
vì `jti`; old `jtiA` không tạo session; `sessionVersion` không increment. **Phiên phone không bị
logout khi laptop logout; offline queue phone không bị chặn vì logout session khác.**
**Option B test:** sessionVersion 0 -> 1; token `sv=0` không dùng lại được; token session khác
cùng user cũng không dùng lại được; document global logout + test login again + offline flush.
K2×K4 invariant cho answer đã queue trên phone khi logout laptop phải được explicitly chosen:
Option A không mất phone; Option B phone không flush until re-login, project owner chấp nhận hoặc
reject Option B.

- [ ] **Bước 4: C3 implement nếu unblocked; chạy test, bộ kiểm tra, commit, mở PR**
C3+C4 không merge chung trừ khi project owner cho scope. PR title tùy lựa chọn:
`fix(auth): revoke only the current session on logout` hoặc `fix(auth): accept global logout revocation`.
C4-only PR title: `fix(auth): never reuse a Response object`.

---

### Task 16: C5 — Xóa mock không còn dùng

**Files:**
- Delete: `src/features/auth/mocks/`, `src/features/exams/mocks/`
- Modify: bất kỳ file nào còn import (kiểm bằng grep)

**Interfaces:** không có.

- [ ] **Bước 1: Xác nhận không còn phụ thuộc**

Run: `rg "features/(auth|exams)/mocks" src`
Expected: chỉ còn file trong chính thư mục `mocks/`.

- [ ] **Bước 2: Xóa và chạy bộ kiểm tra**

```bash
git rm -r src/features/auth/mocks src/features/exams/mocks
npm run test:unit
```
Expected: PASS. Nếu còn file khác import, dừng và báo lại thay vì sửa lan.

- [ ] **Bước 3: Commit, mở PR**

PR title: `chore: remove unused mock modules and their tests`.

---

### Task 17: D2 — Tài liệu branch protection khớp API thực tế **và** CONTRIBUTING

**Blocked on explicit project-owner decision:** D-03-13. Không chỉ document `0 approval` nếu
`docs/CONTRIBUTING.md` vẫn yêu cầu review. Không tự đổi GitHub branch protection khi chưa có
quyết định chủ dự án. Cần chọn **Require one approval** hoặc **Accept zero approvals**.

**Files nếu chọn Require one approval:**
- Modify: `docs/DEPLOY.md:94-96`, `docs/HANDOVER.md:77`, `docs/CONTRIBUTING.md`
- GitHub admin action (project owner, không phải agent nếu chưa được phép): `required_approving_review_count=1`.
- Cần mentor/collaborator để sole owner không tự approve PR của mình. Nếu không có collaborator,
  không claim require one approval; quay về choose Accept zero approvals.

**Files nếu chọn Accept zero approvals:**
- Modify: `docs/DEPLOY.md`, `docs/HANDOVER.md`, `docs/CONTRIBUTING.md`
- Không cần đổi GitHub setting vì actual `required_approving_review_count=0`.
- CONTRIBUTING phải sửa wording "Chờ CI xanh và review; không tự merge..." cho đúng: checks bắt
  buộc, approval không bắt buộc; không claim review-required. Phần review records vẫn bắt buộc
  theo AGENTS, nhưng không nói GitHub requires approving review.

**Interfaces:** không có.

- [ ] **Bước 1: Chụp lại cấu hình thật**

```bash
gh api repos/khanhtung2410/test-site/branches/main/protection
```
Capture output bằng Node `spawnSync`, UTF-8, không PowerShell redirection.

Kết quả tại 2026-12-09 trước quyết định: `required_approving_review_count: 0`, `dismiss_stale_reviews: true`,
`enforce_admins.enabled: true`, `strict: true`, `contexts: [static, test, build, e2e]`,
`required_conversation_resolution.enabled: true`, `allow_force_pushes.enabled: false`. Context `lighthouse`
có chạy trên PR nhưng không nằm required list này.

- [ ] **Bước 2: Chọn và sửa tài liệu cho đúng**

`DEPLOY.md` mục 4 không viết "1 approval" hay "0 approval" nếu chưa verify API. Dán output rút gọn
kèm ngày và output `gh api` đầy đủ hoặc link run đã lưu. Các PR #15–#53 merge được **không chứng
minh** có/không có review khi chỉ xem protection hiện tại; nếu viết ngoại lệ phải trích nguồn cũ
đã check, không claim protection made merge impossible. Giữ đoạn #7–#14 kèm ngày nếu đã verify.
`HANDOVER.md`: một dòng link + ngày kiểm tra, không lặp chi tiết. Sửa CONTRIBUTING trong PR này,
không để hai quy trình trái nhau.

- [ ] **Bước 3: Commit, mở PR**

PR title: `docs: reconcile branch protection review requirements`.

---

### Task 18: D3, D1 — Một nguồn trạng thái, kỷ luật PR

**Files:**
- Modify: `README.md:7`
- Modify: `docs/SPEC.md:3,85,236,366`
- Modify: `docs/REQUIREMENTS.md:3,105`
- Modify: `docs/MOCKUPS.md:20`
- Modify: `docs/HANDOVER.md:4`
- Modify: `docs/CONTRIBUTING.md`
- Modify: `AI_LOG.md`

**Interfaces:** không có.

- [ ] **Bước 1: Chốt một dòng trạng thái**

`HANDOVER.md` mục đầu: trạng thái hiện tại (sản phẩm chạy được, production `/api/health` ok nếu
đã có output kiểm chứng; **Mốc 1 chưa được chấp nhận, not yet accepted**, không ghi `Mốc 1 đạt`
trước khi Task 20 có bằng chứng; nếu muốn ghi thì Task 18 chạy sau Task 20 hoặc sửa trong Task 20).
Link checklist nguồn. Các file khác thay khối trạng thái bằng một câu link về `HANDOVER.md`, không
lặp chi tiết. Không claim `Mốc 1 đạt ngày ...` khi Task 20 chưa hoàn thành.

- [ ] **Bước 2: Xóa chữ trạng thái cũ**

`README.md:7` bỏ "màn giáo viên/admin vẫn còn mock" và "deploy production chưa kiểm chứng".
`SPEC.md:3` bỏ nhánh `review/gaps-and-missing-states` và "dữ liệu mẫu". `SPEC.md:85` D-19:
"Đã chốt 2026-12-09". `SPEC.md:236,366`, `REQUIREMENTS.md:105`, `MOCKUPS.md:20`: đổi
"bản trình duyệt, chờ mentor duyệt" thành "wireframe Mốc 1, bản chuẩn đối chiếu giao diện thật".
`REQUIREMENTS.md:3`: bỏ "chờ mentor duyệt", link `HANDOVER.md`.

- [ ] **Bước 3: Ghi quy tắc PR vào `docs/CONTRIBUTING.md`**

Thêm mục: mỗi lỗi một PR; < 400 dòng không tính lockfile; commit test đỏ riêng với A1–A7/B1–B4;
nếu một việc cần hơn 400 dòng thì tách theo lớp (migration → service → UI). Ghi nhận trong
`HANDOVER.md`: ngân sách ~12 PR của dự án đã bị vượt (53 PR trước đợt 3); đợt này chỉ thêm PR nhỏ.
Giữ nguyên D6 (mỗi tính năng có spec/plan trong `docs/superpowers/`, file review theo template,
`AI_LOG.md` có "AI sai ở đâu"); PR của task này là ví dụ mẫu cho các PR sau.

- [ ] **Bước 4: Thêm entry `AI_LOG.md`**

Prepend entry theo mẫu: prompt nguyên văn (checklist), tự kiểm chứng, "AI sai ở đâu", limitations.
Kiểm tra header `##` của entry cũ vẫn nằm ngay dưới `---` mới.

- [ ] **Bước 5: Chạy `npm run check:language` và `npm run format:check`, commit, mở PR**

PR title: `docs: reconcile project status to a single source of truth`.

---

### Task 19: D4, D5 — Nguyên nhân E2E đỏ trên main; dọn Dependabot

**Files:**
- Create: `docs/reviews/2026-12-09-systematic-debugging.md`
- Modify: `.github/dependabot.yml`
- Modify: `.github/workflows/*.yml` nếu merge PR actions

**Interfaces:** không có.

- [ ] **Bước 1: Lấy log thất bại của run 48062839960**

```bash
gh run view 48062839960 --log-failed
gh run list --workflow=ci.yml --branch=main --limit 10 --json databaseId,conclusion,headSha
```

**Không pre-write root cause.** Chạy `gh run view` trước, đọc log thất bại, rồi mới ghi. File review
chỉ ghi những gì output cho thấy: test nào, project nào, thông điệp, file/line, commit SHA, command,
EXIT, artifact nếu có. Nguyên nhân phải trích từ log hoặc điều tra kiểm chứng; nếu chưa verify ghi
`chưa kiểm chứng`. Không prefill nguyên nhân banner/IndexedDB/PR #53; nếu log thật nói vậy, trích
log rồi link commit sửa. Bằng chứng ổn định `10 run gần nhất trên main` chỉ ghi khi output
`gh run list` có đủ run `success`, kèm commit SHA; không claim trước output. Sử dụng
`systematic-debugging`, lưu review theo template, không bỏ finding.

- [ ] **Bước 2: Xử lý PR Dependabot theo nhóm**

```bash
gh pr checks 30; gh pr checks 31; gh pr checks 32; gh pr checks 33; gh pr checks 52
```

Quy tắc: PR xanh và cần cho hạ tầng thì merge. **`actions/download-artifact` +
`actions/upload-artifact` phải merge chung trong một PR** vì mismatched majors có thể break artifact
handoff giữa build và e2e giữa hai merge; không merge lẻ `download-artifact` trước `upload-artifact`.
Các PR khác như `checkout`/`setup-node` không bắt buộc đi cùng; không merge lẻ trong cặp artifact. Cần combine remote
branches `origin/dependabot/github_actions/actions/download-artifact-8` +
`origin/dependabot/github_actions/actions/upload-artifact-7` trong một combined PR hoặc update một PR
để bump cả hai cùng lúc; run full `build` + `e2e`, không chỉ `gh pr checks`. PR đỏ thì đọc log và
đóng kèm lý do. Không merge lẻ từng bump khi cùng một nhóm cần đi cùng nhau. Source check baseline
branch `origin/dependabot/github_actions/actions/download-artifact-8`, `origin/dependabot/github_actions/actions/upload-artifact-7`.

- [ ] **Bước 3: Cấu hình `ignore` cho major chưa dùng được**

Trong `.github/dependabot.yml`, thêm `ignore` cho `dependency-name: "actions/*"`,
`update-types: ["version-update:semver-major"]` **chỉ với** action đã đóng. Giữ `ignore` hiện có
cho `typescript`/`eslint` major.

- [ ] **Bước 4: Kiểm chứng CI sau khi merge**

```bash
gh run list --workflow=ci.yml --limit 3 --json databaseId,conclusion,headSha
```
Expected: ba run gần nhất `success` (bao gồm run mới nhất của PR này).

- [ ] **Bước 5: Commit, mở PR**

PR title: `ci: record the e2e flake root cause and clean up dependabot majors`.

---

### Task 20: E — Nghiệm thu Mốc 3

**Files:**
- Modify: `docs/HANDOVER.md`
- Modify: `docs/reviews/2026-12-09-acceptance-k1-k8.md` (nếu có thay đổi sau review)
- Modify: `docs/HUONG_DAN_VAN_HANH.md` (quy trình dọn dữ liệu demo)

**Interfaces:** không có.

- [ ] **Bước 1: Clone mới chạy theo README**

```bash
git clone https://github.com/khanhtung2410/test-site.git C:/Users/Hello/AppData/Local/Temp/opencode/acceptance
cd C:/Users/Hello/AppData/Local/Temp/opencode/acceptance
node scripts/setup-env.mjs
npm ci
npm run db:create
npm run db:migrate:deploy
npm run db:seed
npm test
npm run test:e2e
```

Kỳ vọng: tất cả `EXIT=0`; đăng nhập được bằng tài khoản demo trong README (chứng minh C2).
Lưu output vào `...\verify-2026-12-09\acceptance.log`.

- [ ] **Bước 2: Xác nhận A1–A7, B1–B4 đã xong**

Đối chiếu checklist: mỗi mục A có PR link + test; bảng nghiệm thu mới trỏ đúng test; không còn
`nextClientSeq` hay `removeQueuedAnswer` trong mã; `rg "Demo@12345" scripts e2e` chỉ còn trong
fixture có mặc định cho E2E local, không còn trong smoke.

- [ ] **Bước 3: Tài khoản demo production (chủ dự án thực hiện)**

Tạo một giáo viên và một học viên trên production qua UI admin; mật khẩu sinh ngẫu nhiên, lưu
trong trình quản lý mật khẩu của chủ dự án, **không** ghi vào repo. Ghi vào `HANDOVER.md`: username,
vai trò, ngày tạo, link run deploy cuối cùng.

- [ ] **Bước 4: Video demo không quá 3 phút (chủ dự án thực hiện)**

**Bốn tình huống** (video không quá 3 phút; không nói sai số lượng; kịch bản thường không được
đếm riêng nếu không drop một tình huống khác): tải lại giữa chừng; mất mạng rồi có lại; hết giờ;
cộng nộp ở hai tab. `Ruling:` bỏ kịch bản `làm bài bình thường` khỏi video ba phút vì bốn tình
huống biên chứng minh K4/K2/K3 tốt hơn; test/smoke kịch bản thường vẫn đã có; nếu mentor muốn giữ
năm phần thì tăng thời lượng hoặc ghi video dài hơn, không claim `3 phút`. Lưu link video trong
`HANDOVER.md`. Luồng `làm bài bình thường` không bị xóa khỏi test, chỉ không nằm trong list video.

- [ ] **Bước 5: Dọn dữ liệu thử production**

Dùng một script đã review (hoặc SQL đã ghi trong `HUONG_DAN_VAN_HANH.md`) để xóa attempt/đề demo
sau khi quay video; chạy `npm run smoke:cleanup` để chắc không còn hàng smoke. Chụp lại
`SELECT count(*)` trước/sau.

- [ ] **Bước 6: Cập nhật `HANDOVER.md` và mở PR cuối**

Nội dung: việc tồn đọng (các mục C đã làm, mục nào còn), đề xuất phiên bản sau, rủi ro còn lại,
bảng run CI/deploy xanh mới nhất.

PR title: `docs: record Milestone 3 acceptance evidence and remaining work`.
