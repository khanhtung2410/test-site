# Code review - A2/B1 va A3/A4 (2026-12-21)

- **Skill:** receiving-code-review
- **Pham vi:** finding A3/A4 saveExamAction race (closesAt/doc ngoai transaction/Serializable/live IN_PROGRESS) va finding A2/B1 test dong thoi submit/het han/start.
- **Base:** 238171d | **Head:** 238171d (chua commit; thay doi sua finding dang o working tree theo yeu cau khong tu commit)
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-21 - Sua A2/B1 va A3/A4 theo finding review`.

## Phuong phap

- Da load skill `receiving-code-review` (bare id) va ap dung TDD/mutation proof cho test.
- Doc lai source that: `src/features/exams/actions.ts`, `src/features/exams/actions.integration.test.ts`, `src/features/attempts/lib/attempt-service.ts`, `src/features/attempts/lib/attempt-retry.test.ts`, `src/features/attempts/lib/attempt-service.integration.test.ts`, `src/features/attempts/actions.ts`.
- Test dong thoi dung barrier/spy deterministic (khong sleep). Chay focused B1 3 lan; mutation proof tam thoi; full suite + e2e.

## Phat hien va quyet dinh

| # | Muc do . file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| A3-A4 | Important . `src/features/exams/actions.ts:69-153` | `extendClose` tinh tu `existingExam.closesAt` doc ngoai transaction; transaction khong Serializable. Hai request dong thoi (rut ngan + gia han) co the de closesAt cu thang; dong thoi block gia han khi `closesAt` qua han nhung luot IN_PROGRESS con `expiresAt` tuong lai. Test moi: spy inject rut ngan truoc transaction va barrier 2 transaction dong thoi. | **Accepted (sua trong working tree, chua commit tren `fix/b3-allowed-side-effects`)** |
| A2-B1 | Important . `src/features/attempts/lib/attempt-service.integration.test.ts:788-927` | Test dong thoi goi `submitAttempt` service thay vi `submitAttemptAction`; ca submit+het han dat clock sau han nen ca hai EXPIRED, khong assert 1 `submittedAt`; test "song song" start thuc te tuan tu. | **Accepted (sua trong working tree, chua commit tren `fix/b3-allowed-side-effects`)** |
| A3-A4-support | Important . `src/features/attempts/lib/attempt-service.ts:52-74` | `runSerializable` bo sot Prisma P2010 adapter conflict (`originalCode=40001`, `kind=TransactionWriteConflict`) nam trong `meta.driverAdapterError`; test dong thoi A3/A4 fail `P2010`. | **Accepted (sua trong working tree, chua commit tren `fix/b3-allowed-side-effects`)** |

## Khong danh gia

- Khong review toan bo exam/attempt module ngoai cac finding tren.
- Khong danh gia UX/copy.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| A3/A4 transaction khoa Exam va tinh extendClose tu locked row | `actions.integration.test.ts` test A3/A4 (inject + barrier) + mutation fail truoc sua | pass (3x focused truoc do trong phien) |
| A3/A4 Serializable retry nhan P2010 40001 adapter | `attempt-retry.test.ts` + test dong thoi A3/A4 | pass |
| B1 test submit dong thoi goi submitAttemptAction that | `attempt-service.integration.test.ts` hai lan nop song song (Promise.all + session fixture) | pass (3x) |
| B1 submit+het han truoc han, SUBMITTED thang, dung 1 submittedAt | test nop truoc han va job het han du dieu kien (clock sau han + barrier) | pass (3x) |
| B1 mutation proof | tam sua `submitAttemptAction` tra `attempt.status` -> 2 test fail EXIT=1, revert pass | pass |
| Full checks | lint/typecheck/test/format:check/check:language/build/test:e2e | pass (EXIT=0) |

## Output kiem chung

### Focused B1 (3 lan)

```text
$ node node_modules/vitest/vitest.mjs run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t nop --reporter=verbose

 RUN  v5.1.2 D:/thuc tap/test-site

 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > allows start when exam is open
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > rejects hidden exam even if student knows id (A6)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > HARD_CLOSE: expiresAt capped at windowClosesAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > resumes an existing active attempt when one already exists
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > bat dau lai khi da co luot active tra ve cung luot (khong tao them)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > exam edit after start does not change attempt window/expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > expired attempt gets submittedAt == expiresAt after finalizeAttempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > expires IN_PROGRESS attempts where expiresAt <= now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > does not expire IN_PROGRESS attempts where expiresAt > now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > late submit finalizes as EXPIRED with submittedAt == expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > expireDueAttemptsForStudent scores saved answers
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > startAttempt creates snapshot rows and scoring ignores later direct question edits (K5 SQL baseline)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > parallel starts keep exactly one active attempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > K6: hai luot khac nhau co thu tu theo seed, reload giu nguyen
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > hai lan nop song song qua action cho dung mot diem va mot submittedAt 338ms
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt 117ms
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > retry sau xung đột Serializable phải tính lại thời gian
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > expire waits for a save holding the row lock and scores the answer just written
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > scores an answer saved before expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > does not score an answer saved exactly at expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > rejects a save whose clock equals expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả terminal và không ghi đáp án khi đã quá expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bỏ qua clientSeq cũ trong cùng clientId và giữ đáp án mới hơn
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq nhỏ hơn bị coi là cũ và không ghi đè
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq lớn hơn vẫn được ghi
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > cùng clientId và cùng clientSeq: lượt sau vẫn thắng (idempotent)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bản ghi cũ clientId rỗng vẫn so clientSeq trên mọi clientId
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả invalid khi chọn đáp án không thuộc câu hỏi

 Test Files  1 passed (1)
      Tests  2 passed | 26 skipped (28)
   Start at  10:26:52
   Duration  2.02s (tests 40%, setup 32%, import 23%, transform 4%)



EXIT=0

$ node node_modules/vitest/vitest.mjs run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t nop --reporter=verbose

 RUN  v5.1.2 D:/thuc tap/test-site

 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > allows start when exam is open
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > rejects hidden exam even if student knows id (A6)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > HARD_CLOSE: expiresAt capped at windowClosesAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > resumes an existing active attempt when one already exists
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > bat dau lai khi da co luot active tra ve cung luot (khong tao them)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > exam edit after start does not change attempt window/expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > expired attempt gets submittedAt == expiresAt after finalizeAttempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > expires IN_PROGRESS attempts where expiresAt <= now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > does not expire IN_PROGRESS attempts where expiresAt > now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > late submit finalizes as EXPIRED with submittedAt == expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > expireDueAttemptsForStudent scores saved answers
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > startAttempt creates snapshot rows and scoring ignores later direct question edits (K5 SQL baseline)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > parallel starts keep exactly one active attempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > K6: hai luot khac nhau co thu tu theo seed, reload giu nguyen
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > hai lan nop song song qua action cho dung mot diem va mot submittedAt 328ms
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt 129ms
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > retry sau xung đột Serializable phải tính lại thời gian
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > expire waits for a save holding the row lock and scores the answer just written
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > scores an answer saved before expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > does not score an answer saved exactly at expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > rejects a save whose clock equals expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả terminal và không ghi đáp án khi đã quá expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bỏ qua clientSeq cũ trong cùng clientId và giữ đáp án mới hơn
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq nhỏ hơn bị coi là cũ và không ghi đè
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq lớn hơn vẫn được ghi
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > cùng clientId và cùng clientSeq: lượt sau vẫn thắng (idempotent)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bản ghi cũ clientId rỗng vẫn so clientSeq trên mọi clientId
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả invalid khi chọn đáp án không thuộc câu hỏi

 Test Files  1 passed (1)
      Tests  2 passed | 26 skipped (28)
   Start at  10:26:55
   Duration  1.93s (tests 43%, setup 28%, import 22%, transform 6%)



EXIT=0

$ node node_modules/vitest/vitest.mjs run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t nop --reporter=verbose

 RUN  v5.1.2 D:/thuc tap/test-site

 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > allows start when exam is open
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > rejects hidden exam even if student knows id (A6)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > HARD_CLOSE: expiresAt capped at windowClosesAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > resumes an existing active attempt when one already exists
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > bat dau lai khi da co luot active tra ve cung luot (khong tao them)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > exam edit after start does not change attempt window/expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > startAttempt > expired attempt gets submittedAt == expiresAt after finalizeAttempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > expires IN_PROGRESS attempts where expiresAt <= now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > expireDueAttemptsForStudent > does not expire IN_PROGRESS attempts where expiresAt > now
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > late submit finalizes as EXPIRED with submittedAt == expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > expireDueAttemptsForStudent scores saved answers
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > startAttempt creates snapshot rows and scoring ignores later direct question edits (K5 SQL baseline)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > parallel starts keep exactly one active attempt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > K6: hai luot khac nhau co thu tu theo seed, reload giu nguyen
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > hai lan nop song song qua action cho dung mot diem va mot submittedAt 310ms
 ✓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt 108ms
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > retry sau xung đột Serializable phải tính lại thời gian
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > expire waits for a save holding the row lock and scores the answer just written
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > scores an answer saved before expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > does not score an answer saved exactly at expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > rejects a save whose clock equals expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả terminal và không ghi đáp án khi đã quá expiresAt
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bỏ qua clientSeq cũ trong cùng clientId và giữ đáp án mới hơn
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq nhỏ hơn bị coi là cũ và không ghi đè
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > khác clientId: clientSeq lớn hơn vẫn được ghi
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > cùng clientId và cùng clientSeq: lượt sau vẫn thắng (idempotent)
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > bản ghi cũ clientId rỗng vẫn so clientSeq trên mọi clientId
 ↓ |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > saveAnswer (K2, K4) > trả invalid khi chọn đáp án không thuộc câu hỏi

 Test Files  1 passed (1)
      Tests  2 passed | 26 skipped (28)
   Start at  10:26:58
   Duration  1.95s (tests 45%, setup 28%, import 22%, transform 5%)



EXIT=0
```

### Mutation proof B1 (do co chu dich)

```text
$ node node_modules/vitest/vitest.mjs run --project integration src/features/attempts/lib/attempt-service.integration.test.ts -t nop

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/attempts/lib/attempt-service.integration.test.ts (28 tests | 2 failed | 26 skipped) 668ms
   ❯ attempt service start/expire with DB clock (K2,K3,K5,K6) (28)
     ❯ late submit, expiry scoring and snapshot (C3, I3, K5) (7)
       × hai lan nop song song qua action cho dung mot diem va mot submittedAt 288ms
       × nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt 117ms

 Test Files  1 failed (1)
      Tests  2 failed | 26 skipped (28)
   Start at  10:27:19
   Duration  2.05s (tests 39%, setup 28%, import 21%, transform 11%, worker 1%)



⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > hai lan nop song song qua action cho dung mot diem va mot submittedAt
AssertionError: expected 'IN_PROGRESS' to be 'SUBMITTED' // Object.is equality

Expected: "SUBMITTED"
Received: "IN_PROGRESS"

 ❯ src/features/attempts/lib/attempt-service.integration.test.ts:834:31
    832|         expect(result).toMatchObject({ ok: true, terminal: true });
    833|       }
    834|       expect(attempt?.status).toBe('SUBMITTED');
       |                               ^
    835|       expect(attempt?.score).toBe(5);
    836|       expect(attempt?.submittedAt).toBeInstanceOf(Date);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |integration| src/features/attempts/lib/attempt-service.integration.test.ts > attempt service start/expire with DB clock (K2,K3,K5,K6) > late submit, expiry scoring and snapshot (C3, I3, K5) > nop truoc han va job het han du dieu kien van giu SUBMITTED va mot submittedAt
AssertionError: expected 2 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 2

 ❯ src/features/attempts/lib/attempt-service.integration.test.ts:915:30
    913|
    914|         expect(result).toMatchObject({ ok: true, terminal: true });
    915|         expect(expiredCount).toBe(0);
       |                              ^
    916|         expect(finals).toBe(1);
    917|         expect(attempt?.status).toBe('SUBMITTED');

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


EXIT=1
```

### Full integration attempt-service file

```text
$ node node_modules/vitest/vitest.mjs run --project integration src/features/attempts/lib/attempt-service.integration.test.ts

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  28 passed (28)
   Start at  10:28:17
   Duration  3.82s (tests 66%, setup 13%, import 11%, transform 10%)



EXIT=0
```

### Full checks (lint/typecheck/test/format/check:language/build)

```text
$ npm run lint

> test-site@0.1.0 lint
> eslint



EXIT=0

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully


EXIT=0

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  67 passed (67)
      Tests  521 passed (521)
   Start at  10:30:46
   Duration  54.63s (setup 37%, tests 28%, environment 24%, import 8%, transform 2%, worker 1%)



EXIT=0

$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!


EXIT=0

$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.


EXIT=0

$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 379ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 70ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 2.6s
  Running TypeScript ...
  Finished TypeScript in 6.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1787ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ (dynamic) /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ (dynamic) /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ (dynamic) /api/attempts/[attemptId]/answers
├ (dynamic) /api/attempts/[attemptId]/clock
├ (dynamic) /api/auth/logout
├ (dynamic) /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ (dynamic) /exams
├ ○ /login
├ (dynamic) /results
├ (dynamic) /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ (dynamic) /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ (dynamic) /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ (dynamic) /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
(dynamic)  (Dynamic)            server-rendered on demand


Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0
```

### E2E

```text
$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 98 tests using 4 workers

  ✓   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (7.4s)
  ✓   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (10.4s)
  ✓   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (10.6s)
  ✓   4 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (17.5s)
  ✓   6 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (11.9s)
  ✓   5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giáo viên gán đề cho lớp, chỉ thành viên thấy và bắt đầu được (15.8s)
  ✓   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (16.6s)
  ✓  11 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.6s)
  ✓  10 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.7s)
  ✓   8 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (11.5s)
  ✓  12 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (3.9s)
  ✓  14 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.0s)
  ✓  13 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.5s)
  ✓  17 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (2.8s)
  ✓  15 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (3.7s)
  ✓  16 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.3s)
  ✓   9 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (15.1s)
  ✓  19 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (3.3s)
  ✓  18 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.9s)
  ✓  20 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.6s)
  ✓  21 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.1s)
  ✓  24 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.8s)
  ✓  23 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.2s)
  ✓  22 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.8s)
  ✓  25 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.1s)
  ✓  26 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.6s)
  ✓  28 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (3.8s)
  ✓  27 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.7s)
  ✓  29 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (4.4s)
  ✓  30 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.4s)
  ✓  32 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.5s)
  ✓  31 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.6s)
  ✓  33 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.4s)
  ✓  34 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.1s)
  ✓  35 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.4s)
  ✓  36 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.3s)
  ✓  37 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.6s)
  ✓  39 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.1s)
  ✓  38 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.5s)
  ✓  42 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (2.9s)
  ✓  43 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.2s)
  ✓  40 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (6.5s)
  ✓  41 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (7.0s)
  ✓  45 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.2s)
  ✓  46 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (6.5s)
  ✓  48 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.0s)
  ✓  44 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (9.2s)
  ✓  47 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.3s)
  ✓  49 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.1s)
  ✓  51 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (2.8s)
  ✓  50 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (5.8s)
  ✓  53 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (5.2s)
  ✓  52 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (13.7s)
  ✓  56 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (7.8s)
  ✓  54 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giáo viên gán đề cho lớp, chỉ thành viên thấy và bắt đầu được (11.3s)
  ✓  59 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (3.0s)
  ✓  60 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.0s)
  ✓  55 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (13.2s)
  ✓  61 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (3.8s)
  ✓  57 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (8.3s)
  ✓  62 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (3.7s)
  ✓  63 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (2.9s)
  ✓  64 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (3.1s)
  ✓  65 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.0s)
  ✓  58 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (12.9s)
  ✓  66 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.0s)
  ✓  68 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (3.0s)
  ✓  67 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.6s)
  ✓  70 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.5s)
  ✓  69 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.8s)
  ✓  72 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (2.9s)
  ✓  71 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.7s)
  ✓  73 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.4s)
  ✓  74 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.6s)
  ✓  75 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.7s)
  ✓  77 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (3.1s)
  ✓  76 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.7s)
  ✓  78 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (4.0s)
  ✓  79 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.4s)
  ✓  80 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.6s)
  ✓  81 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.5s)
  ✓  82 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.7s)
  ✓  83 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.1s)
  ✓  84 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.4s)
  ✓  86 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.1s)
  ✓  85 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (3.5s)
  ✓  87 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (3.2s)
  ✓  88 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.6s)
  ✓  91 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (3.2s)
  ✓  89 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (5.6s)
  ✓  92 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.7s)
  ✓  90 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (6.3s)
  ✓  94 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.2s)
  ✓  95 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (4.3s)
  ✓  97 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.6s)
  ✓  93 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (7.3s)
  ✓  96 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (6.5s)
  ✓  98 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.7s)

  98 passed (2.3m)

[WebServer] (node:12976) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:17344) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:20220) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16380) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13956) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11772) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16396) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10296) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13068) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

EXIT=0
```

## Gioi han

- Working tree chua duoc commit theo yeu cau he thong "Never commit changes unless the user explicitly asks you to"; AGENTS.md yeu cau tao nhanh/PR/commit, can user xac nhan buoc nay.
- Chua chay clean-state `rm -rf .next && npm ci` trong luot ket thuc nay; da chay full check suite + e2e tren workspace hien tai va ghi EXIT=0.
- Khong mo PR/review-only PR.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-21 - Sua A2/B1 va A3/A4 theo finding review`.
