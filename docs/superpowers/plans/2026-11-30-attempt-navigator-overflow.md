# Attempt Navigator Overflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hết tràn ngang và chồng nút trong lưới 30 câu, đồng thời có nút bật/tắt "cần xem lại" cho câu hiện tại.

**Architecture:** `QuestionNavigator` dùng lưới `minmax(44px,1fr)`; `AttemptView` mở sidebar desktop lên 320px và giữ flag trong state cục bộ, nút toggle nằm cạnh các nút điều hướng câu.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, Playwright 1.65.

**Spec:** `docs/superpowers/specs/2026-11-30-attempt-navigator-overflow-design.md`

## Global Constraints

- Nhánh `refactor/shared-layout-and-tokens`, PR #20 đang mở; **không merge**.
- Không đổi dữ liệu attempt, chấm điểm, timer, snapshot hay K1-K8; flag là state mock cục bộ.
- Vùng bấm tối thiểu 44×44px; giữ `aria-label`, `role`, nội dung tiếng Việt.
- Không có `#hex` trong `.tsx`; chữ cái Việt/Anh; `check:language` sạch.
- Output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.

## Review Focus

- Lưới không tràn ngang (`scrollWidth <= clientWidth`) ở viewport 1000×700 — Task 1 test.
- Hai nút đầu không chồng (`btn1.left >= btn0.right`) — Task 1 test.
- Mỗi nút ≥ 44px cả hai chiều — Task 1 test.
- Nút flag đổi `aria-pressed` và nhãn, danh sách câu hiện `⚑` — Task 2 test.
- Mobile 5 cột vẫn không tràn ở 360px — Task 1 test.

---

### Task 1: Sửa lưới danh sách câu

**Files:**
- Modify: `src/features/attempts/components/QuestionNavigator.tsx`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: không có.
- Produces: không đổi props của `QuestionNavigator`.

- [ ] **Step 1: Viết E2E failing**

Trong `e2e/shared-layout.spec.ts`, thêm test với `page.setViewportSize({ width: 1000, height: 700 })`, vào `/attempts/e-1`, lấy `nav[aria-label="Danh sách câu hỏi"] div.grid` và các nút. Assert: `scrollWidth <= clientWidth`, `btn[1].x >= btn[0].right`, mỗi nút `width >= 44 && height >= 44`. Chạy focused E2E để thấy FAIL (`scrollWidth=251 > 240`, `btn1.x=785 < btn0.right=788`).

- [ ] **Step 2: Sửa lưới và sidebar**

`QuestionNavigator.tsx`: thay class lưới bằng `grid grid-cols-[repeat(5,minmax(44px,1fr))] gap-2 md:grid-cols-[repeat(6,minmax(44px,1fr))]`. `AttemptView.tsx`: `md:w-60` → `md:w-80`. Giữ nguyên `min-h-[44px] min-w-[44px]` và các tone màu.

- [ ] **Step 3: Chạy test**

Run focused E2E — Expected: PASS, các test cũ vẫn pass.

- [ ] **Step 4: Commit**

`git commit -m "fix(attempt): stop question grid overflow"`.

### Task 2: Nút đánh dấu cần xem lại

**Files:**
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: `secondaryButton` từ `@/features/shared/components/ui`; state `index` của Task 1.
- Produces: nút toggle với `aria-pressed`, nhãn đổi theo trạng thái.

- [ ] **Step 1: Viết E2E failing**

Thêm test: vào `/attempts/e-1`, tìm nút có tên `Cần xem lại`, bấm → `aria-pressed="true"`, nhãn thành `Đã đánh dấu`, và nút số `5` trong danh sách có text chứa `⚑`; bấm lại → `aria-pressed="false"` và nhãn trở lại. Chạy focused E2E để thấy FAIL.

- [ ] **Step 2: Implement**

Đổi `const flagged = [4]` thành `const [flagged, setFlagged] = useState<number[]>([4])`; thêm `toggleFlag` thêm/bỏ `index`. Thêm nút trong `div.mt-4` cạnh "Câu trước"/"Câu sau": icon `⚑` + chữ, `aria-pressed={flagged.includes(index)}`, class `secondaryButton` cộng style active dùng `var(--color-warning)`. Không persistence.

- [ ] **Step 3: Chạy test**

Run focused E2E — Expected: PASS.

- [ ] **Step 4: Commit**

`git commit -m "feat(attempt): toggle review flag on current question"`.

### Task 3: Kiểm chứng cuối

**Files:**
- Modify: `AI_LOG.md`

- [ ] **Step 1: Thêm entry AI_LOG** với prompt nguyên văn, self-verification, AI sai ở đâu, limitations. Giữ format.
- [ ] **Step 2: Chạy bộ check từ sạch** (`rm -rf .next`, `npm ci`, lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `test:e2e`) kèm `EXIT=`.
- [ ] **Step 3: Controller cập nhật PR #20 và push; không merge.**

## Execution Handoff

Execution method chưa được cung cấp. Sau khi duyệt, hỏi chọn `subagent-driven` hay `native`; khuyến nghị `subagent-driven` vì hai task đều có E2E red/green riêng và dễ review độc lập.
