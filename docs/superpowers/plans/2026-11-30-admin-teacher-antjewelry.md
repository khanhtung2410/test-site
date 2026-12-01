# Admin Teacher Ant Jewelry Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đổi khung admin/giáo viên sang sidebar trái + header sticky + drawer mobile theo mẫu ant-jewelry, kèm PageHeader/SectionCard/StatusBadge dùng chung.

**Architecture:** `AppShell` trở thành client component quản lý drawer và active nav; các component hiển thị dùng chung tách riêng trong `src/features/shared/components/`; trang admin/giáo viên chỉ đổi markup, giữ props/logic.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, Playwright 1.65 (chromium 1440×900 + Pixel 7 412×839).

**Spec:** `docs/superpowers/specs/2026-11-30-admin-teacher-antjewelry-design.md`

## Global Constraints

- Nhánh `design/admin-teacher-antjewelry` từ `origin/main`; mở PR mới, **không merge** khi chưa có lệnh.
- Không đổi student/attempt pages, logic, mock data, phân quyền, chấm điểm, timer hay K1-K8.
- Không có `#hex` trong `.tsx`; chữ cái Việt/Anh; `check:language` sạch.
- Giữ `aria-label`, `aria-current`, `role`, `min-h-[44px]` và nội dung tiếng Việt.
- Output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.

## Review Focus

- Sidebar desktop cố định, item active đúng route — Task 2 E2E.
- Drawer mobile mở/đóng bằng nút, Escape, backdrop; focus quay lại nút mở — Task 2 E2E.
- Không tràn ngang ở Pixel 7 — Task 2 E2E.
- Tiêu đề uppercase, bảng nằm trong section có header, badge có chữ — Task 3 E2E.
- PageHeader/SectionCard/StatusBadge dùng được ở cả admin và giáo viên — Task 1 + Task 3.

---

### Task 1: Component dùng chung

**Files:**
- Create: `src/features/shared/components/PageHeader.tsx`
- Create: `src/features/shared/components/SectionCard.tsx`
- Create: `src/features/shared/components/StatusBadge.tsx`

**Interfaces:**
- `PageHeader({ title, description?, actions? }: { title: string; description?: string; actions?: ReactNode })`
- `SectionCard({ title, meta?, children }: { title: string; meta?: ReactNode; children: ReactNode })`
- `StatusBadge({ tone, children }: { tone: 'success' | 'warning' | 'danger' | 'neutral'; children: ReactNode })`

- [ ] **Step 1: Viết test failing** — unit test kiểm tra mỗi component export đúng props và render chữ/tone; chạy `npm test` thấy FAIL.
- [ ] **Step 2: Implement** — dùng token `var(--color-*)`, `font-mono uppercase tracking-[0.08em]` cho heading, `rounded-lg` cho section, pill badge có chữ đi kèm màu.
- [ ] **Step 3: Chạy test** — Expected PASS; `lint`, `typecheck`, `format:check`, `check:language` EXIT=0.
- [ ] **Step 4: Commit** — `git commit -m "feat(ui): add admin page and section primitives"`.

### Task 2: AppShell sidebar và drawer

**Files:**
- Modify: `src/features/shared/components/AppShell.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: `RoleSwitch`, `navLink`; props giữ nguyên `title`, `role`, `navItems`, `navLabel`, `children`.

- [ ] **Step 1: Viết E2E failing** — desktop 1440×900: sidebar `aside` visible, item active có `aria-current="page"`, không còn nav ngang cũ; Pixel 7: nút "Mở điều hướng" mở drawer, Escape đóng, không tràn ngang. Chạy focused E2E thấy FAIL.
- [ ] **Step 2: Implement** — `'use client'`, `useState` + `usePathname`, `useEffect` Escape, sidebar fixed `w-72`, backdrop, header sticky, `lg:pl-72`, `aria-expanded`/`aria-controls`, focus quay lại nút mở. Giữ `min-h-[44px]` trên mọi nút.
- [ ] **Step 3: Chạy focused E2E** — Expected PASS; các test cũ vẫn pass.
- [ ] **Step 4: Commit** — `git commit -m "feat(layout): add ant jewelry style admin sidebar"`.

### Task 3: Áp dụng vào trang admin/giáo viên

**Files:**
- Modify: `src/features/admin/components/UsersTable.tsx`, `src/app/(admin)/admin/users/[userId]/page.tsx`
- Modify: `src/features/teacher/components/ExamTable.tsx`, `QuestionBank.tsx`, `QuestionDetail.tsx`, `ExamCreateForm.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: Task 1 components; không đổi props của các component hiện có.

- [ ] **Step 1: Viết E2E failing** — `/admin/users` có `h1` uppercase và bảng nằm trong `section` có `h2`; `/teacher/questions` tương tự; badge trạng thái có chữ "Đang dùng"/"Đã khóa". Chạy thấy FAIL.
- [ ] **Step 2: Implement** — thay tiêu đề/bảng tự dựng bằng `PageHeader` + `SectionCard` + `StatusBadge`; giữ logic filter/form/state nguyên vẹn.
- [ ] **Step 3: Chạy E2E both projects** — Expected PASS.
- [ ] **Step 4: Commit** — `git commit -m "feat(admin): apply shared page and section layout"`.

### Task 4: Kiểm chứng cuối và PR

**Files:** `docs/superpowers/specs/2026-11-30-attempt-mockup-parity-design.md`, `AI_LOG.md`

- [ ] **Step 1: Sửa docs** — dòng Pixel 7 `412×915` → `412×839`; thêm AI_LOG entry với prompt nguyên văn, self-verification, AI sai, limitations.
- [ ] **Step 2: Bộ check từ sạch** — `rm -rf .next`, `npm ci`, lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `test:e2e`; full output kèm `EXIT=`.
- [ ] **Step 3: Mở PR** bằng `gh`, body chứa full output; **không merge**.

## Execution Handoff

Execution method chưa được cung cấp. Sau khi duyệt, hỏi chọn `subagent-driven` hay `native`; khuyến nghị `subagent-driven` vì 3 task đầu có E2E riêng và dễ review độc lập.
