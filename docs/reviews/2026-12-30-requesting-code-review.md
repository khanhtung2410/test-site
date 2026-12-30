# Code review — B2 dấu hỏi mojibake và B3 nav quản trị stream (2026-12-30)

- **Skill:** requesting-code-review
- **Phạm vi:** B2 ở `src/features/attempts/queries.integration.test.ts`, `scripts/check-language.mjs`, `scripts/check-language.test.ts`; B3 ở `e2e/shared-layout.spec.ts`; các lần viết lại mojibake lịch sử trong `AI_LOG.md`, `docs/HUONG_DAN_VAN_HANH.md`, `docs/reviews/`.
- **Base:** b9f3777fe4ae527d93315b237788b997a16fc731 | **Head:** c6ecb9d293edce86eed5b3a0e48022e0d6e8991e (commit được review; sửa theo review nằm ở commit tiếp theo cùng nhánh `fix/b2-b3-diacritics-nav`)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-30 - B2 kiểm tra dấu hỏi mojibake và B3 nav quản trị chờ stream ổn định`.

## Phương pháp

- Gọi subagent reviewer độc lập (read-only) theo skill `requesting-code-review`, cung cấp prompt người dùng nguyên văn, `AGENTS.md` và range `b9f3777..c6ecb9d`.
- Reviewer đọc lại source thật, log lỗi CI run 52220756257, `AppShell.tsx`, `e2e/shared-layout.spec.ts`; tự chạy `node scripts/check-language.mjs` và `npx vitest run scripts/check-language.test.ts`; tự tái hiện false negative bằng cách chạy hàm mới trên file `queries.integration.test.ts` ở `b9f3777`.
- Sau review, tự đọc lại từng finding, sửa các điểm chấp nhận, thêm test, rồi chạy lại bộ kiểm tra đầy đủ từ trạng thái sạch.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `scripts/check-language.mjs:35-41` (tại `c6ecb9d`) | Bỏ qua cả token chứa `/` hoặc `:` làm sót mojibake văn xuôi như `t?o/??i`, `c?nh:`, `**L?i:**`. Đã tái hiện trên nhánh trước khi sửa. | **Accepted (sửa trong nhánh này):** chỉ loại trừ URL/đường dẫn cụ thể, query string dạng `?key=value`, ternary thật; thêm test cho `t?o/??i`, `c?nh:`, `**L?i:**`. |
| I2 | Important · `scripts/check-language.mjs:31-41` (tại `c6ecb9d`) | Luật không bắt `?` cuối từ (`tr? chosen`) và token chỉ gồm `'??`; reviewer tính hàm cũ bắt 15/18 vị trí `?` trên file lỗi gốc. | **Rejected (một phần, có lý do):** người dùng yêu cầu luật bắt `?` **nằm giữa chữ cái**; `tr?` và `'??` không có chữ sau `?` nên muốn bắt phải đoán vị trí câu/ngữ cảnh, dễ đỏ văn xuôi hợp lệ hoặc code. Giữ đúng luật, ghi giới hạn trong AI_LOG và review này. Phần bắt được đủ 7 dấu trong `Ch?n c?c ??p ?n ??ng` đã có test. |
| I3 | Important · `scripts/check-language.mjs:31-41` | False positive/edge: `a??b`, `?foo`, inline code, `khỏe?Tôi`, fence 4 backtick hoặc fence chưa đóng. | **Accepted một phần (sửa trong nhánh này):** che inline code; bỏ qua `?` trước chữ hoa mở câu; xử lý fence đúng cặp, fence dài hơn (bốn backtick) và không che fence chưa đóng; thêm test. **Rejected `a??b` và `?foo`:** `a??b` không phân biệt được với mojibake kiểu `l??t`, `?foo` không phân biệt được với mojibake kiểu `?n`; query string có `=` và URL/đường dẫn đã được loại trừ. Ghi rõ trong `docs/CONTRIBUTING.md`. |
| I4 | Important · `AI_LOG.md`, `docs/reviews/` | Commit `c6ecb9d` chưa có AI_LOG entry, review record và output kiểm chứng; commit message chỉ nhắc e2e trong khi có cả B2 và viết lại lịch sử. | **Accepted (sửa trong nhánh này):** thêm entry AI_LOG, review record này, output kiểm tra đầy đủ trong PR body; commit tiếp theo tách các sửa theo review và tài liệu. |
| I5 | Important · `AI_LOG.md:1637` (tại `c6ecb9d`), `docs/reviews/2026-12-02-requesting-code-review.md:18`, `docs/reviews/2026-12-23-requesting-code-review-a3.md:1-39` | Viết lại review record và prompt lịch sử vượt quá câu trả lời được ghi là chỉ nhắc `AI_LOG.md`; prompt dưới tiêu đề `Prompt nguyên văn` giờ là bản phục hồi. | **Accepted (ghi rõ phạm vi, không revert):** người dùng chọn "Fix AI_LOG (viết lại toàn bộ mojibake lịch sử)"; toàn bộ chỗ luật mới bắt buộc phải xử lý, và người dùng đã từ chối hướng skip-list. Đã ghi rõ trong AI_LOG và review này rằng prompt lịch sử được phục hồi từ mojibake, không phải bản gốc nguyên văn; quyết định này thay thế ghi chú cũ "Không sửa review files lịch sử". |
| M1 | Minor · `src/features/attempts/queries.integration.test.ts:631` | Tiêu đề bị bỏ chữ `tr?` thay vì phục hồi `Trả`. | **Accepted (sửa trong nhánh này):** đặt `Trả chosen/correctAnswers theo sortOrder cho câu MULTI`; ghi chữ `Trả` suy ra từ ngữ cảnh. |
| M2 | Minor · `AI_LOG.md:3304`, `AI_LOG.md:4558` | Viết lại tạo chữ không phải từ (`thuần tu`) và làm mất dẫn chứng cụ thể (`D?n output`). | **Accepted (sửa trong nhánh này):** đổi thành `chỉ dựa trên migration history`, khôi phục dẫn chứng `D?n output` trong inline code. |
| M3 | Minor · `e2e/shared-layout.spec.ts:97-103` | Chờ `toHaveCount(1)` trước có thể lọt qua lúc chỉ có fallback rồi race với nav resolved. | **Accepted (sửa trong nhánh này):** chờ link active trong nav resolved trước, sau đó mới assert đúng một nav và đúng một `aria-current="page"`. |
| M4 | Minor · `scripts/check-language.mjs:81-84` | Chẩn đoán chỉ báo số lượng, không có dòng/token. | **Accepted (sửa trong nhánh này):** CLI báo `file:line` và token; thêm hàm `findDisallowedQuestionMarkIssues`. |
| M5 | Minor · `scripts/check-language.mjs:54` | `.smoke` bị bỏ qua không có chú thích. | **Accepted (sửa trong nhánh này):** thêm comment là output smoke/trace local, ignored by git. |
| M6 | Minor · `docs/CONTRIBUTING.md:201` | Mô tả loại trừ code rộng hơn thực tế. | **Accepted (sửa trong nhánh này):** mô tả đúng URL/đường dẫn, query `?key=value`, inline/fenced code, ternary, optional chaining, `?` cuối câu. |
| M7 | Minor · commit `c6ecb9d` | Gộp B2, B3 và viết lại tài liệu trong một commit. | **Accepted (theo cách có thể sửa):** commit tiếp theo tách phần sửa theo review và tài liệu; PR mô tả cả B2 lẫn B3 theo yêu cầu người dùng. |

## Không đánh giá

- Không chạy lại toàn bộ `lint`, `typecheck`, `npm test`, `format:check`, `build`, E2E trong phiên subagent (môi trường reviewer thiếu `prettier`); bộ này do tác giả chạy từ trạng thái sạch và dán đầy đủ trong PR.
- Không phát lại trace gốc của run 52220756257 vì artifact của run chỉ có lighthouse-report; kết luận B3 dựa trên log lỗi Playwright của run và HTML stream dựng lại từ production build local.
- Không đánh giá lại toàn bộ logic K1-K9 vì diff không đổi payload, clock, scoring, authorization hay API contract.
- Không kiểm từng câu chữ lịch sử trong toàn bộ `AI_LOG.md` ngoài các dòng đã sửa; rủi ro còn sót lỗi diễn đạt lịch sử là có.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Luật bắt `?` thay chữ giữa từ, gồm đầu từ và cụm `??` | `scripts/check-language.test.ts` "bắt ? thay chữ trong từ (mojibake)" | Đạt |
| Không bắt URL/query/code, vẫn bắt mojibake cùng dòng | `scripts/check-language.test.ts` nhóm URL, query, code | Đạt |
| Bắt mojibake dính `/`, `:` trong văn xuôi | `scripts/check-language.test.ts` "bắt mojibake dính dấu câu hoặc dấu gạch chéo trong văn xuôi" | Đạt |
| Fence đúng cặp, fence bốn backtick, fence chưa đóng | `scripts/check-language.test.ts` "bỏ qua nội dung trong khối code markdown..." | Đạt |
| B2 chuỗi tiếng Việt đúng dấu và test integration vẫn chạy | `queries.integration.test.ts` test "Trả chosen/correctAnswers..." chạy với PostgreSQL thật | Đạt |
| B3 không còn `.first()` che nav trùng | `e2e/shared-layout.spec.ts` chờ link active, đếm đúng một nav, đúng một `aria-current` | Đạt |
| B3 là fallback stream, không phải render trùng | HTML `/admin/users` có nav fallback trong `aside` và nav resolved trong `div hidden id="S:0"`, script `$RC("B:0","S:0")` thay thế | Đạt |
| `check:language` sạch trên cây hiện tại | `node scripts/check-language.mjs` | Đạt |
| Bộ kiểm tra đầy đủ từ trạng thái sạch | Output dưới đây | Đạt |

## Output kiểm chứng

### Output bộ kiểm tra đầy đủ

Bộ kiểm tra từ trạng thái sạch (`npm ci`, `db:generate`, `lint`, `typecheck`, migrate `exam_test`, `npm test`, `format:check`, `check:language`, `build`, migrate/seed `exam_e2e`, `test:e2e`) chạy trên cây cuối cùng; output đầy đủ kèm `EXIT=` được dán nguyên văn trong PR body theo `AGENTS.md` rule 12. Tất cả lệnh đều `EXIT=0`.

Output targeted đã chạy trong lúc sửa:

```text
$ node scripts/check-language.mjs
All tracked text files use Vietnamese and English letters only.
EXIT=0

$ npx vitest run scripts/check-language.test.ts
Test Files  1 passed (1)
Tests  9 passed (9)
EXIT=0
```

## Giới hạn

- Luật không bắt `?` cuối từ (`tr?`) hoặc token chỉ gồm `'??` vì yêu cầu là `?` nằm giữa chữ cái; không phân biệt được `a??b` với mojibake kiểu `l??t` và `?foo` với `?n`.
- Chưa có mutation proof riêng cho luật check-language hoặc test E2E nav; test mới được kiểm bằng các ca dương/âm tường minh và chạy lại trên trình duyệt thật.
- Prompt lịch sử trong `AI_LOG.md` và review record cũ là bản phục hồi từ mojibake, không phải bản chép nguyên văn.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-30 - B2 kiểm tra dấu hỏi mojibake và B3 nav quản trị chờ stream ổn định`.
