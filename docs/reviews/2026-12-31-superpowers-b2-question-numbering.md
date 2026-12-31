# Code review — Mentor review B2: đánh số câu dùng chung cho nhiều phiên bản (2026-12-31)

- **Skill:** self-review theo `superpowers` (đọc lại source, diff, test và output kiểm tra; thay đổi giao diện nhỏ 5 file nên không dùng review agent độc lập)
- **Phạm vi:** `src/features/exams/lib/question-stats.ts`, `src/features/exams/lib/question-stats.test.ts`, `src/features/exams/components/QuestionStatsSection.tsx`, `src/features/exams/components/QuestionStatsSection.test.tsx`, `src/features/exams/queries.question-stats.integration.test.ts`; đối chiếu yêu cầu B2 của mentor.
- **Base:** `f68a476f392d40e727d743fdac80303f4991e058` (merge PR #152) | **Head:** `f121b55f538fdd3b5b866445d614660c5e040880`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-31 - Mentor review B2: đánh số câu dùng chung cho nhiều phiên bản`.

## Phương pháp

- Đọc lại diff đầy đủ của nhánh `fix/b2-question-numbering` so với `main` (`f68a476`) và đọc toàn bộ `question-stats.ts`, `QuestionStatsSection.tsx`, test và integration test liên quan.
- Load skill `test-driven-development`; viết component test mới trước khi sửa production code, chạy targeted test để ghi nhận đỏ, sau đó mới thêm `questionNumber` và bỏ sr-only lặp.
- Chạy bộ kiểm tra đầy đủ từ trạng thái sạch bằng runner Node ghi UTF-8 (`rm -rf .next`, `npm ci`, ...), lưu output trong thư mục tạm `b2/` và dán nguyên văn vào PR body.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| B2 | Important · `src/features/exams/components/QuestionStatsSection.tsx:17` (trước sửa) | Đề hai câu, câu đầu có hai phiên bản: danh sách `stats.questions` có 3 phần tử nên giao diện hiện `Câu 1`, `Câu 2`, `Câu 3`; nhãn `aria-label` cũng theo vị trí mảng. Component test `hai phiên bản của cùng câu dùng chung một số thứ tự` đỏ (`expected 1 article named Thống kê câu 1, got 2`). | **Accepted (sửa trong PR này)** — thêm `questionNumber` vào `QuestionStat`, tính 1-based theo từng entity đã sắp xếp trong `buildQuestionStats`; mọi phiên bản cùng entity dùng chung số; UI dùng `question.questionNumber` cho cả heading và `aria-label`. |
| SR-01 | Important · `src/features/exams/components/QuestionStatsSection.tsx:24` (trước sửa) | Câu gốc đã xóa vừa có badge `Câu gốc đã xóa` vừa có `<span className="sr-only">(câu đã xóa)</span>`, trình đọc màn hình đọc hai lần. Test `câu gốc đã xóa chỉ hiện nhãn một lần cho trình đọc màn hình` đỏ trên code cũ. | **Accepted (sửa trong PR này)** — xóa `deletedLabel` và span sr-only, chỉ giữ badge; test assert badge xuất hiện 1 lần và không còn chuỗi `(câu đã xóa)`. |
| SR-02 | Minor · `src/features/exams/lib/question-stats.test.ts:760` (trước sửa) | Property test chưa kiểm tra bất biến đánh số; nếu implementation đổi sang đánh số toàn cục hoặc nhảy số, test cũ vẫn xanh. | **Accepted (sửa trong PR này)** — thêm assert mọi phiên bản cùng entity có cùng `questionNumber`, các số phân biệt liên tục từ 1 đến hết; integration test thêm case câu bị xóa đánh lại số và 50 câu liên tục 1..50. |
| SR-03 | Thông tin · `src/features/exams/components/QuestionStatsSection.test.tsx:155` | Test nhiều đáp án ban đầu viết kỳ vọng sai (`B` thay vì `C`) nên đỏ do test, không do sản phẩm; ca hòa đáp án sai đã xanh trên code cũ. | **Accepted (sửa test trong PR này)** — sửa assert theo dữ liệu thật; ghi rõ trong AI_LOG rằng hai ca này là test hồi quy, chỉ hai ca đỏ thật trước khi sửa. |
| SR-04 | Thông tin · `e2e/teacher-question-stats.spec.ts` | E2E hiện có chỉ seed câu một phiên bản nên không bắt được lỗi đánh số nhiều phiên bản; thêm E2E mới sẽ cần fixture nhiều phiên bản. | **Rejected (ngoài phạm vi B2)** — hành vi đánh số được chứng minh ở component test (render) và integration test (`getExamQuestionStats` trả `questionNumber`); không thêm E2E mới trong PR nhỏ này. |

## Không đánh giá

- Các trang kết quả khác và thứ tự sắp xếp entity trong `buildQuestionStats`: không đổi, đã có property/integration test cũ.
- Kiểm chứng trên Vercel production hoặc trình duyệt ngoài Playwright: không có môi trường/token trong phiên này.
- B1, B3-B6: ngoài phạm vi PR này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Các phiên bản cùng câu dùng chung một số | Component test ca hai phiên bản: 2 article `Thống kê câu 1`, 1 article `Thống kê câu 2`, heading `Câu 1: ... (phiên bản 1/2)` và `Câu 1: ... (phiên bản 2/2)` | đạt/pass |
| TDD đỏ trước khi sửa | Chạy component test trước khi sửa: 3 failed, 1 passed, `EXIT=1` (hai ca đỏ đúng lỗi B2; một ca đỏ do test viết sai kỳ vọng, đã sửa) | đạt/pass có ghi chú |
| Bỏ sr-only lặp | Component test câu gốc đã xóa: badge xuất hiện đúng 1 lần, không chứa `(câu đã xóa)` | đạt/pass |
| Hòa đáp án sai và câu nhiều đáp án có test giao diện | Component test 2 ca tương ứng | đạt/pass (test hồi quy, xanh trên code cũ) |
| Dữ liệu query và snapshot cập nhật `questionNumber` | `src/features/exams/queries.question-stats.integration.test.ts` 12 passed; `question-stats.test.ts` + component test 26 passed | đạt/pass |
| Bộ kiểm tra đầy đủ từ trạng thái sạch | 11 bước trong `b2/` đều `EXIT=0`; `npm test` 80 files / 741 tests; `test:e2e` 120 passed (3.6m) | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm `EXIT=` của từng lệnh được dán đầy đủ trong PR body theo AGENTS rule 12 và lưu ở thư mục tạm `C:/Users/Hello/AppData/Local/Temp/opencode/b2/` (`ci.txt`, `db-generate.txt`, `lint.txt`, `typecheck.txt`, `test.txt`, `format-check.txt`, `check-language.txt`, `build.txt`, `e2e-migrate-deploy.txt`, `e2e-seed.txt`, `e2e.txt`). Tóm tắt mã thoát: cả 11 bước `EXIT=0`; unit/integration 80 files / 741 tests passed (104.9s); E2E 120 passed (3.6m).

- RED targeted trước khi sửa: `npx vitest run src/features/exams/components/QuestionStatsSection.test.tsx` -> `Test Files 1 failed (1)`, `Tests 3 failed | 1 passed (4)`, `EXIT=1`.
- GREEN targeted sau khi sửa: 4 passed, `EXIT=0`; `npx vitest run src/features/exams/lib/question-stats.test.ts src/features/exams/components/QuestionStatsSection.test.tsx` -> 26 passed, `EXIT=0`; `queries.question-stats.integration.test.ts` -> 12 passed, `EXIT=0`.
- Targeted eslint + prettier trên 5 file thay đổi: `EXIT=0`.

Không dán trực tiếp output `next build` vào file markdown này vì bảng route của Next.js chứa chữ cái ngoài bảng chữ Việt/Anh và `npm run check:language` sẽ từ chối; output đầy đủ vẫn nằm trong PR body và file tạm.

## Giới hạn

- Hai trong bốn ca component test (hòa đáp án sai, câu nhiều đáp án) không đỏ trên code cũ vì logic cũ đã đúng; chúng là test hồi quy, không phải bằng chứng RED cho thay đổi B2.
- Chưa có E2E nhiều phiên bản; hành vi chỉ được chứng minh ở component test và integration test.
- Chưa chạy mutation testing riêng cho `buildQuestionStats` ngoài các assert property/integration mới.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-31 - Mentor review B2: đánh số câu dùng chung cho nhiều phiên bản`.
