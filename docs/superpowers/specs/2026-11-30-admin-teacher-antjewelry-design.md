# Design: Thiết kế lại admin và giáo viên theo ngôn ngữ ant-jewelry

- **Trạng thái:** chờ duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `design/admin-teacher-antjewelry` (từ `origin/main` sau PR #20)
- **Tham chiếu:** `D:\thuc tap\ant-jewelry\src\features\admin\components\admin-shell.tsx`, `admin-page-header.tsx`, `admin-table-section.tsx`, `status-badge.tsx`, `form-controls.tsx`, `src\app\globals.css`.

## 1. Ý định

Người dùng muốn học cấu trúc/quy ước của dự án `ant-jewelry` rồi thiết kế lại khu vực quản trị và giáo viên của web thi trắc nghiệm. Phạm vi là **web**, không đụng Figma.

## 2. Những gì học được từ ant-jewelry

- Sidebar **cố định bên trái** (desktop `lg:translate-x-0`, widths `w-72`), nền đậm, nav item có icon + `aria-current`, trạng thái active/hover rõ.
- Mobile dùng drawer: backdrop, `aria-expanded`/`aria-controls`, nút đóng, Escape để đóng, focus quay lại nút mở.
- Header **sticky** trên content, có nút mở nav (mobile), tiêu đề ngắn, thông tin người dùng.
- Container `mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8`.
- Tiêu đề trang dùng font heading uppercase, tracking ~0.08em; bảng nằm trong `section` có header riêng (`AdminTableSection`); badge trạng thái dạng pill (`StatusBadge`); input có label/hint/error rõ (`FormField`).
- Token CSS phân lớp và component chỉ dùng token — web hiện tại đã có 4 lớp tương tự.

## 3. Hiện trạng web này

`AppShell` dùng nav ngang ở đầu trang cho cả giáo viên/admin, RoleSwitch nằm trong header; nội dung là bảng/card tự dựng trong từng component. Chưa có drawer mobile, chưa có page header/section header dùng chung, chưa có active nav rõ ràng.

## 4. Mục tiêu

- `AdminShell`/`TeacherShell` (đều đi qua `AppShell`) có sidebar trái cố định trên desktop, drawer trên mobile, header sticky và role switch.
- Có component dùng chung `PageHeader`, `SectionCard`, `StatusBadge` theo mẫu ant-jewelry.
- Bảng/card của admin/giáo viên nằm trong `SectionCard` có tiêu đề + meta; giữ responsive table/card hiện có.
- Giữ palette tím hiện tại; không đổi student/attempt pages.

## 5. Không làm

- Không đổi logic, dữ liệu mock, phân quyền thật, chấm điểm, timer hay K1-K8.
- Không đổi Figma/ảnh mockup (MCP hết quota; người dùng chọn chỉ web).
- Không đổi font (không có file font trong repo); dùng `font-mono uppercase tracking-[0.08em]` để gợi cảm giác heading của ant-jewelry.
- Không merge PR mới khi chưa có lệnh.

## 6. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | Đổi `AppShell` thành sidebar + header sticky + drawer; thêm PageHeader/SectionCard/StatusBadge; áp vào trang admin/giáo viên | Đúng yêu cầu "theo ngôn ngữ ant-jewelry", vẫn dùng token cũ. |
| B | Chỉ đổi `AppShell`, giữ bảng/card cũ | Ít việc nhưng chưa giống mẫu. |
| C | Viết CSS override toàn cục | Dễ lệch a11y và khó bảo trì; loại. |

## 7. Chi tiết

### 7.1. `AppShell`

- Trở thành `'use client'` để quản lý `sidebarOpen`; dùng `usePathname` để xác định active item.
- Props giữ nguyên tên: `title`, `role`, `navItems`, `navLabel`, `children`. Có thể thêm `footerLabel?` cho tên người dùng mock.
- Sidebar: `fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw]`, nền `var(--color-primary)` (đậm), chữ `var(--color-surface)`; mỗi item là `Link` có `aria-current={active ? 'page' : undefined}`, hover `bg-[var(--color-primary-hover)]`, active `bg-[var(--color-primary-soft)] text-[var(--color-primary)]` hoặc nền trắng chữ tím (chọn biến thể có tương phản ≥4.5:1).
- Mobile: backdrop button `aria-label="Đóng điều hướng"`, sidebar ẩn bằng `-translate-x-full`, header có nút `aria-label="Mở điều hướng"` với `aria-expanded`/`aria-controls`; Escape đóng; focus quay lại nút mở.
- Header sticky `top-0 z-30 border-b`, chứa `title` (uppercase, tracking) và `RoleSwitch`; nội dung `lg:pl-72`.
- Vùng bấm tối thiểu 44px; focus ring giữ từ CSS toàn cục.

### 7.2. Component dùng chung

- `PageHeader({ title, description?, actions? })`: `h1 font-mono uppercase tracking-[0.08em] text-2xl`, mô tả `text-sm text-[var(--color-neutral-600)]`, actions bên phải.
- `SectionCard({ title, meta?, children })`: `section overflow-hidden rounded-lg border border-[var(--color-border)]`, header `border-b px-4 py-3` với `h2 font-mono uppercase text-sm tracking-[0.08em]`.
- `StatusBadge({ tone, children })`: pill `rounded-full px-2 py-1 text-xs`, tone `success`/`warning`/`danger`/`neutral` dùng token có sẵn, kèm chữ (không chỉ màu).

### 7.3. Áp dụng

- `UsersTable`, `QuestionBank`, `ExamTable`, `QuestionDetail`, `ExamCreateForm`, trang chi tiết user/exam dùng `PageHeader` + `SectionCard` + `StatusBadge` thay cho tiêu đề/bảng tự dựng.
- Giữ nguyên props và logic của các component này; chỉ đổi markup/class hiển thị.

## 8. Kiểm chứng

- E2E: desktop 1440×900 sidebar hiển thị, item active đúng route, không có nav ngang cũ; Pixel 7 nút mở/đóng drawer + Escape, không tràn ngang.
- E2E: tiêu đề trang uppercase, bảng nằm trong section có header, badge có chữ.
- Bộ check từ sạch với full output + `EXIT=`; tạo PR mới (không merge).

## 9. Việc còn lại cho Implement

- Đọc toàn bộ file trước khi sửa; không đổi file `.tsx` student/attempt.
- GIữ `aria-label`, `aria-current`, `role`, `min-h-[44px]`; `check:language` sạch.
- Sửa luôn dòng Pixel 7 `412×915 → 412×839` trong `docs/superpowers/specs/2026-11-30-attempt-mockup-parity-design.md` đang còn sót trên `main`.
