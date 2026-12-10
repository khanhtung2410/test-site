# Code review — A2+A3 (clientSeq, stale, clientId) (2026-12-10)

- **Skill:** `requesting-code-review` (subagent `general`, read-only, không tự chạy test)
- **Phạm vi:** nhánh `fix/a2-a3-client-seq`, Task 2+3 của `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md`: hợp đồng lưu đáp án `clientSeq`/`clientId`, quy tắc `stale`, hàng đợi IndexedDB, migration `AttemptAnswer.clientId`.
- **Base:** `6fdbc59` (origin/main) | **Head:** `03e949e`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-10 - A2+A3: clientId theo hồ sơ trình duyệt và sửa migration`.

## Phương pháp

Review độc lập bằng subagent `general` của skill `requesting-code-review`, chỉ đọc (`git diff`,
`git show`, đọc file), không sửa cây làm việc và không chạy test. Reviewer đọc lại source thật của
`attempt-service.ts`, `offline-answers.ts`, `AttemptView.tsx`, route/action, migration, test và tài liệu.
Controller đọc lại từng file ở mục bị nêu trước khi quyết định, rồi tự chạy lại test và bộ kiểm tra.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `public/offline-attempt.js:58-67` | Trang offline tĩnh ghi hàng đợi không kèm `clientId`, nên bản ghi lưu với `clientId=''`; lần lưu sau từ app React (clientId thật) không cùng client nên chỉ còn quy tắc "lượt đến sau thắng". Đây là bề mặt A2b đã tách trước (R16). | **Accepted**: ghi rõ trạng thái này trong `docs/ARCHITECTURE.md` mục hàng đợi offline; A2b vẫn là task riêng trong ledger. Không đưa sửa đổi trang tĩnh vào PR này. |
| I2 | Important · `_prisma_migrations` (không có file trong repo) | Database local từng chạy migration thử `20261209150000_add_client_id_to_attempt_answer` còn dòng lịch sử không có file tương ứng; `migrate status` khó hiểu và dễ bị "sửa" bằng `migrate reset`. | **Accepted**: thêm `docs/DEPLOY.md` §6.4 với đúng câu SQL xóa một dòng lịch sử và cách kiểm tra cột/index sau đó; ghi lại việc đã dọn `exam_dev`/`exam_test` trong AI_LOG. |
| M3 | Minor · `offline-answers.ts:293-323` | `removeQueuedAnswerIfSeq` so khớp `clientSeq` mà không so `clientId`. | **Rejected**: để đổi `clientId` trong khi hàng đợi còn sống thì IndexedDB phải mở được để đọc/ghi hàng đợi nhưng `getOrCreateClientId` lại rơi vào fallback — hai điều kiện loại trừ nhau vì cùng một `openDatabase`. Nếu IndexedDB không mở được thì hàm này cũng ném lỗi, không xóa nhầm. Thêm tham số sẽ mở rộng API và test mà không sửa được lỗi có thể tới. Ghi vào ledger như hardening tương lai. |
| M4 | Minor · `attempt-service.integration.test.ts:670`, `offline-answers.test.ts:124` | Thiếu biên `clientSeq` bằng nhau, thiếu bản ghi legacy `clientId=''`, và test "hai instance" là tuần tự chứ không đồng thời. | **Accepted**: thêm test "cùng clientId và cùng clientSeq" (strict `>`), "bản ghi cũ clientId rỗng không chặn clientId mới", và test `Promise.all` hai lời gọi `getOrCreateClientId`. |
| M5 | Minor · `AttemptView.tsx:426-430` | Đọc hàng đợi lỗi có thể hiện "Chưa lưu" dù server đã lưu. | **Rejected**: nhánh này chỉ giữ lựa chọn khi tìm thấy đúng bản ghi của câu đang xét; không mất dữ liệu, hàng đợi sẽ đẩy lại. Không có bằng chứng lỗi thực tế. |
| M6 | Minor · `public/offline-attempt.js:11-15` | Bộ đếm `clientSeq` của trang tĩnh khởi động lại theo trang. | **Rejected**: cùng bề mặt A2b đã tách (R16); PR này chỉ bump version để trang không lỗi `VersionError`. |
| M7 | Minor · `.superpowers/sdd/.../task-2-3-report.md` | Báo cáo task cũ chưa nhắc `clientId`, migration và commit mới. | **Accepted**: cập nhật ledger tiến độ (`.superpowers/sdd/2026-12-09-checklist-dot-3-remediation/progress.md`); file báo cáo cũ không được track trong repo. |

## Không đánh giá

Reviewer nêu rõ các mục sau và controller đồng ý để ngoài phạm vi:

- Service worker cache bản script v4 khi DB đã v5: thuộc A2b, đã tách.
- Safari private mode/quota xóa IndexedDB: fallback trong bộ nhớ là mức bảo đảm của R11.
- Bắt buộc `clientId` trong Zod: cố ý để `.default('')` cho trang tĩnh tới khi A2b.
- Lưu `clientId`/`lastClientSeq` vào snapshot `attempt-cache`: plan chỉ yêu cầu object store `attempt-state`.
- Các bề mặt lộ đáp án khác (K1): PR này không chạm tới.
- Backfill bản ghi legacy `clientId=''`: D-03-02 nói clientId mới thắng; đã có test.
- `runSerializable`/P2034: không đổi so với base.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Cùng client, seq nhỏ hơn bị bỏ qua; seq bằng nhau vẫn lưu | `attempt-service.integration.test.ts` "bỏ qua clientSeq cũ..." và "cùng clientId và cùng clientSeq" | đạt (18/18 integration) |
| Khác clientId hoặc legacy `''`: lượt đến sau thắng | hai test "khác clientId..." và "bản ghi cũ clientId rỗng..." | đạt |
| clientId giữ nguyên sau reload, hai tab, và khi IndexedDB lỗi | `offline-answers.test.ts` 3 test `getOrCreateClientId` | đạt (11/11 unit file) |
| K2/K4: lưu sau `expiresAt` trả `terminal`, không ghi dòng nào | test "hết hạn..." `answerCount === 0`; E2E offline sau hết giờ | đạt |
| K1: không lộ đáp án đúng trong phản hồi lưu | `stale` chỉ trả `currentOptionIds` của chính học viên; E2E `k1-answer-leak` 4/4 | đạt |
| Migration đúng kiểu và không còn unique index sai | `information_schema` + `pg_indexes` trên `exam_dev`, `exam_test`, `exam_e2e` | đạt |

## Output kiểm chứng

<!-- CHECK_OUTPUT -->

## Giới hạn

- Chưa có test hai tab thật sự đồng thời trên trình duyệt cho `getOrCreateClientId`; test dùng
  `Promise.all` trên `fake-indexeddb` và integration test dùng hai `clientId` khác nhau trên PostgreSQL thật.
- Trang offline tĩnh (`public/offline-attempt.js`) vẫn chưa gửi `clientId`; hành vi đầy đủ thuộc A2b.
- Chưa kiểm chứng trên Safari/iOS thật; chỉ Chromium và Pixel 7 giả lập của Playwright.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-10 - A2+A3: clientId theo hồ sơ trình duyệt và sửa migration`.
