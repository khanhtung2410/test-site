# Code review — K1 answer-leak E2E (2026-12-04)

- **Skill:** requesting-code-review
- **Phạm vi:** `e2e/k1-answer-leak.spec.ts`, `e2e/helpers/k1-capture.ts`, `e2e/helpers/attempt-fixture.ts`, phần xóa scan cũ trong `e2e/student-attempt.spec.ts`, và các thay đổi docs K1.
- **Base:** `ed5fefc` | **Head (được review):** `0220b3a`
- **Bản sửa sau review:** `31fed9e` (nhánh `test/k1-answer-leak-e2e`)
- **Head của PR gộp Phase 1 (K8 + docs + K1):** `880c85f`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `K1 answer-leak E2E (PR 2)`.

## Phương pháp

Review độc lập bằng subagent `general` theo skill `requesting-code-review`; reviewer chỉ đọc, không sửa cây làm việc, không chạy build/E2E. Reviewer đọc lại source thật: `src/features/attempts/queries.ts:150-216`, `src/features/attempts/components/QuestionOptions.tsx:31`, `src/app/(student)/attempts/[attemptId]/page.tsx`, `AttemptView.tsx`, `e2e/helpers/*`, `docs/PERMISSIONS.md`, `docs/SECURITY.md`, rồi tái hiện bằng `git diff ed5fefc..0220b3a`, `prettier --check`, `eslint`.

Sau review, tôi đọc lại từng file liên quan trước khi sửa, chạy lại spec K1 trên production build, và làm một lần **đỏ có chủ đích**: chèn `correctOptionId` vào DTO (`src/features/attempts/queries.ts`), build lại, xác nhận test đỏ đúng marker, rồi revert.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · `e2e/student-attempt.spec.ts:31` | `npm run format:check` báo `[warn] e2e/student-attempt.spec.ts`, `EXIT=1`; dòng trống còn lại sau khi xóa scan cũ. | **Accepted (sửa trong `2092547`, trước review)** — Prettier đã xóa dòng trống; clean-state xác nhận lại. |
| 2 | Important · `e2e/helpers/k1-capture.ts:36-38,57-64,83-89`; `e2e/k1-answer-leak.spec.ts:195-198,246-254` | Lỗi đọc body bị nuốt nên "không bắt được gì" vẫn xanh; `capturedCount` chỉ là độ dài; không có positive control cho từng surface. | **Accepted (`31fed9e`)** — handle riêng mỗi trang; lỗi đọc body của surface text làm test đỏ; thêm `expectCaptured` (URL) và `expectCapturedBody` (nội dung); asset nhị phân chỉ ghi URL + header. |
| 3 | Important · `e2e/k1-answer-leak.spec.ts:51-60` | Bộ marker thiếu `correctOptionId` (số ít), `"correct":`, `"awarded":` và chưa kiểm giá trị `correctCount`; DTO kết quả có các field này (`queries.ts:189-195`). | **Accepted (`31fed9e`)** — thêm 3 marker; `correctCount` kiểm bằng regex khác `null` vì bản khóa serialize `"correctCount":null`. Lần đỏ có chủ đích chứng minh marker bắt được `correctOptionId`. |
| 4 | Important · `e2e/k1-answer-leak.spec.ts:157-162,244-249` | Scan sau khi đóng đề dùng `includeDocument:false`, bỏ DOM trang kết quả; lý do loại trừ không ghi `file:line`. | **Accepted (`31fed9e`)** — reload rồi quét cả document cho `result-locked`/`result-expired`/`/results`; loại trừ còn lại chỉ là scan payload màn làm bài, ghi rõ `QuestionOptions.tsx:31` và `attempts/[attemptId]/page.tsx` render đủ option. |
| 5 | Important · `AI_LOG.md:1`, `docs/reviews/` | Thiếu entry AI_LOG và file review; docs nói K1 đã có bằng chứng khi chưa có output. | **Accepted (PR này)** — thêm entry AI_LOG, file review này và output clean-state. |
| 6 | Minor · `e2e/k1-answer-leak.spec.ts:34-49,75-77` | `outsideAttempt` chỉ phủ câu đang hiển thị vì `AttemptView` render một câu. | **Accepted (`31fed9e`)** — `readAllCorrectMarkers` đi hết các câu và assert `ids.length === questionIds.length`. |
| 7 | Minor · `e2e/k1-answer-leak.spec.ts:173,183-201` | Cửa sổ hết hạn 6 giây có thể bị login/goto vượt qua mà test vẫn xanh. | **Accepted (`31fed9e`)** — nâng lên 10 giây và assert radio hiển thị trước khi chờ `/result`. Sau đó finding 11 thay hẳn cách chờ. |
| 8 | Minor · `e2e/helpers/k1-capture.ts:3-8,90-97` | Chỉ quét body, không quét header/URL nên claim "mọi network response" chưa đủ. | **Accepted (`31fed9e`)** — metadata gồm URL và toàn bộ header được quét cùng body. |
| 9 | Minor · `e2e/k1-answer-leak.spec.ts:41-43` | Nhãn lấy từ `parentElement.textContent` nên sẽ dài ra nếu label thêm icon/hint, làm marker mất độ nhạy. | **Accepted (`31fed9e`)** — đọc đúng `<span>` bên trong label. |
| 10 | Minor · `e2e/helpers/k1-capture.ts:17-18,24-26`; `e2e/k1-answer-leak.spec.ts:25` | State module-level có thể rò giữa test; probe bị ghi hai lần do vừa listener vừa `recordResponse`. | **Accepted (`31fed9e`)** — collector là handle theo trang; bỏ `recordResponse`, probe dựa vào listener và `expectCaptured`. |
| 11 | Important · `e2e/k1-answer-leak.spec.ts:218-235` | Chạy cả bộ 78 test: test hết hạn đỏ ở cả chromium và pixel7 vì radio chưa hiện trong 10 giây (`expect(locator).toBeVisible()` timeout); cửa sổ 10 giây bị login/goto song song ăn hết. | **Accepted (PR này)** — bỏ chờ thật; thêm `expireAttempt` đẩy `expiresAt` về quá khứ bằng UTC (`timestamp without time zone`, session +07), trang kết quả tự `finalizeAttempt` thành `EXPIRED`. Server vẫn quyết định trạng thái, test không còn phụ thuộc tốc độ máy. |
| 12 | Important · `e2e/helpers/k1-capture.ts:50-80` | Prefetch RSC (`/exams?_rsc=...`, `/results?_rsc=...`) bị điều hướng kế tiếp hủy body, làm `scan` đỏ dù không có rò rỉ. | **Accepted (PR này)** — chặn riêng request GET chứa `_rsc=`, đọc body ngay trong `page.route` rồi trả lại response; listener bỏ qua URL đã buffer để không ghi trùng. |
| 13 | Important · `e2e/helpers/k1-capture.ts:90-120` | JS chunk `/_next/static/*` mất body sau reload/điều hướng, làm test đỏ. | **Accepted (PR này)** — chỉ với asset bất biến `/_next/static/*` GET, tải lại đúng URL và quét body đó; lỗi khác vẫn làm test đỏ. |
| 14 | Important · `e2e/k1-answer-leak.spec.ts:256-275` | Request `clock` đang bay trên tab làm bài bị hủy body khi `goto` sang trang kết quả. | **Accepted (PR này)** — mở trang kết quả ở tab riêng, giữ tab làm bài nguyên vẹn; mỗi tab có capture riêng. |
| 15 | Minor · `e2e/k1-answer-leak.spec.ts:78,90` | pixel7 timeout 30 giây khi 4 worker chạy song song; Server Action "Làm bài" đôi khi quá 20 giây. | **Accepted (PR này)** — `test.setTimeout(120_000)`, chờ URL 45 giây, chờ radio 30 giây; chạy lại 2 lần liên tiếp đều xanh. |

## Không đánh giá

- Thứ tự/xáo trộn đáp án (suy ra đáp án đúng luôn đứng đầu): thuộc phạm vi K6, K1 chỉ kiểm field/id rò rỉ.
- Nội dung IndexedDB/offline và tính toán phía client: không phải surface server gửi cho trình duyệt; cache K4 chỉ chứa DTO đã quét.
- Service worker/offline shell: phạm vi K4; mọi response đều đi qua network đã ghi.
- Ngữ nghĩa chuyển `EXPIRED`, timer và `router.replace`: phạm vi K2, đã có test riêng.
- Accessibility của radio trong màn làm bài: markup có sẵn, không đổi trong PR này.
- Quy ước comment trong code: code xung quanh đã dùng comment giải thích, không coi comment mới là lỗi.
- Chữ trong AI_LOG lịch sử: rule 9 cấm sửa lịch sử.
- Tạo PR, CI, branch protection, clean-state: thực hiện ở bước sau trong cùng PR.
- `docs/PERFORMANCE.md`: không thêm hay chép số liệu.
- Luồng còn lại của `student-attempt.spec.ts` (kể cả fallback `aria-label`): có sẵn, không thuộc thay đổi này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K1: đề còn mở không lộ marker đáp án trong HTML, RSC và mọi response | `e2e/k1-answer-leak.spec.ts` test 1, chromium + pixel7 | đạt (output bên dưới) |
| K1: lượt hết hạn không lộ marker trong `clock`/`answers`/result/`/results` | `e2e/k1-answer-leak.spec.ts` test 2, chromium + pixel7 | đạt (output bên dưới) |
| Scan thực sự bắt được rò rỉ (không rỗng) | Chèn `correctOptionId` vào DTO, build, chạy test 1 | đỏ đúng `attempt-open :: ... chứa marker cấm "correctOptionId"`; đã revert |
| Bộ check sạch | `npm run lint`, `typecheck`, `test`, `format:check`, `check:language`, `build`, `test:e2e` | xem output bên dưới |

## Output kiểm chứng

<!-- CLEAN_STATE_OUTPUT -->

## Giới hạn

- Response Server Action (`POST /exams`, `text/x-component`) mã hóa **hai lần** ký tự ngoài ASCII: `â` thành bytes `C3 83 C2 A2` (`Ã¢`), trong khi DOM vẫn đúng. Vì vậy marker nhãn tiếng Việt chỉ đáng tin trên document/response GET; các field và id dạng ASCII (`isCorrect`, `correctOptionId`, id option) vẫn phủ response action, và lần đỏ có chủ đích xác nhận điều đó. Đây là hành vi có sẵn của Next, ngoài phạm vi K1, không sửa trong PR này.
- Bộ marker đã chốt với chủ dự án nằm trong design spec `docs/superpowers/specs/2026-12-04-phase1-security-proofs-design.md`, file chưa được track trên `origin/main` nên không có trong PR gộp này. Bộ cuối cùng được ghi ở đây và trong `AI_LOG.md`; cần đưa spec vào một PR docs sau.
- Chỉ chạy hai project Playwright có trong config (`chromium`, `pixel7`); chưa có webkit/firefox.
- Test hết hạn rút ngắn thời gian bằng `expireAttempt` (UPDATE `expiresAt` về quá khứ) thay vì chờ thật. Đây là seam của test: server vẫn là nơi chốt `EXPIRED` khi đọc `expiresAt`, nhưng hành vi đồng hồ thật thuộc K2 và có test riêng.
- Để không mất body khi điều hướng, helper đọc trước body của request RSC GET qua `page.route` và tải lại asset bất biến `/_next/static/*`; các surface khác vẫn đọc trực tiếp và lỗi đọc body vẫn làm test đỏ. Không có surface nào bị loại khỏi scan.

Link entry AI_LOG: `AI_LOG.md` mục `K1 answer-leak E2E (PR 2)`.
