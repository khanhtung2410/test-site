# Attempt Mockup Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khớp trang làm bài với mockup D2/D3 (timer card, nút Nộp bài trong sidebar, bo góc 8px, bỏ "Lưu & thoát") và chạy E2E ở desktop 1440×900 lẫn Pixel 7 412×839.

**Architecture:** Thêm phần tử hiển thị vào sidebar hiện có trong `AttemptView`; giữ `Timer` và handler `onSubmit` dùng chung với header; mở rộng `playwright.config.ts` với project `pixel7` và đổi project desktop lên 1440×900.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, Playwright 1.65 (`devices['Pixel 7']` = 412×839).

**Spec:** `docs/superpowers/specs/2026-11-30-attempt-mockup-parity-design.md`

## Global Constraints

- Nhánh `refactor/shared-layout-and-tokens`, PR #20 đang mở; **không merge**.
- Không đổi logic attempt, timer, chấm điểm, snapshot hay K1-K8; chỉ hiển thị dữ liệu có sẵn.
- Không có `#hex` trong `.tsx`; chữ cái Việt/Anh; `check:language` sạch.
- Giữ `aria-label`, `role`, `min-h-[44px]`, tiếng Việt và lưới `minmax(44px,1fr)` (không tràn/chồng).
- Output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.

## Review Focus

- Sidebar có timer card, bộ đếm và nút Nộp bài ở desktop — Task 1 E2E.
- Nút "Lưu & thoát" không còn trong header — Task 1 E2E.
- Nút số câu `borderRadius = 8px` nhưng vẫn ≥44px và không tràn — Task 1 E2E.
- Pixel 7 không tràn ngang, nút "Câu" mở/đóng bottom sheet — Task 2 E2E.
- Cả 2 project chạy được toàn bộ test cũ — Task 2.

---

### Task 1: Sidebar theo mockup và bỏ nút cũ

**Files:**
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`
- Modify: `src/features/attempts/components/QuestionNavigator.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: `Timer`, `primaryButton`, state `answered`/`index` hiện có.
- Produces: không đổi props; handler `onSubmit` dùng chung.

- [ ] **Step 1: Viết E2E failing**

Thêm test desktop 1440×900 vào `e2e/shared-layout.spec.ts`: `/attempts/e-1` có text "THỜI GIAN CÒN LẠI", "Sắp hết giờ" (khi dùng `?state=near`), dòng `/30 đã trả lời`, nút "Nộp bài" thứ hai trong `aside`, không còn nút "Lưu & thoát", và nút số câu có `borderRadius === 8px`. Chạy focused E2E để thấy FAIL.

- [ ] **Step 2: Implement**

Trong `AttemptView.tsx`, chèn timer card trước `QuestionNavigator` trong `<aside>`: tiêu đề viết hoa, `<Timer ... />`, nhãn "Sắp hết giờ" khi `view === 'near'`, dòng `${answered.length}/${questions.length} đã trả lời`, thanh tiến độ dùng `style={{ width: ... }}` với `bg-[var(--color-primary)]`; thêm nút "Nộp bài" `primaryButton` sau lưới gọi cùng handler. Thêm dòng "Nhấn số để chuyển nhanh giữa các câu" và bộ đếm vào đầu danh sách câu. Trong `AttemptHeader.tsx`, bỏ nút "Lưu & thoát" và prop `onExit` tương ứng (cập nhật caller). Trong `QuestionNavigator.tsx`, đổi `rounded-2xl` trên nút số thành `rounded-lg`; giữ `border-2` và màu cờ warning.

- [ ] **Step 3: Chạy test**

Run focused E2E — Expected: PASS, các test cũ vẫn pass.

- [ ] **Step 4: Commit**

`git commit -m "feat(attempt): align attempt screen with D2 mockup"`.

### Task 2: E2E desktop và Pixel 7

**Files:**
- Modify: `playwright.config.ts`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: `devices['Pixel 7']` từ `@playwright/test` (412×839).
- Produces: 2 project chạy cùng bộ test.

- [ ] **Step 1: Đổi cấu hình**

`playwright.config.ts`: project `chromium` dùng `viewport: { width: 1440, height: 900 }`; thêm project `pixel7` với `...devices['Pixel 7']`. Giữ `webServer` hiện tại.

- [ ] **Step 2: Thêm test Pixel 7**

Test riêng cho Pixel 7: `/attempts/e-1` có `document.documentElement.scrollWidth <= innerWidth`, nút "Câu" hiển thị, bấm mở `nav[aria-label="Danh sách câu hỏi"]`, 30 nút câu hiện, bấm "Đóng" ẩn. Dùng `page.setViewportSize({ width: 412, height: 839 })` để test chạy đúng dù project nào.

- [ ] **Step 3: Chạy full E2E cả 2 project**

Run: `npm run test:e2e` — Expected: PASS (số test tăng gấp đôi). Ghi output kèm `EXIT=`.

- [ ] **Step 4: Commit**

`git commit -m "test(e2e): cover desktop 1440 and Pixel 7"`.

### Task 3: Kiểm chứng cuối

**Files:** `AI_LOG.md`

- [ ] **Step 1: AI_LOG entry** với prompt nguyên văn, self-verification, AI sai, limitations; giữ format.
- [ ] **Step 2: Bộ check từ sạch** (`rm -rf .next`, `npm ci`, lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `test:e2e`) kèm `EXIT=`.
- [ ] **Step 3: Controller cập nhật PR #20 và push; không merge.**

## Execution Handoff

Execution method chưa được cung cấp. Sau khi duyệt, hỏi chọn `subagent-driven` hay `native`; khuyến nghị `subagent-driven` vì 2 task đầu có E2E red/green riêng.
