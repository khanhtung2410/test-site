# Design: Chuẩn hóa font theo mockup

- **Trạng thái:** chờ duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `design/admin-teacher-antjewelry` (PR #21 mở, chưa merge)
- **Nguồn:** `docs/MOCKUPS.md` mục Design tokens — heading Lexend, body Source Sans 3.

## 1. Ý định

Người dùng muốn chuẩn hóa font. Hiện web dùng system stack và một số heading admin dùng `font-mono` để gợi cảm giác ant-jewelry; cần một bộ font duy nhất, có token, khớp mockup.

## 2. Mục tiêu

- Có `--font-heading` (Lexend) và `--font-body` (Source Sans 3) trong `globals.css`, được mọi nơi dùng thay vì khai báo rời rạc.
- Tải font qua `@import` Google Fonts ở runtime (không dùng `next/font` để không phụ thuộc network lúc build/CI).
- Body dùng font body; mọi `h1`–`h6`, nav/button heading dùng font heading; thay `font-mono` trong component admin bằng token mới.

## 3. Không làm

- Không đổi nội dung, layout, màu sắc hay logic.
- Không thêm file font vào repo; không dùng `next/font` (tránh build offline fail).
- Không merge PR #21.

## 4. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | CSS token + Google `@import` runtime + thay `font-mono` bằng `font-heading` | Khớp mockup, build không cần network. |
| B | `next/font/google` | Tốt cho tối ưu nhưng build cần tải font; CI có thể fail offline. |
| C | Chỉ token, giữ system stack | Không đáp ứng "theo mockup". |

## 5. Chi tiết

- `globals.css`: thêm `@import url('https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap');` trước `@import 'tailwindcss';`.
- Thêm `--font-heading: 'Lexend', system-ui, sans-serif;` và `--font-body: 'Source Sans 3', system-ui, sans-serif;` vào lớp token; ánh xạ trong `@theme inline` (`--font-sans`, `--font-heading`).
- `body { font-family: var(--font-body); }`; `h1,h2,h3,h4,h5,h6,nav,button { font-family: var(--font-heading); }` — giữ uppercase/tracking hiện có nếu component đã có.
- Thay class `font-mono` trong `PageHeader`, `SectionCard`, `AppShell` bằng `font-[family-name:var(--font-heading)]`; `StatusBadge` và `RoleSwitch` không có class font nên không phải sửa, quy tắc `nav, button` lo phần còn lại. Ghi chú: `font-[var(--font-heading)]` bị Tailwind 4 hiểu là `font-weight`, nên phải dùng tiền tố `family-name:`.
- Đặt `body` và quy tắc heading trong `@layer base` để utility Tailwind vẫn thắng khi cần (ví dụ `font-mono` cho đồng hồ).
- Giữ fallback system nếu Google Fonts không tải được.

## 6. Kiểm chứng

- Unit/E2E: computed `fontFamily` của `body` chứa `Source Sans 3`, của `h1` chứa `Lexend`; không còn class `font-mono` trong các component admin đã sửa.
- E2E chỉ kiểm tra stack khai báo và token, không khẳng định file font đã tải: CI có thể offline và việc tải font là hành vi runtime của trình duyệt. Nếu cần kiểm tra tải thật, làm ở PR có kiểm soát network.
- Bộ check từ sạch với full output + `EXIT=`; push PR #21; không merge.
