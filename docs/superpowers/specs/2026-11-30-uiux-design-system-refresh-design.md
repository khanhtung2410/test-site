# Design: Làm mới design system theo UI/UX Pro Max (Figma + web)

- **Trạng thái:** đã duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `refactor/shared-layout-and-tokens` (PR #20)
- **Nguồn gợi ý:** `ui-ux-pro-max --design-system "exam quiz education student"` → Claymorphism, palette tím, key effects mềm.
- **Giới hạn môi trường:** Figma MCP báo hết quota Starter; dùng plugin local trong `figma-plugin/` do người dùng tự chạy trong Figma desktop.

## 1. Ý định

Người dùng muốn áp dụng design system từ UI/UX Pro Max cho **cả mockup Figma và CSS web**, thay vì giữ nguyên palette xanh của mockup cũ. Mình đã rõ ràng báo rằng kết quả search là palette tím Claymorphism và người dùng vẫn chọn đổi.

## 2. Mục tiêu

- Web: `src/app/globals.css` có bộ token mới theo 4 lớp `raw → primitive → semantic → component`, giữ alias `--color-*` để không phải sửa hàng loạt file `.tsx`.
- Figma: có plugin local mới ánh xạ màu cũ sang màu mới trên các frame mockup; người dùng chạy thủ công rồi export ảnh.
- Docs: `docs/MOCKUPS.md` cập nhật bảng design token mới; `AI_LOG.md` ghi rõ quyết định và giới hạn.
- Giữ nguyên khả năng truy cập: tương phản tối thiểu 4.5:1, focus ring rõ, vùng bấm 44px.

## 3. Không làm

- Không đổi logic attempt, chấm điểm, timer, phân quyền, mock data hay K1-K8.
- Không đổi typography: Baloo 2 / Comic Neue không có sẵn trong repo và cần kiểm tra trong Figma; giữ font hiện tại, ghi là phần còn lại. Đây là quyết định của mình để không phá build CI.
- Không tự chạy plugin Figma (cần Figma desktop + người dùng thao tác).
- Không merge PR.

## 4. Ràng buộc

- Không có `#hex` trong `.tsx`; hex chỉ nằm ở lớp `raw` trong `globals.css` và trong mã plugin local (ngoài git).
- Chữ cái Việt/Anh trong mọi nội dung repo; `check:language` sạch.
- Plugin nằm trong `figma-plugin/` đã bị `.gitignore` loại trừ — không tính vào PR.
- Mọi thay đổi repo vẫn nằm trên nhánh PR #20; bộ check từ trạng thái sạch phải `EXIT=0`.

## 5. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | Plugin local mới + token CSS 4 lớp + docs | Làm được cả Figma lẫn web dù MCP hết quota; cần người dùng chạy plugin. |
| B | Dùng Figma MCP trực tiếp | Bị chặn bởi quota Starter; không khả thi ngay. |
| C | Chỉ đổi web | Không đáp ứng yêu cầu đổi cả Figma. |

## 6. Bảng ánh xạ màu đề xuất

| Token web hiện tại | Giá trị cũ | Giá trị mới | Ghi chú |
|---|---|---|---|
| `--color-primary` | `#2563eb` | `#7c3aed` | violet-600 từ UI/UX Pro Max |
| `--color-primary-hover` | `#1d4ed8` | `#6d28d9` | violet-700, đậm hơn khi hover |
| `--color-primary-soft` | `#eff6ff` | `#f5f3ff` | violet-50 |
| `--color-secondary` | `#475569` | `#8b5cf6` | violet-500 |
| `--color-accent` | `#d97706` | `#059669` | accent xanh lá từ tool |
| `--color-success` | `#15803d` | `#047857` | tách AA: `#059669` giữ cho accent/fill (3.77:1), `#047857` dùng cho chữ và badge trắng trên nền success (5.48:1) |
| `--color-error` | `#b91c1c` | `#dc2626` | destructive từ tool |
| `--color-warning` | `#b45309` | `#b45309` | giữ để đảm bảo tương phản trên nền nhạt |
| `--color-background` / `--color-neutral-50` | `#f8fafc` | `#faf5ff` | nền violet-50 |
| `--color-surface` / `--color-neutral-0` | `#ffffff` | `#ffffff` | giữ |
| `--color-border` / `--color-neutral-200` | `#e2e8f0` | `#efe7fc` | border violet-100 |
| `--color-neutral-600` | `#475569` | `#475569` | muted foreground từ tool |
| `--color-neutral-900` | `#0f172a` | `#0f172a` | foreground từ tool |

Plugin Figma dùng bảng trên để thay fill/stroke theo hex cũ. Các màu phái sinh không nằm trong bảng (ví dụ `#dbeafe` của option được chọn) được ánh xạ sang `#ede9fe` (violet-100) và chữ `#5b21b6` (violet-800).

## 7. Chi tiết web

`globals.css`: khai báo `--raw-*`, `--primitive-*`, `--semantic-*`, rồi `--color-*` làm alias tương thích; thêm `@theme inline` ánh xạ font và token; giữ rule toàn cục đã thống nhất ở phương án A trước đó (header border, focus-visible, transition 150ms, reduced-motion). Không sửa file `.tsx`.

## 8. Chi tiết plugin Figma

Tạo `figma-plugin/apply-uiux/{code.js,manifest.json}` theo mẫu `figma-plugin/recolor/`:

- Chạy `figma.loadAllPagesAsync()`, lọc frame theo regex `^(0[1-5]|02[bc]|D[1-6]|L[12]|S[1-7]) ·`.
- Với mỗi node, thay `fills`/`strokes` SOLID có hex nằm trong bảng ánh xạ; cập nhật text fill tương ứng.
- Đổi corner radius của card/nút từ 8/12 sang 16/24 theo Claymorphism, thêm shadow mềm 2 lớp (`Figma paint` hiệu ứng) cho card.
- Trả về số paint/node đã đổi qua `figma.notify`/`figma.closePlugin`.
- `manifest.json`: `editorType: ["figma"]`, `documentAccess: "dynamic-page"`, `networkAccess.allowedDomains: ["none"]`.

Sau khi chạy plugin, dùng plugin `export` có sẵn để ghi ảnh vào `docs/mockups/`; nếu người dùng chưa chạy, phần Figma ghi rõ **chưa kiểm chứng**.

## 9. Kiểm chứng

- Repo: `rm -rf .next && npm ci` rồi lint, typecheck, format:check, check:language, `npm test`, build, `test:e2e`; grep hex trong `.tsx` vẫn sạch.
- Figma: chỉ kiểm chứng được sau khi người dùng import/chạy plugin và export ảnh; trước đó không tuyên bố đã đổi mockup.
- Cập nhật `docs/MOCKUPS.md` với bảng token mới và dòng trạng thái Figma.
- Không merge.

## 10. Việc còn lại cho người Implement

- Đọc toàn bộ file trước khi sửa.
- Giữ nguyên cấu trúc entry AI_LOG; ghi rõ đây là quyết định đổi palette do người dùng yêu cầu, không phải lỗi phát hiện tự động.
- Không đụng vào `figma-plugin/` trong PR vì thư mục đã bị ignore.
