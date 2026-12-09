# Thiết kế: xử lý checklist đợt 3 (K1, K2, K4, bảo mật, quy trình)

**Ngày:** 2026-12-09
**Base:** checklist `main` tại `e148058` (PR #15–#53); verified revise trên latest `origin/main`
`dcb0753` (PR #55 đã merge A1 `revealAt` core); verify Task0 lại trước mỗi PR.
**Nguồn yêu cầu:** `checklist-dot-3 (2).html` do mentor gửi + review reconciliation chủ dự án
**Trạng thái:** revised; chờ chủ dự án duyệt + các blocked decisions C3/D2; PR #54 chưa merge.

## 1. Ý định và lý do

Checklist đợt 3 chấm repo ở trạng thái "With fixes": 7 lỗi đúng/sai trong code (A1–A7), 6 test
chưa chứng minh điều mình tuyên bố (B1–B6), 6 điểm bảo mật/cấu hình (C1–C6) và các vấn đề quy
trình/tài liệu (D1–D6). Mục tiêu của đợt này là đưa từng mục về trạng thái có bằng chứng: test
đỏ trước, sửa tối thiểu, PR nhỏ, output đầy đủ.

Toàn bộ A1–A7 đã được đối chiếu lại với code tại `e148058` và đều tái hiện được bằng đọc mã
(xem bảng dưới). Không có mục nào của checklist là báo động giả.

| Mã | Kết luận khi đọc code | Bằng chứng |
|---|---|---|
| A1 | Đúng | `queries.ts:164` dùng `attempt.exam.closesAt` sống; `exams/actions.ts:63-73` sửa được khung giờ bất kỳ lúc nào |
| A2 | Đúng | `offline-answers.ts:27-37` giữ bộ đếm trong biến module; `AttemptView.tsx:131-136` và `actions.ts:99` coi `stale` là đã lưu |
| A3 | Đúng | `offline-answers.ts:182-184` xóa theo khóa, bỏ qua `clientSeq` |
| A4 | Đúng | `actions.ts:88`, `answers/route.ts:40` truyền `now` vào; `attempt-service.ts:231` dùng lại qua các lần retry |
| A5 | Đúng | `attempt-service.ts:194-203` chốt bằng `ATTEMPT_TRANSACTION_OPTIONS` (Read Committed); `finalizeAttempt` đọc answers trước khi khóa hàng |
| A6 | Đúng | `smoke-perf.ts:16` và `attempt-fixture.ts:4` hard-code `Demo@12345`; `deploy.yml:254-256` có `continue-on-error`; `listStudentExams` không lọc |
| A7 | Đúng | `deploy.yml:100-106` dùng `migrate status ... || true` rồi grep chuỗi |
| B1–B6 | Đúng | `attempt-service.integration.test.ts:274,295,500,552,603`; `score-attempt.test.ts:12-18`; `answers/route.test.ts`, `clock/route.test.ts` |
| C1 | Đúng | `auth/actions.ts:39-64` đếm trước, bcrypt sau, ghi bản ghi sau cùng |
| C2 | Đúng | `.env.example:2` dài 22 byte, `session.ts:19` đòi >= 32 byte |
| C3 | Đúng | `auth/actions.ts:71-74` chỉ xóa cookie |
| C4 | Đúng | `answers/route.ts:5`, `clock/route.ts:4` dùng chung một `Response` |
| C5 | Đúng | `src/features/{auth,exams}/mocks/` chỉ được chính test của nó import |
| C6 | Đúng | `prisma.config.ts:7` chỉ đọc `DATABASE_URL` |
| D2 | Đúng, và nặng hơn tài liệu | `gh api .../branches/main/protection` trả `required_approving_review_count: 0`, `enforce_admins: true`, `strict: true`, contexts `static,test,build,e2e` |
| D3 | Đúng | `README.md:7`, `SPEC.md:3,85,236`, `REQUIREMENTS.md:3,105`, `MOCKUPS.md:20`, `HANDOVER.md:4` mâu thuẫn nhau |

## 2. Mục tiêu

1. K1, K2, K4 không còn đường thua thiệt: không lộ đáp án khi giáo viên đổi giờ, không mất lựa
   chọn mới, không báo "Đã lưu" sai, không ghi điểm ngoài hạn.
2. Mọi invariant K1–K8 có test chứng minh đúng điều nó tuyên bố (B1–B6).
3. Bề mặt bảo mật/cấu hình đóng lại: rate limit không vượt được bằng request song song, secret
   mẫu dùng được, đăng xuất thu hồi token, deployment fail-closed khi migration không rõ trạng thái.
4. Tài liệu mô tả đúng trạng thái repo tại thời điểm merge, không mô tả quá khứ.
5. Giữ kỷ luật PR: một việc một PR, < 400 dòng không tính lockfile, commit test đỏ riêng.

## 3. Ngoài phạm vi

- Không thêm tính năng mới ngoài các sửa lỗi trên.
- Không đổi mô hình dữ liệu ngoài hai cột phục vụ A2/A6: `AttemptAnswer.clientId`, `Exam.hiddenFromStudents`
  (xem D-03-02, D-03-06). C3 nếu chọn per-session revocation chỉ được thêm migration khi chủ dự án duyệt C3.
- Không làm lại giao diện, không đổi copy ngoài chỗ cần cho A2 (trạng thái "Chưa lưu").
- Không xóa/khôi phục lịch sử PR #1–#53; D1 chỉ ghi nhận độ lệch và chặn tái diễn.
- Không tự đổi branch protection trên GitHub khi chưa có quyết định của chủ dự án (D2 chỉ sửa
  tài liệu cho khớp thực tế).

## 4. Ràng buộc

- Mọi thay đổi đi qua nhánh riêng, không commit lên `main`; mỗi PR tạo từ `origin/main` mới nhất.
- K2–K7 cần TDD: commit test đỏ trước, commit sửa sau.
- Bộ kiểm tra bắt buộc trước mỗi PR: `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run format:check`, `npm run build`, `npm run check:language`; thêm `npm run test:e2e`
  khi hành vi đổi. Output dán đầy đủ kèm `EXIT=`.
- Không dùng `prisma migrate reset`; test trên `exam_test` / `exam_e2e`.
- Không log mật khẩu, token, `AUTH_SECRET`, đáp án đúng.
- Chỉ chữ cái Việt/Anh trong file văn bản.

## 5. Quyết định thiết kế

### D-03-01 (A1) — Đáp án mở theo "không còn ai ghi được", không theo `closesAt` sống

**Các cách đã cân nhắc**

- (a) Chặn giáo viên sửa `opensAt/closesAt/durationMinutes` khi đề đã có lượt làm. Loại bỏ được
  đường lộ, nhưng lấy mất quyền sửa hợp lệ (gia hạn, đổi lịch) và không sửa được dữ liệu đã lỡ
  lệch.
- (b) Tính `revealAt = max(closesAt hiện tại, expiresAt lớn nhất của các lượt còn ghi được)`.
  Dùng dữ liệu snapshot đã có trên `Attempt`, không đổi quyền của giáo viên.
- (c) Chỉ dùng `attempt.windowClosesAt` của chính lượt đang xem. Không đủ: nếu giáo viên gia hạn
  sau khi lượt A bắt đầu, lượt B (bắt đầu sau) có hạn xa hơn, A vẫn lộ sớm.

**Chọn (b).** Lý do: mã hóa đúng câu "đáp án mở khi không còn ai có thể ghi", không cần migration,
không đổi hành vi giáo viên, và kiểm chứng được bằng một integration test gọi `saveExamAction` thật.

`revealAt` được tính trong `getStudentResult`:

```ts
const live = await getPrisma().attempt.aggregate({
  where: { examId: attempt.examId, status: 'IN_PROGRESS', expiresAt: { gt: now } },
  _max: { expiresAt: true },
});
const revealAt = new Date(
  Math.max(attempt.exam.closesAt.getTime(), live._max.expiresAt?.getTime() ?? 0),
);
```

Lọc `expiresAt > now` là có chủ ý: lượt đã quá hạn nhưng chưa được chốt thì không còn ghi được
(`saveAnswer` từ chối), nên không được phép giữ đáp án khóa thêm.

Hệ quả chấp nhận: giáo viên rút ngắn `closesAt` thì đáp án vẫn khóa tới hạn của lượt cuối cùng
đang làm. Đây là hành vi đúng, không phải hồi quy.

**A1 khi gia hạn (review reconciliation):** `revealAt` khi đóng K1 luôn tính từ `closesAt`; chỉ tính
`revealAt` sau khi shortening không đủ. Chọn mitigation `block-extend-after-reveal`: trong
`saveExamAction`, khi update `closesAt` sang muộn hơn `exam.closesAt`, trước khi `update`, tính
`revealAtTruocKhiSua` bằng `max(exam.closesAt, expiresAt lớn nhất của attempt IN_PROGRESS expiresAt > now)`.
Nếu `revealAtTruocKhiSua <= now`, từ chối thay đổi; không tạo lượt mới và không chia sẻ đáp án đã lộ
trong khoảng giữa reveal cũ và `closesAt` gia hạn. Không cần field mới vì không cho quay ngược
tình trạng đã lộ; nếu product chọn `answersRevealedAt`, cần migration + test riêng thay vì tự thêm.

Test bắt buộc: teacher cố gia hạn `closesAt` sau khi `revealAtTruocKhiSua <= now`; action không
thành công, `closesAt` trong DB không đổi, `startAttempt` không tạo lượt sau reveal cũ trước
`closesAt` gia hạn, kết quả đã lộ không lộ thêm khung chưa lộ. **Chỉ shortening không bị chặn
bởi check extend.**

### D-03-02 (A2, A3) — `clientSeq` + `clientId`, `stale` không phải "Đã lưu", không mất lựa chọn đa thiết bị

**Các cách đã cân nhắc**

- (a) Giữ bộ đếm module, chỉ nâng sàn khi render. Vẫn lùi sau reload và giữa hai tab.
- (b) Lưu bộ đếm theo `attemptId` trong `attempt-state` của IndexedDB, cấp số qua một transaction
  đọc-ghi. Hai tab cùng origin chia sẻ IndexedDB nên cùng một dãy số trong một browser profile.
  Riêng `clientSeq` không đủ cho hai thiết bị.
- (c) Chỉ dùng `clientSeq`, stale iff `existing.clientSeq > incoming.clientSeq`. **Loại** vì laptop
  `seq=7`, phone `seq=1` cho phone `stale`; client sẽ ghi đè lựa chọn mới nhất bằng bản server cũ.
  Review Focus #2 yêu cầu hai thiết bị.

**Chọn (b) + `clientId`.** `reserveClientSeq(attemptId, floor)` trả `max(floor, stored, fallback) + 1`
và ghi lại trong cùng transaction. Không tăng `databaseVersion` vì object store không đổi; chỉ thêm
trường `lastClientSeq` vào bản ghi state. `saveCurrentQuestionIndex` phải đọc-ghi để không xóa
trường này.

Thêm `clientId` random per browser profile, không phải user id. `clientId` lưu trong IndexedDB
(share hai tab cùng origin); private mode/quota/IDB error có fallback random trong memory, vẫn gửi
server. Incoming payload có `clientId` + `clientSeq`. Server check chính xác:

```ts
if (
  existing &&
  existing.clientId === incoming.clientId &&
  existing.clientSeq > incoming.clientSeq
) {
  return { status: 'stale', currentOptionIds: existing.selectedOptionIds };
}
```

Chỉ cùng `clientId` mới dùng `clientSeq` để phát hiện retry/đến muộn. **Khi `clientId` khác,
`clientSeq` không so sánh; latest arrival wins** theo thời điểm server nhận write. Không dùng
`savedAt`, không dùng counter toàn cục. Schema `AttemptAnswer` thêm `clientId String @default("")`;
migration riêng, không gộp vào `Exam.hiddenFromStudents`. Bản cũ `clientId=''` không chặn
incoming `clientId` ngẫu nhiên.

Với `stale` (chỉ phát sinh trong cùng `clientId`, khi `existing.clientSeq > incoming.clientSeq`):
server trả kèm `currentOptionIds` của bản ghi đang thắng. Client áp dụng giá trị server trừ khi
một thao tác cục bộ cùng `clientId` có `clientSeq` lớn hơn đã phát sinh; đánh dấu trạng thái theo
bản đang thắng; chỉ xóa hàng đợi nếu `clientSeq` khớp và không có bản mới hơn. UI không còn hiện
"Đã lưu" cho một lựa chọn bị bỏ. A3 dùng `removeQueuedAnswerIfSeq`, không xóa `removeQueuedAnswer`
không kiểm tra `clientSeq`.

**Đã cân nhắc và loại:** cho client tải lại trang khi `stale` — mất các đáp án đang chờ chưa gửi,
trái K4. **K4 × hai thiết bị:** laptop `clientId=L`, `seq=7`; phone `clientId=P`, `seq=1`; phone
sau đó `accepted` làm latest arrival, không `stale`. Review Focus #2 đúng.

### D-03-03 (A3) — Xóa hàng đợi theo `clientSeq`, không theo khóa

`removeQueuedAnswer(attemptId, questionId)` thay bằng
`removeQueuedAnswerIfSeq(attemptId, questionId, clientSeq)` trong một transaction readwrite của
store `answers`: chỉ xóa khi bản ghi hiện tại có đúng `clientSeq` vừa được xác nhận.

### D-03-04 (A4) — Thời gian lấy bên trong transaction bằng clock

`saveAnswer`, `startAttempt`, `expireDueAttempts` nhận `clock?: () => Date` (mặc định
`() => new Date()`) và gọi `clock()` ở đầu callback transaction. Retry của `runSerializable` vì
thế tính lại thời điểm, không dùng lại mốc cũ. Test truyền `clock: () => new Date('...')` để giữ
tính xác định.

### D-03-05 (A5) — Khóa hàng attempt trước khi đọc answers, lock-first Read Committed

`finalizeAttempt` bắt đầu bằng `updateMany({ where: { id, status: 'IN_PROGRESS' }, data: { updatedAt: now } })`.
Lệnh UPDATE chiếm khóa hàng; một `saveAnswer` đồng thời đang giữ khóa sẽ làm lệnh này chờ, và sau
khi save commit thì `finalize` đọc được đáp án đó. Ngược lại, save đến sau khi chốt sẽ thấy
`status != IN_PROGRESS` và trả `terminal`.

**Review reconciliation (A5):** `saveAnswer` không được giả sử đã có khóa; bắt buộc `updateMany`
đầu transaction guarded `status='IN_PROGRESS'` + `expiresAt > now`, sau đó mới đọc question/answer.
Chọn đường đơn giản hơn trong review: **lock-first trong cả `saveAnswer` và `finalizeAttempt`,
giữ Read Committed `ATTEMPT_TRANSACTION_OPTIONS`, không chuyển đường chốt sang Serializable.**
Mọi đường chốt gồm `submitAttemptAction`, `expireDueAttempts`, `getStudentAttempt`, `getStudentResult`
và `startAttempt` phải đi qua `finalizeAttempt`; `submitAttemptAction`, `expireDueAttempts`, queries
phải `runSerializable` nếu dùng Serializable, nhưng đường đã chọn không cần đổi. Baseline queries
đã dùng `runSerializable`; không có `$transaction` trần ở hai chỗ `queries.ts`. `startAttempt` K3
Serializable riêng không thuộc A5. `finalizeAttempt` không đọc answers trước lock; test phải instrument
**`saveAnswer` thật** để hold row lock, không tạo holder `updateMany` test-made. Không bỏ sót
answer đã commit trước khi `finalizeAttempt` lấy khóa.

### D-03-06 (A6) — Đề smoke ẩn khỏi học viên, mật khẩu ngẫu nhiên mỗi run, cleanup fail-closed

**Các cách đã cân nhắc cho phần "đề hiện với mọi học viên"**

- (a) Smoke chỉ đọc (không tạo đề/attempt). Loại: phải đổi đối tượng đo trong
  `docs/PERFORMANCE.md` (đo trang làm bài) và mất chứng minh đăng nhập + làm bài trên production.
- (b) Lọc theo tiền tố tiêu đề. Loại: phụ thuộc chuỗi, dễ vỡ, không phải mô hình dữ liệu.
- (c) Thêm cột `Exam.hiddenFromStudents Boolean @default(false)`, `listStudentExams` lọc
  `hiddenFromStudents: false`, fixture smoke đặt `true`.

**Chọn (c).** Migration A6 nhỏ, rõ nghĩa, không đổi hành vi đề thường. Đánh đổi: schema có thêm
cột `hiddenFromStudents` cho A6, riêng với `AttemptAnswer.clientId` cho A2; `hiddenFromStudents` chỉ
dùng cho fixture; ghi rõ trong `docs/ERD.md` để người sau không hiểu nhầm là tính năng ẩn đề.

Kèm theo:

- `seedAttempt` nhận `password` và `hashRounds`; smoke sinh mật khẩu bằng
  `randomBytes(24).toString('base64url')` và băm cost 12. E2E local giữ mặc định, không đổi.
- `seedAttempt` nhận `tag` để id/username generated **bắt đầu** `${tag}-`, không chỉ title chứa
  `SMOKE_TAG`; `smoke-cleanup.ts` dọn theo tag khi không có manifest (trường hợp seed lỗi giữa
  đường). Smoke tag `smoke-...`, không `local-verify`, không `e2e`, không tag rỗng/ngắn.
- Bỏ `continue-on-error` ở bước `Smoke cleanup`: dọn thất bại làm job đỏ. Không rollback vì
  rollback chỉ gắn với `steps.smoke.outcome == 'failure'`.
- **A6 cleanup safety (review reconciliation):** `deleteSmokeRowsByTag(connectionString, tag)`
  chỉ chạy khi `tag.startsWith('smoke-')`, `tag.length >= MIN_SMOKE_TAG_LENGTH`, tag không rỗng/
  ngắn, không `local-verify`. Không dùng `strpos(id, tag)`, không `LIKE '%tag%'`; match anchored
  `starts_with(column, tag || '-')`. Trong transaction, count trước; abort + rollback nếu số hàng
  would delete > số hàng fixture tạo; abort nếu match hàng thật hoặc hàng extra; test no-prefix,
  short tag, no-substring, count cap + rollback. `SMOKE_TAG=smoke-${github.run_id}-${github.run_attempt}`.

### D-03-07 (A7) — `migrate status` fail-closed

Chỉ khi output chứa `Database schema is up to date!`, không có failed/pending/drift marker và
exit code 0 mới đặt `pending=false`. Output chứa dấu hiệu migration chưa áp dụng **đúng wording
của Prisma `7.10.1`** thì `pending=true`; không match `Following migration` trơn. `Following
migration have failed`, `Following migrations have failed`, output
`migration failed`, `P1001`, drift, empty, unknown, wrong exit làm bước đỏ, dừng deploy. **Failure
patterns tested first.** Fixture output thật từ pinned Prisma: up-to-date, pending, failed,
unreachable, drift; check `failed` không bị nhầm `pending`. Không hand-type output khi có thể
capture output pinned version.

### D-03-08 (C1) — Rate limit tuần tự hóa theo username bằng advisory lock

Trong một transaction: `pg_advisory_xact_lock(hashtext(username))`, đếm lỗi, nếu chưa vượt thì
ghi một dòng `LoginAttempt` với `success: false` (pessimistic) và commit. Sau khi transaction
commit mới chạy bcrypt; nếu đúng mật khẩu thì cập nhật dòng vừa ghi thành `success: true`.

Giới hạn theo IP (20) vẫn là best-effort, ghi rõ trong `docs/SECURITY.md`, cùng đánh đổi "kẻ xấu
biết username có thể khóa tài khoản 15 phút" — đây là lựa chọn đã biết, không phải sơ suất.

### D-03-09 (C5) — Xóa mock, không chuyển sang fixture

`src/features/auth/mocks/` và `src/features/exams/mocks/` chỉ được chính test của chúng import.
Xóa cả thư mục và test đi kèm. Bài học giữ lại: dữ liệu mẫu cho test nằm trong file test hoặc
`src/test/`, không nằm trong `src/features/`.

### D-03-10 (D5) — Xử lý Dependabot theo nhóm, không merge lẻ

Bốn PR actions (#30–#33) là major bump; #33 làm CI đỏ. Đọc log từng PR, giữ nhóm nào xanh và cần
cho hạ tầng, đóng phần còn lại kèm lý do; thêm `ignore` cho major của `actions/*` cho tới khi
`eslint-config-next`/toolchain không còn phụ thuộc runtime cũ. #52 (npm minor/patch) merge nếu CI
xanh.

**Review reconciliation:** Không merge lẻ từng bump trong nhóm cần đi cùng. `actions/download-artifact`
và `actions/upload-artifact` phải merge **trong một PR** vì mismatched majors có thể break artifact
handoff giữa build và e2e giữa hai merges. Không order `download-artifact` trước `upload-artifact`
thành hai PR. `checkout`/`setup-node` không phải chặn cặp artifact. Combined PR phải chạy `build` +
`e2e` và artifact handoff. Source actual Dependabot branches include `download-artifact-8`,
`upload-artifact-7`, `checkout-7`, `setup-node-6`.

### D-03-11 (C2) — Secret mẫu không được production dùng; setup random Windows-safe

Không chọn chỉ "sample secret dài >=32 byte". `.env.example` có thể chứa placeholder; `session.ts`
bắt buộc `AUTH_SECRET` >=32 byte và thêm test production reject khi `secret === SAMPLE_AUTH_SECRET`.
Production từ chối start/throw khi `NODE_ENV==='production'` và secret trùng sample. Sample không
phải secret thật. `scripts/setup-env.mjs` dùng Node `crypto.randomBytes`, không dùng `openssl rand`;
copy `.env.example` nếu thiếu `.env`, thay `AUTH_SECRET`, không in secret, không overwrite hiện có
trừ `--force`. README setup dùng script này; production dùng secret manager. C6 `DIRECT_URL ?? DATABASE_URL`.

### D-03-12 (C3) — Logout revocation scope cần quyết định chủ dự án

Review chỉ ra `sessionVersion` increment khi logout sẽ ký hiệu revocation global, không chỉ session
hiện tại. Học viên đang thi trên phone nhưng logout trên laptop sẽ mất phone session; offline queue
không flush tới khi đăng nhập lại. Không tự chọn migration hay claim per-session. Chủ dự án phải chọn:

- **Option A per-session:** JWT `jti`, revocation table nhỏ; `logoutAction` chỉ revoke `jti` hiện
  tại; `getSession` reject token đã revoke; session khác cùng user còn sessionVersion khớp vẫn hoạt
  động. Test phone remains logged in after laptop logout; current session revoked; token không reuse;
  revocation table không cho token chưa revoke fail; cleanup policy nếu có.
- **Option B accept global logout:** giữ `User.sessionVersion` increment; logout everywhere; test all
  old tokens invalid; document cross-device/offline K4 impact; test login again restores offline flush.

Task C3 bị block cho tới quyết định. Không implement `sessionVersion` increment unless Option B.
C4 `notFoundResponse()` không phụ thuộc C3, implement riêng.

### D-03-13 (D2) — Branch protection review required vs zero approvals

Không chỉ sửa DEPLOY nói `0 approval`, khi `docs/CONTRIBUTING.md` vẫn nói "Chờ CI xanh và review".
Chủ dự án chọn trước khi merge docs:

- **Require one approval:** set GitHub `required_approving_review_count: 1`; cần mentor/collaborator
  để sole owner không tự approve; revise CONTRIBUTING review text; verify `gh api` output.
- **Accept zero approvals:** giữ `required_approving_review_count: 0`; sửa CONTRIBUTING phải nói
  review không bắt buộc, nhưng checks vẫn bắt buộc; không claim review-required; verify `gh api`.
- Không tự đổi branch protection hoặc claim conflict resolved khi chưa có output `gh api` sau khi
  project owner chọn. Current actual config khi kiểm `2026-12-09`: `required_approving_review_count=0`,
  `dismiss_stale_reviews=true`, `enforce_admins=true`, `strict=true`, contexts `static,test,build,e2e`,
  `required_conversation_resolution=true`, `allow_force_pushes=false`.

## 6. Phân rã công việc và thứ tự

Thứ tự A → B → C → D → E như checklist. Trong A, thứ tự theo phụ thuộc:

1. A1 độc lập.
2. A4 trước A5 (A5 cần `clock` để test ranh giới thời gian).
3. A2 trước A3 (A3 dùng `clientSeq` mà A2 đưa vào luồng).
4. A6, A7 độc lập.

Mỗi mục A là một PR có commit test đỏ riêng. B là các PR test thuần (trừ B5 có sửa một dòng bảng
test và B6 sửa bảng nghiệm thu). C gộp theo chủ đề: C1; C2+C6; C3+C4 **sau khi chọn D-03-12**, trong đó C4 không phụ thuộc C3 nhưng không trình PR cùng scope
trừ khi project owner cho; C5. D gộp theo tài liệu: D2 **sau khi chọn D-03-13**; D3+D1; D4+D5.

Ước lượng: 15 PR. Vượt ngân sách ~12 của cả dự án, nên ghi rõ trong `docs/HANDOVER.md` rằng ngân
sách đã bị vượt từ trước và đợt này chỉ thêm các PR nhỏ, mỗi PR một việc.

## 7. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Test đồng thời (B2, A5) chập chờn trên CI | Điều khiển thứ tự bằng khóa hàng tường minh trong test, không dựa vào sleep; chạy lặp 3 lần |
| `reserveClientSeq` làm chậm thao tác chọn | Transaction IndexedDB cục bộ, một lần đọc-ghi; đo bằng test E2E hiện có |
| Migration `hiddenFromStudents` ảnh hưởng deploy | Migration chỉ thêm cột có default; A7 làm deploy fail-closed nên thứ tự an toàn |
| Advisory lock giữ kết nối lâu | Transaction chỉ gồm 2 câu đếm + 1 insert; bcrypt chạy ngoài transaction |
| Sửa nhiều tài liệu cùng lúc gây lệch | D3 dùng `HANDOVER.md` làm nguồn duy nhất, file khác chỉ link |
| Video/demo production không thuộc phần code | Đánh dấu rõ là việc của chủ dự án trong Task 20 |

## 8. Cách kiểm chứng

- Mỗi task: test đỏ (chỉ A và B), rồi xanh; output đầy đủ kèm `EXIT=`.
- Cuối đợt: clone mới chạy theo README (Task 20), production smoke xanh, bảng nghiệm thu mới
  `docs/reviews/2026-12-09-acceptance-k1-k8.md` trỏ đúng test.
- Review từng PR bằng skill `requesting-code-review`, lưu `docs/reviews/2026-12-09-requesting-code-review-<ma>.md`.
