# Design: Gom layout dùng chung và token màu

- **Trạng thái:** đã duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `refactor/shared-layout-and-tokens` (từ `origin/main`)
- **Liên quan:** PR #19 đã merge (`ea129ea`); PR #18 đã đóng do trùng nội dung.

## 1. Ý định và lý do

Mã mock UI hiện lặp ở ba mức: khung trang của giáo viên/admin, chuỗi class Tailwind cho nút/ô/link, và cấu trúc bảng responsive. Người dùng yêu cầu gom các phần dùng chung thành một layout dùng lại và không đưa màu hex vào file `.tsx`.

Rà soát thực tế: **không có giá trị `#...` nào trong file `.tsx`** (đã kiểm tra toàn repo). Tất cả màu đã đi qua biến `var(--color-*)` trong `src/app/globals.css`. Yêu cầu hex vì thế là ràng buộc giữ nguyên, không phải công việc cần sửa.

## 2. Mục tiêu

- Có một `AppShell` duy nhất cho khung trang có sidebar (giáo viên và admin).
- Có một module `ui.ts` duy nhất chứa các chuỗi class dùng lại, được mọi component import.
- Có một `DataTable` duy nhất cho mẫu "bảng trên md+ / danh sách thẻ trên mobile" dùng bởi `ExamTable`, `QuestionBank`, `UsersTable`.
- Giữ nguyên markup, nhãn a11y, nội dung tiếng Việt và kết quả E2E hiện tại.
- Cập nhật docs cho trạng thái sau merge #19: bypass bảo vệ nhánh và run URL CI.

## 3. Không làm

- Không đổi logic nghiệp vụ, mock data, phân quyền, chấm điểm, đồng hồ hay attempt (K1-K8).
- Không gộp `StudentHeader` vào `AppShell`: nó là header trong trang, có avatar và tiêu đề riêng, không có sidebar. Không gộp `AttemptHeader`: nó chứa điều khiển làm bài và `Timer`.
- Không đổi `globals.css`, không đổi design token, không thêm hex vào `.tsx`.
- Không merge PR; PR mới chỉ mở.

## 4. Ràng buộc

- AGENTS.md §1, §7, §9: branch từ `origin/main`, bộ check từ trạng thái sạch, chỉ chữ cái Việt/Anh, PR dưới 400 dòng.
- AGENTS.md §8: ghi rõ việc bypass branch protection khi merge #19 (ai làm, thời điểm, required checks vẫn xanh và protection đã khôi phục).
- A11y là bắt buộc: giữ `aria-label`, `role`, `scope`, `aria-current`, `min-h-[44px]`.

## 5. Cách tiếp cận đã cân nhắc

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | `AppShell` + `ui.ts` + `DataTable` | Triệt để nhất; ba nhóm trùng lặp biến mất; vẫn nằm trong ngân sách dưới 400 dòng. |
| B | Chỉ `AppShell` + `ui.ts` | Rủi ro thấp hơn nhưng ba bảng vẫn lặp ~60 dòng mỗi bảng. |
| C | Chỉ `AppShell` | Tối giản; không giải quyết class và bảng trùng lặp. |

Chọn A vì người dùng yêu cầu gom mọi component trùng logic hoặc bố cục, và ba nhóm trên đều có cùng cấu trúc, không cần đổi hành vi.

## 6. Thiết kế chi tiết

### 6.1. `AppShell`

Đặt tại `src/features/shared/components/AppShell.tsx`. Nhận:

- `title: string` — tên vai trò hiển thị ở header.
- `role: 'teacher' | 'admin'` — truyền vào `RoleSwitch`.
- `navItems: { href: string; label: string }[]` — danh sách liên kết sidebar.
- `navLabel: string` — giá trị `aria-label` của nav.
- `children: ReactNode`.

Kết cấu giữ nguyên như `TeacherShell`/`AdminShell` hiện tại. `TeacherShell` và `AdminShell` trở thành wrapper mỏng gọi `AppShell` để không đổi import ở route layout.

### 6.2. `ui.ts`

Đặt tại `src/features/shared/components/ui.ts`, export các hằng:

- `primaryButton`, `secondaryButton`, `navLink`, `link`, `cell`, `control`, `field`, `hint`, `primaryButtonWide`, `pageTitle`.

`primaryButtonWide` là biến thể nút chính rộng hơn (`px-5`); `pageTitle` là class tiêu đề dùng chung ở các trang và header. Mọi giá trị màu trong chuỗi đều là `var(--color-*)`, không có hex. Các file hiện tại import thay vì định nghĩa lại. Không đổi padding khi nó có ý nghĩa thị giác (ví dụ `px-4` so với `px-5`): dùng biến thể có hậu tố thay vì ép một giá trị chung.

### 6.3. `DataTable`

Đặt tại `src/features/shared/components/DataTable.tsx`. API generic:

- `headings: string[]`
- `rows: T[]`
- `rowKey: (row: T) => string`
- `renderCells: (row: T) => ReactNode[]`
- `renderCard: (row: T) => ReactNode`
- `view: 'default' | 'empty' | 'error'`
- `emptyMessage: string`, `errorMessage: string`

Component này chứa: phần header `h1` và `actions` do caller truyền qua `children` (slot trên bảng), thông báo empty/error, bảng `md:table`, danh sách `md:hidden`. `ExamTable`, `QuestionBank`, `UsersTable` chỉ còn khai báo cột và hàm render.

### 6.4. Cập nhật docs

- `docs/DEPLOY.md` và `docs/HANDOVER.md`: thay cụm "chưa có run URL" bằng run `46122988347` (bốn job pass); ghi bypass approval khi merge #19 thực hiện bởi `khanhtung2410` lúc `2026-11-30T02:56:29Z`, required checks vẫn được enforce, protection khôi phục `approvals=1`.
- `AI_LOG.md`: thêm entry mới theo format cũ, nêu rõ AI đã nhầm khi cho rằng CI chưa từng chạy.

## 7. Kiểm chứng

Chạy từ `rm -rf .next && npm ci` bằng Node `spawnSync`, UTF-8, `NO_COLOR=1`: `lint`, `typecheck`, `format:check`, `check:language`, `npm test`, `build`, `typecheck`, `test:e2e`. Ngoài ra grep `.tsx` để chứng minh không có hex. Đ full output và `EXIT=` vào PR body. Không merge.

## 8. Việc còn lại cho người Implement

- Đọc toàn bộ file trước khi sửa (AGENTS.md §1.2).
- Giữ nguyên thứ tự import theo Prettier/ESLint.
- Chạy `requesting-code-review` trước khi mở PR, lưu review theo `docs/reviews/TEMPLATE.md`.
