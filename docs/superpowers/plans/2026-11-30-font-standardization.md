# Font Standardization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Áp dụng Lexend (heading) và Source Sans 3 (body) đồng bộ qua token CSS, thay các class font rời rạc ở admin/giáo viên.

**Architecture:** `globals.css` khai báo token font + Google `@import` runtime; `body` và heading dùng token; component admin thay `font-mono` bằng token. Không dùng `next/font` để build không cần network.

**Tech Stack:** Tailwind 4, Next.js 16, Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-11-30-font-standardization-design.md`

## Global Constraints

- Nhánh `design/admin-teacher-antjewelry`, PR #21 đang mở; **không merge**.
- Không đổi nội dung, layout, màu sắc hay logic.
- Không thêm file font; không dùng `next/font`.
- Không có `#hex` trong `.tsx`; chữ cái Việt/Anh; `check:language` sạch.
- Output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.

## Review Focus

- `body` computed font chứa `Source Sans 3` — Task 1 E2E.
- `h1` computed font chứa `Lexend` — Task 1 E2E.
- Không còn class `font-mono` trong 4 component admin — Task 1 unit/grep.
- Google `@import` không làm build fail offline — Task 2 check.
- Fallback hệ thống vẫn có nếu font không tải — Task 1 grep token.

---

### Task 1: Token font và adoption

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/features/shared/components/PageHeader.tsx`, `SectionCard.tsx`, `AppShell.tsx` (`StatusBadge` và `RoleSwitch` không có class font nên không phải sửa)
- Modify: `e2e/shared-layout.spec.ts`

- [x] **Step 1: Viết test failing** — E2E kiểm tra computed `fontFamily` của `body` chứa `Source Sans 3` và của `h1` chứa `Lexend`; unit/grep kiểm tra `--font-heading`/`--font-body` tồn tại và các component admin đã sửa không còn `font-mono`. Chạy thấy FAIL.
- [x] **Step 2: Implement** — thêm `@import` Google Fonts trước `@import 'tailwindcss'`; thêm token font + `@theme inline`; `body`/heading dùng token; thay `font-mono` bằng class dùng token.
- [x] **Step 3: Chạy test** — focused E2E, `npm test`, `lint`, `typecheck`, `format:check`, `check:language` EXIT=0.
- [x] **Step 4: Commit** — `git commit -m "style(fonts): standardize Lexend and Source Sans 3"`.

### Task 2: Kiểm chứng cuối và PR #21

**Files:** `AI_LOG.md`

- [x] **Step 1: AI_LOG entry** với prompt nguyên văn, self-verification, AI sai, limitations.
- [x] **Step 2: Bộ check từ sạch** (`rm -rf .next`, `npm ci`, lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `test:e2e`) kèm `EXIT=`.
- [x] **Step 3: Push PR #21, cập nhật body; không merge.**

## Execution Handoff

Execution method chưa được cung cấp. Khuyến nghị `native` vì thay đổi nhỏ, chủ yếu CSS + class, đã có E2E làm baseline.
