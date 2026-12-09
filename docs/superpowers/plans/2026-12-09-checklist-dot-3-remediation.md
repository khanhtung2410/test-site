# Kế hoạch triển khai: xử lý checklist đợt 3

> **Dành cho agent thi hành:** DÙNG SUB-SKILL BẮT BUỘC: `subagent-driven-development` (khuyến nghị) hoặc `executing-plans` để làm từng task. Theo dõi tiến độ bằng checkbox `- [ ]` trong file này.

**Mục tiêu:** Đưa 7 lỗi đúng/sai (A1–A7), 6 khoảng trống bằng chứng test (B1–B6), 6 điểm bảo mật/cấu hình (C1–C6) và các vấn đề quy trình/tài liệu (D1–D6) của checklist đợt 3 về trạng thái có bằng chứng, mỗi mục một PR nhỏ.

**Kiến trúc:** Sửa tại chỗ theo tầng đã có (query → service → action/route → component). Không thêm tầng mới. Một migration duy nhất (`Exam.hiddenFromStudents`) cho A6. Bộ đếm `clientSeq` chuyển từ biến module sang IndexedDB. Mọi đường chốt lượt dùng chung `finalizeAttempt` khóa hàng trước khi đọc đáp án.

**Stack:** Next.js 16.4.6 (App Router, Server Actions), Prisma 7.10.1 + PostgreSQL, Vitest 5 (unit/integration), Playwright, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-checklist-dot-3-remediation-design.md`

## Ràng buộc chung

- Không làm trên `main`. Mỗi task: `git fetch origin`, tạo nhánh từ `origin/main`.
- Mỗi PR < 400 dòng thay đổi không tính lockfile; một việc một PR.
- A1–A7 và B1–B4 theo TDD: commit test đỏ riêng trước commit sửa.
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
cp .env.example .env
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
- Test: `src/features/attempts/queries.integration.test.ts` (tạo mới)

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
- Modify: `src/features/attempts/components/AttemptView.tsx:105-162,328-374`
- Modify: `src/features/attempts/components/AttemptView.test.tsx:21-33`
- Test: `src/features/attempts/lib/offline-answers.test.ts` (tạo mới), `src/features/attempts/components/AttemptView.test.tsx`, `src/app/api/attempts/[attemptId]/answers/route.test.ts`
- Modify: `package.json` (devDependency `fake-indexeddb`)

**Interfaces:**
- Produces: `reserveClientSeq(attemptId: string, floor: number): Promise<number>`; bỏ `nextClientSeq`.
- Produces: `SaveAnswerResult = { status: 'saved' } | { status: 'stale'; currentOptionIds: string[] } | { status: 'terminal' } | { status: 'invalid' } | { status: 'not-found' }`.
- Produces: `ActionState` thêm `stale?: boolean; currentOptionIds?: string[]`.
- Consumes: bản ghi `attempt-state` có dạng `{ attemptId, currentQuestionIndex, lastClientSeq }`.

- [ ] **Bước 1: Cài `fake-indexeddb` và viết test đỏ cho bộ đếm**

```bash
npm i -D fake-indexeddb@^6
```

```ts
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { cacheAttempt, reserveClientSeq, saveCurrentQuestionIndex } from './offline-answers';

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
it('trả currentOptionIds khi server đã có bản mới hơn', async () => {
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

- [ ] **Bước 8: Đổi hợp đồng `saveAnswer` và các nơi gọi**

`saveAnswer` trả object theo interface ở trên; khi `existing.clientSeq > clientSeq` trả
`{ status: 'stale', currentOptionIds: existing.selectedOptionIds }` (select thêm
`selectedOptionIds`). `route.ts` map sang body; `saveAnswerAction` trả
`{ ok: false, stale: true, currentOptionIds, message: 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.', fieldErrors: {} }`.
`AttemptView`: `toggleOption` gọi `reserveClientSeq(attempt.id, attempt.lastClientSeq)` rồi
`persist(question.id, next, seq)`; nhánh `stale` (flush và persist) áp `currentOptionIds` vào
`answers`, đặt `savedByQuestion[questionId] = true`, xóa hàng đợi (Task 3 thay bằng kiểm tra seq),
hiện `state.message`.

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
- Consumes: không đổi.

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
- Modify: `src/features/attempts/lib/attempt-service.ts:187-204,286-350`
- Modify: `src/features/attempts/queries.ts:93-99,147-153` (dùng `ATTEMPT_SERIALIZABLE_OPTIONS`)
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`

**Interfaces:**
- Consumes: `clock` từ Task 4.
- Produces: `finalizeAttempt` giữ nguyên chữ ký, nhưng thứ tự bên trong là khóa → đọc → chấm → ghi.

- [ ] **Bước 1: Viết test đỏ tất định**

```ts
it('không bỏ sót đáp án đã commit trước khi lượt bị chốt', async () => {
  // attempt expiresAt = T; câu 1 đúng, 5 điểm
  let release!: () => void;
  const locked = new Promise<void>((resolve) => (release = resolve));
  let seen!: () => void;
  const ready = new Promise<void>((resolve) => (seen = resolve));

  const save = getPrisma().$transaction(async (tx) => {
    await tx.attempt.updateMany({ where: { id: attemptId, status: 'IN_PROGRESS' }, data: { updatedAt: new Date() } });
    seen();
    await locked; // giữ khóa hàng trong lúc test bắt đầu chốt
    await tx.attemptAnswer.create({ data: { attemptId, attemptQuestionId, selectedOptionIds: [correctId], savedAt: new Date(T - 1000) } });
  });

  await ready;
  const expire = expireDueAttemptsForStudent(studentId, () => new Date(T + 1000));
  await new Promise((r) => setTimeout(r, 200)); // expire đã chờ khóa
  release();
  await Promise.all([save, expire]);

  const attempt = await getPrisma().attempt.findUnique({ where: { id: attemptId }, select: { score: true, status: true } });
  expect(attempt).toEqual({ score: 5, status: 'EXPIRED' });
});
```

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

Bỏ nhánh "nếu `attempt.status !== 'IN_PROGRESS'` trả ngay" ở đầu (đã được nhánh `lock.count` thay).
Đổi `expireDueAttempts` và hai chỗ gọi trong `queries.ts` sang `ATTEMPT_SERIALIZABLE_OPTIONS`.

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
chèn `hiddenFromStudents` vào câu INSERT `"Exam"`.
`smoke-perf.ts`: `const password = randomBytes(24).toString('base64url');` rồi truyền
`{ tag: smokeTag, password, hashRounds: 12, hiddenFromStudents: true }`; đăng nhập bằng `password`
(thay `PASSWORD`). `smoke-lib.ts`: thêm `deleteSmokeRowsByTag` xóa trong một transaction các hàng
`Attempt`, `Exam`, `Question`, `User`, `LoginAttempt` có id/username chứa tag (`strpos(id, $1) > 0`).
`smoke-cleanup.ts`: nếu không có manifest thì dùng `process.env.SMOKE_TAG` để gọi hàm trên.
`deploy.yml`: bỏ `continue-on-error: true`, thêm `SMOKE_TAG: ${{ github.run_id }}-${{ github.run_attempt }}`
vào env bước cleanup.

- [ ] **Bước 5: Kiểm tra migration và seed cục bộ**

```bash
npm run db:migrate:dev
npx vitest run --project integration src/features/attempts/queries.integration.test.ts
```
Expected: PASS. Không unit test `deleteSmokeRowsByTag` (cần DB thật); bằng chứng là bước 6 chạy
smoke cục bộ rồi đếm hàng còn lại.

- [ ] **Bước 6: Chạy smoke cục bộ để chứng minh không dùng mật khẩu trong repo**

```bash
npm run dev          # cửa sổ khác
SMOKE_TAG=local-verify npm run smoke:perf
npm run smoke:cleanup
```
Expected: smoke xanh; sau cleanup, `SELECT count(*) FROM "Exam" WHERE title LIKE 'Đề smoke%'` trả 0.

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

- [ ] **Bước 1: Viết test đỏ**

```ts
it.each([
  ['Database schema is up to date!', 0, 'up-to-date'],
  ['Following migration have not yet been applied:\n2026_x', 1, 'pending'],
  ['Error: P1001: Can\'t reach database server', 1, 'error'],
  ['', 1, 'error'],
])('phân loại output: %s', (output, code, expected) => {
  if (expected === 'error') expect(() => classifyMigrateStatus(output, code)).toThrow();
  else expect(classifyMigrateStatus(output, code)).toBe(expected);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit scripts/migrate-status.test.ts`
Expected: FAIL, module không tồn tại.

```bash
git add scripts/migrate-status.test.ts
git commit -m "test(deploy): prove migrate status check fails closed"
```

- [ ] **Bước 3: Viết script và sửa workflow**

`classifyMigrateStatus`: chỉ trả `up-to-date` khi output chứa `Database schema is up to date!` và
exit code 0; trả `pending` khi output khớp `/not yet been applied|Following migration/i`; còn lại ném.
Workflow: thay bước hiện tại bằng `npx tsx scripts/migrate-status.ts`, giữ `id: status` và
`pending` output; bỏ `|| true`.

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

### Task 14: C2, C6 — Secret mẫu dùng được và `DIRECT_URL` có tác dụng

**Files:**
- Modify: `.env.example:2`
- Modify: `README.md` (mục setup)
- Modify: `prisma.config.ts`
- Test: `src/features/auth/env-example.test.ts` (tạo mới)

**Interfaces:**
- Produces: `prisma.config.ts` dùng `process.env.DIRECT_URL ?? process.env.DATABASE_URL`, ném lỗi rõ nếu cả hai thiếu.

- [ ] **Bước 1: Viết test đỏ**

```ts
it('AUTH_SECRET mẫu dài ít nhất 32 byte', () => {
  const line = readFileSync('.env.example', 'utf8').split('\n').find((row) => row.startsWith('AUTH_SECRET='));
  const value = line!.slice('AUTH_SECRET='.length).replace(/^"|"$/g, '');
  expect(new TextEncoder().encode(value).byteLength).toBeGreaterThanOrEqual(32);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit src/features/auth/env-example.test.ts`
Expected: FAIL (22 byte).

- [ ] **Bước 3: Sửa `.env.example` và README**

Giá trị mẫu: `AUTH_SECRET="dev-only-secret-change-me-0123456789abcdef"` (42 byte).
README thêm một dòng dưới bước `cp .env.example .env`: tạo secret thật bằng
`openssl rand -base64 32` và dán vào `.env`.

- [ ] **Bước 4: Sửa `prisma.config.ts`**

```ts
const migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!migrationUrl) throw new Error('Thiếu DIRECT_URL hoặc DATABASE_URL cho Prisma CLI');
export default defineConfig({ ..., datasource: { url: migrationUrl } });
```

Kiểm chứng: `DIRECT_URL=<url> npx prisma migrate status` chạy được; `npx prisma migrate status`
không có `DIRECT_URL` vẫn chạy bằng `DATABASE_URL`.

- [ ] **Bước 5: Commit, mở PR**

PR title: `fix(config): make the sample secret valid and route migrations through DIRECT_URL`.

---

### Task 15: C3, C4 — Đăng xuất thu hồi token; không dùng chung `Response`

**Files:**
- Modify: `src/features/auth/actions.ts:71-74`
- Modify: `src/app/api/attempts/[attemptId]/answers/route.ts:5,20,42`
- Modify: `src/app/api/attempts/[attemptId]/clock/route.ts:4,13,19`
- Test: `src/features/auth/actions.integration.test.ts`, `src/app/api/attempts/[attemptId]/answers/route.test.ts`, `src/app/api/attempts/[attemptId]/clock/route.test.ts`

**Interfaces:**
- Produces: `logoutAction()` tăng `User.sessionVersion` của người đang đăng nhập trước khi xóa cookie.
- Produces: `notFoundResponse(): Response` tạo `new Response(null, { status: 404 })` mỗi lần gọi.

- [ ] **Bước 1: Viết test đỏ**

```ts
it('đăng xuất tăng sessionVersion để token cũ không dùng lại được', async () => {
  // tạo user sessionVersion 0; mock getSession trả { id }
  await logoutAction();
  const user = await prisma.user.findUnique({ where: { id }, select: { sessionVersion: true } });
  expect(user?.sessionVersion).toBe(1);
});

it('hai request 404 trả hai đối tượng Response khác nhau', async () => {
  const first = await POST(request, context);
  const second = await POST(request, context);
  expect(first).not.toBe(second);
  expect(first.status).toBe(404);
});
```

- [ ] **Bước 2: Chạy, xác nhận đỏ; commit test đỏ**

Run: `npx vitest run --project unit "src/app/api/attempts/[attemptId]/answers/route.test.ts" && npx vitest run --project integration src/features/auth/actions.integration.test.ts`
Expected: FAIL cả hai.

- [ ] **Bước 3: Cài đặt**

`logoutAction`:

```ts
const session = await getSession();
if (session) {
  await getPrisma().user.update({ where: { id: session.id }, data: { sessionVersion: { increment: 1 } } });
}
await deleteSession();
```

(`getSession` lấy từ `./session`; thêm vào mock của test hiện có.)

Hai route: bỏ hằng `NOT_FOUND`, thêm `function notFoundResponse() { return new Response(null, { status: 404 }); }`
và thay ba chỗ trả về.

- [ ] **Bước 4: Chạy test và bộ kiểm tra, commit, mở PR**

PR title: `fix(auth): revoke sessions on logout and never reuse a Response object`.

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

### Task 17: D2 — Tài liệu branch protection khớp API thực tế

**Files:**
- Modify: `docs/DEPLOY.md:94-96`
- Modify: `docs/HANDOVER.md:77`

**Interfaces:** không có.

- [ ] **Bước 1: Chụp lại cấu hình thật**

```bash
gh api repos/khanhtung2410/test-site/branches/main/protection
```

Kết quả tại 2026-12-09: `required_approving_review_count: 0`, `dismiss_stale_reviews: true`,
`enforce_admins.enabled: true`, `strict: true`, `contexts: [static, test, build, e2e]`,
`required_conversation_resolution.enabled: true`, `allow_force_pushes.enabled: false`.

- [ ] **Bước 2: Sửa tài liệu cho đúng**

`DEPLOY.md` mục 4: bỏ "1 approval", ghi `0 approval` và dán output rút gọn kèm ngày. Sửa mục
ngoại lệ: các PR #15–#53 merge được **vì cấu hình không yêu cầu approval**, không phải vì bypass;
`enforce_admins=true` vẫn đúng và không có nghĩa là có review. Giữ đoạn #7–#14 (merge trước khi
bật protection) kèm ngày.
`HANDOVER.md:77`: cùng nội dung, một dòng, có ngày kiểm tra.

- [ ] **Bước 3: Commit, mở PR**

PR title: `docs: record the real branch protection (zero required approvals)`.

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

`HANDOVER.md` mục đầu: trạng thái hiện tại (sản phẩm chạy được, production `/api/health` ok, Mốc 1
đạt ngày 2026-12-09 theo checklist đợt 3), link checklist nguồn. Các file khác thay khối trạng thái
bằng một câu link về `HANDOVER.md`, không lặp chi tiết.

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

Ghi vào file review: lỗi ở test nào, thông điệp, nguyên nhân (banner offline xuất hiện trước khi
giao dịch IndexedDB commit — đã sửa bằng poll trong PR #53), commit sửa, và bằng chứng ổn định
(10 run gần nhất trên `main`).

- [ ] **Bước 2: Xử lý PR Dependabot theo nhóm**

```bash
gh pr checks 30; gh pr checks 31; gh pr checks 32; gh pr checks 33; gh pr checks 52
```

Quy tắc: PR xanh và cần cho hạ tầng thì merge theo thứ tự `download-artifact` → `upload-artifact`,
rồi `checkout`/`setup-node`; PR đỏ thì đọc log và đóng kèm lý do. Không merge lẻ từng bump khi
cùng một nhóm cần đi cùng nhau.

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
cp .env.example .env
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

Bốn tình huống: làm bài bình thường; tải lại giữa chừng; mất mạng rồi có lại; hết giờ; cộng nộp ở
hai tab. Lưu link video trong `HANDOVER.md`.

- [ ] **Bước 5: Dọn dữ liệu thử production**

Dùng một script đã review (hoặc SQL đã ghi trong `HUONG_DAN_VAN_HANH.md`) để xóa attempt/đề demo
sau khi quay video; chạy `npm run smoke:cleanup` để chắc không còn hàng smoke. Chụp lại
`SELECT count(*)` trước/sau.

- [ ] **Bước 6: Cập nhật `HANDOVER.md` và mở PR cuối**

Nội dung: việc tồn đọng (các mục C đã làm, mục nào còn), đề xuất phiên bản sau, rủi ro còn lại,
bảng run CI/deploy xanh mới nhất.

PR title: `docs: record Milestone 3 acceptance evidence and remaining work`.
