# Shared Layout and Tokens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gom khung trang, class dùng lại và bảng responsive thành ba thành phần dùng chung, không đổi hành vi và không đưa hex vào `.tsx`.

**Architecture:** `AppShell` nhận tiêu đề, vai trò, mảng nav và children; `ui.ts` export các hằng class; `DataTable` nhận cột, hàng, hàm render và trạng thái view. `TeacherShell`/`AdminShell` và ba bảng trở thành wrapper mỏng, giữ nguyên import ở route.

**Tech Stack:** Next.js 16.4.6, React 19, Tailwind 4, TypeScript 5, Vitest 5, Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-11-30-shared-layout-and-tokens-design.md`

## Global Constraints

- Nhánh `refactor/shared-layout-and-tokens`, tạo từ `origin/main`; không làm việc trên `main`, không merge PR.
- Đọc toàn bộ file trước khi sửa (AGENTS.md §1.2).
- Không có `#hex` trong bất kỳ file `.tsx`; màu chỉ qua `var(--color-*)` từ `src/app/globals.css`.
- Chỉ chữ cái Việt/Anh trong mọi nội dung viết; kiểm tra bằng `npm run check:language`.
- Bộ check từ trạng thái sạch: `rm -rf .next`, `npm ci`, rồi `lint`, `typecheck`, `format:check`, `check:language`, `npm test`, `build`, `typecheck`, `test:e2e`; ghi full output với `EXIT=` vào PR body.
- PR dưới 400 dòng; title theo Conventional Commits; body theo `docs/CONTRIBUTING.md`.
- Giữ `aria-label`, `aria-current`, `role`, `scope`, `min-h-[44px]` và nội dung tiếng Việt.
- Không đụng logic attempt, scoring, timer, phân quyền, mock data hay token màu.

## Review Focus

- Hex lọt vào `.tsx` — kỳ vọng không có; test: Vitest `ui.test.ts` + grep toàn repo trong Task 1.
- Mất `aria-label` trên sidebar hoặc `aria-current` trên `RoleSwitch` — kỳ vọng giữ nguyên; test: E2E `shared-layout.spec.ts` trong Task 2.
- Bản mobile/desktop của bảng lệch dữ liệu — kỳ vọng cùng số hàng; test: E2E `shared-layout.spec.ts` trong Task 3.
- Ép padding chung làm đổi giao diện — kỳ vọng giữ biến thể; test: assertion trong `ui.test.ts` ở Task 1.
- Trạng thái empty/error mất `role="status"`/`role="alert"` — kỳ vọng giữ; test: E2E `?state=empty` và `?state=error` trong Task 3.

---

### Task 1: Module class dùng chung

**Files:**
- Create: `src/features/shared/components/ui.ts`
- Create: `src/features/shared/components/ui.test.ts`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`, `src/features/attempts/components/ResultSummary.tsx`, `src/features/attempts/components/SubmitDialog.tsx`, `src/features/shared/components/ExamCard.tsx`, `src/app/(student)/exams/page.tsx`, `src/app/(auth)/login/page.tsx`, `src/features/teacher/components/ExamCreateForm.tsx`, `src/features/teacher/components/QuestionDetail.tsx`

**Interfaces:**
- Consumes: none.
- Produces: `primaryButton`, `primaryButtonWide`, `secondaryButton`, `navLink`, `link`, `cell`, `control`, `field`, `hint`, `pageTitle` — tất cả là `string`, không chứa `#`, mọi màu là `var(--color-*)`.

- [ ] **Step 1: Viết test failing cho `ui.ts`**

Trong `ui.test.ts`, import `* as ui` rồi viết các test:
- `Object.values(ui).every((value) => typeof value === 'string')`.
- `Object.values(ui).every((value) => !/#[0-9a-fA-F]{3,8}/.test(value))`.
- `primaryButton` và `primaryButtonWide` đều chứa `var(--color-primary)` và khác nhau ở `px-`.
- `secondaryButton` chứa `var(--color-neutral-200)` và `var(--color-primary-soft)`.
- `cell === 'p-2 text-sm'`.

- [ ] **Step 2: Chạy test để thấy fail**

Run: `npm test -- src/features/shared/components/ui.test.ts`
Expected: FAIL vì module chưa tồn tại.

- [ ] **Step 3: Tạo `ui.ts`**

Export đúng mười hằng ở Interfaces. Giữ nguyên chuỗi class hiện có của từng nơi; chỉ thêm `primaryButtonWide` cho chỗ dùng `px-5`. Không thay đổi padding của các chỗ còn lại.

- [ ] **Step 4: Thay class định nghĩa lại bằng import**

Ở mọi file trong Files, xóa `const primary/secondary/button/input/...` trùng và import từ `@/features/shared/components/ui`. Giữ nguyên mọi `className` kết quả; nếu một nơi dùng biến thể khác (vd `px-5`, `px-4`, `w-full`) thì chọn hằng tương ứng hoặc nối hậu tố, không ép về hằng chung.

- [ ] **Step 5: Chạy test và kiểm tra hex**

Run: `npm test -- src/features/shared/components/ui.test.ts` — Expected: PASS.
Run: grep `#hex` trên `*.tsx` — Expected: không có kết quả.

- [ ] **Step 6: Commit**

`git add ...` rồi `git commit -m "refactor(ui): share repeated class tokens"`.

### Task 2: `AppShell` cho giáo viên và admin

**Files:**
- Create: `src/features/shared/components/AppShell.tsx`
- Create: `e2e/shared-layout.spec.ts`
- Modify: `src/features/teacher/components/TeacherShell.tsx`, `src/features/admin/components/AdminShell.tsx`

**Interfaces:**
- Consumes: `navLink`, `pageTitle` từ Task 1; `RoleSwitch` hiện có.
- Produces: `AppShell({ title, role, navItems, navLabel, children })` với `role: 'teacher' | 'admin'`, `navItems: { href: string; label: string }[]`, `navLabel: string`, `children: ReactNode`.

- [ ] **Step 1: Viết E2E failing cho nav dùng chung**

Trong `e2e/shared-layout.spec.ts`, thêm hai test:
- `/teacher/questions`: `getByRole('navigation', { name: 'Điều hướng giáo viên' })` chứa liên kết 'Ngân hàng câu hỏi' và 'Danh sách đề thi'.
- `/admin/users`: `getByRole('navigation', { name: 'Điều hướng quản trị' })` chứa 'Người dùng'.
- Cả hai trang đều có `getByRole('navigation', { name: 'Chuyển đổi vai trò' })`.

- [ ] **Step 2: Chạy E2E để thấy pass trên mã cũ (baseline)**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts`
Expected: PASS — đây là test kiểm chứng hồi quy, không phải red-test vì hành vi cũ đã đúng.

- [ ] **Step 3: Tạo `AppShell.tsx`**

Props như Interfaces. Render đúng cấu trúc hiện tại: `div.min-h-screen.bg-neutral-50` → `header.border-b` chứa `title` và `RoleSwitch` → `div` chứa `nav[aria-label=navLabel]` và `main.min-w-0.flex-1`. Dùng `navLink` cho mỗi item.

- [ ] **Step 4: Đổi hai shell thành wrapper**

`TeacherShell({ children, title })` trả về `<AppShell title={title} role="teacher" navLabel="Điều hướng giáo viên" navItems={...}>{children}</AppShell>`. `AdminShell` tương tự với `role="admin"` và nav của admin. Giữ nguyên export tên và mảng `navItems` cũ.

- [ ] **Step 5: Chạy E2E và typecheck**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts` — Expected: PASS.
Run: `npm run typecheck` — Expected: PASS.

- [ ] **Step 6: Commit**

`git commit -m "refactor(layout): unify teacher and admin shells"`.

### Task 3: `DataTable` cho ba bảng

**Files:**
- Create: `src/features/shared/components/DataTable.tsx`
- Modify: `e2e/shared-layout.spec.ts`
- Modify: `src/features/teacher/components/ExamTable.tsx`, `src/features/teacher/components/QuestionBank.tsx`, `src/features/admin/components/UsersTable.tsx`

**Interfaces:**
- Consumes: `cell`, `link`, `control`, `field`, `primaryButton`, `navLink` từ Task 1.
- Produces: `DataTable<T>({ headings, rows, rowKey, renderCells, renderCard, view, emptyMessage, errorMessage, title, actions })`; `view: 'default' | 'empty' | 'error'`.

- [ ] **Step 1: Thêm E2E cho bảng và trạng thái**

Trong `e2e/shared-layout.spec.ts`, thêm:
- `/teacher/exams`: bảng có 5 `th`; danh sách mobile có cùng số `li` với số `tbody tr` (đếm bằng DOM, không cần visible).
- `/admin/users?state=empty`: có phần tử `role="status"` với nội dung 'Chưa có người dùng'.
- `/admin/users?state=error`: có phần tử `role="alert"` với nội dung 'Không tải được dữ liệu'.

- [ ] **Step 2: Chạy E2E baseline**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts`
Expected: PASS trên mã cũ.

- [ ] **Step 3: Tạo `DataTable.tsx`**

Generic component chứa: `section.space-y-4` với `title` và slot `actions`; thông báo empty/error dùng `role` tương ứng; `table.hidden.md:table` với `thead.bg-neutral-50` và `th className={cell}`; `tbody` map `rows` qua `rowKey`/`renderCells`; `ul.space-y-2.md:hidden` map qua `renderCard`. Không đổi markup của `tr`, `td`, `li`.

- [ ] **Step 4: Đổi ba component dùng `DataTable`**

Mỗi component giữ state/form riêng (tìm kiếm, tạo tài khoản, ẩn câu hỏi) và chỉ truyền `headings`, `rows`, `rowKey`, `renderCells`, `renderCard`, `view`, messages, `title`, `actions`. Không đổi logic mutation mô phỏng.

- [ ] **Step 5: Chạy E2E**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts` — Expected: PASS.

- [ ] **Step 6: Commit**

`git commit -m "refactor(table): share responsive data table"`.

### Task 4: Governance docs và kiểm chứng cuối

**Files:**
- Modify: `docs/DEPLOY.md`, `docs/HANDOVER.md`, `AI_LOG.md`, `docs/superpowers/specs/2026-11-30-shared-layout-and-tokens-design.md`
- Create: PR body tạm trong temp.

**Interfaces:**
- Consumes: kết quả Task 1-3.

- [ ] **Step 1: Cập nhật trạng thái docs**

Trong `DEPLOY.md` và `HANDOVER.md`: thay cụm "chưa có run URL" bằng run `46122988347` với bốn job pass; ghi rõ merge #19 dùng quyền admin của `khanhtung2410` lúc `2026-11-30T02:56:29Z`, required checks vẫn enforce, protection khôi phục `approvals=1`, contexts `["static","test","build","e2e"]`, strict. Đổi trạng thái design doc thành `đã duyệt`.

- [ ] **Step 2: Thêm entry AI_LOG**

Prepend entry mới theo format cũ: prompt nguyên văn, đã tự kiểm chứng, "AI sai ở đâu" (nhầm khi cho CI chưa từng chạy; nhầm khi gọi script `audit:production`), findings/review, limitations. Kiểm tra `---` và header `##` trước đó vẫn còn.

- [ ] **Step 3: Chạy full check từ trạng thái sạch**

Dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, xoá `.next` rồi chạy `npm ci` và tám lệnh ở Global Constraints. Lưu toàn bộ stdout/stderr kèm `EXIT=`.

- [ ] **Step 4: Kiểm tra ngôn ngữ và hex**

Run: `npm run check:language` và grep `#hex` trên `*.tsx` — Expected: sạch.

- [ ] **Step 5: Review và mở PR**

Chạy `requesting-code-review`, lưu kết quả vào `docs/reviews/2026-11-30-shared-layout.md` theo template; xử lý finding. Push branch rồi `gh pr create` với body chứa full output. Không merge.

## Execution Handoff

Execution method chưa được cung cấp cho plan này. Sau khi duyệt plan, hỏi người dùng chọn `subagent-driven` hay `native`; khuyến nghị `native` vì ba task first ba class/component độc lập, đã có E2E làm baseline, và lỗi sót sẽ được một reviewer toàn nhánh bắt ở cuối.
