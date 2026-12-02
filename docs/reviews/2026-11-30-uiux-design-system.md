# Code review — làm mới design system UI/UX Pro Max (2026-11-30)

- **Skill:** requesting-code-review (final whole-plan review trong luồng subagent-driven)
- **Phạm vi:** `dce2569..1f67c00`: token CSS 4 lớp, plugin Figma local, docs MOCKUPS/AI_LOG.
- **Base:** `dce256957df71341cd61c685c6ce75dc8baa20ce` | **Head:** `1f67c00cf24ae9e6b6b73375a82b72fec4cb0955`

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · `globals.css:63-64`, `ui.tokens.test.ts:32-33` | `--color-success = #059669` chỉ 3.77:1 trên trắng, dưới 4.5:1; dùng cho chữ status trong 6 file `.tsx`. | **Accepted** — tách: accent giữ `#059669`, success đổi `#047857` (5.48:1), sửa cả test/docs/plugin; commit `7158f548`. |
| I1 | Important · PR body temp | Transcript chưa được dán vào PR #20 và chưa push. | **Accepted** — controller thực hiện ở bước cuối. |
| M1 | Minor · `MOCKUPS.md:112,125` | `--color-secondary` 4.23:1 nếu dùng cho chữ thường. | **Accepted** — thêm ghi chú chỉ dùng nền/shape. |
| M2 | Minor · ledger `progress.md:19` | Task 3 chưa tick dù đã commit. | **Accepted** — controller tick sau khi push. |

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc design doc, plan, ledger và review package chứa commit list, stat và full diff. Plugin nằm ngoài git nên được đọc trực tiếp. Không đẩy, không merge, không sửa working tree.

## Không đánh giá

- Kết quả trực quan của plugin Figma: MCP hết quota, người dùng tự chạy; ghi chưa kiểm chứng.
- Typography Baloo 2 / Comic Neue: design §3 loại trừ; repo không kèm font.
- Hiệu ứng bóng 2 lớp: dời sang `refactor/figma-claymorphism-effects` theo ruling.
- K1-K8, scoring, timer, phân quyền: không đổi trong phạm vi này.

Link entry AI_LOG: `AI_LOG.md` mục đầu tiên `2026-11-30 - Làm mới design system theo UI/UX Pro Max`.
