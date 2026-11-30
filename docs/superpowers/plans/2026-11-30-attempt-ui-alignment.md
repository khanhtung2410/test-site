# Attempt UI Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bỏ dấu kiểm trong lưới câu, thêm hover cho nút số câu và thêm màn hình "đáp án chờ mở" đúng mockup D6/S7.

**Architecture:** `QuestionNavigator.tsx` tự xử lý hai thay đổi nhỏ; `LockedResultScreen.tsx` là component độc lập do trang kết quả render khi `?state=locked`, thay thế `ResultTable` để không lộ cột Đúng/Sai.

**Tech Stack:** Next.js 16.4.6, React 19, Tailwind 4, Playwright 1.65, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-11-30-attempt-ui-alignment-design.md`

## Global Constraints

- Nhánh `refactor/shared-layout-and-tokens`, PR #20 đang mở; push commit mới lên nhánh này; **không merge**.
- Không có `#hex` trong `.tsx`; màu qua `var(--color-*)`.
- Chữ cái Việt/Anh; `npm run check:language` sạch.
- Giữ `aria-label`, `role`, `min-h-[44px]` và nội dung tiếng Việt.
- Không đổi logic chấm điểm, timer, snapshot, phân quyền hay K1-K8.
- Mọi output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.

## Review Focus

- Lưới câu vẫn cho biết đã trả lời bằng màu xanh và `aria-label` sau khi bỏ `✓` — test Task 1 kiểm tra không có dấu `✓` nhưng có `aria-label` chứa "đã trả lời".
- Hover đúng từng trạng thái mà không đổi kích thước 44px — test Task 1 kiểm tra class hover trong source.
- Màn hình locked không lộ "Đúng"/"Sai" — test Task 2 kiểm tra văn bản.
- Trạng thái thường của trang kết quả vẫn hiện bảng — test Task 2 kiểm tra `/attempts/a-1/result` có bảng.
- Nút "Về danh sách đề" trên màn hình locked dẫn về `/exams` — test Task 2 kiểm tra href.

---

### Task 1: Lưới câu — bỏ dấu kiểm và thêm hover

**Files:**
- Modify: `src/features/attempts/components/QuestionNavigator.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: không có.
- Produces: không đổi props của `QuestionNavigator`.

- [ ] **Step 1: Viết E2E failing**

Thêm test vào `e2e/shared-layout.spec.ts` cho `/attempts/a-1`: các `button[aria-label^="Câu "]` không có text chứa `✓`, nhưng ít nhất một `aria-label` chứa "đã trả lời". Chạy focused E2E để thấy FAIL.

- [ ] **Step 2: Sửa `QuestionNavigator.tsx`**

Xóa dòng `{done && !flag && <span aria-hidden="true">✓</span>}`. Giữ `aria-label`, `flag`, legend. Thêm class hover vào `tone`: đang làm `hover:bg-[var(--color-primary)] hover:text-[var(--color-surface)]`; đã trả lời `hover:bg-[var(--color-primary-hover)]`; chưa trả lời `hover:bg-[var(--color-primary-soft)]`. Kém thêm `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]` dùng chung.

- [ ] **Step 3: Chạy focused E2E**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts`
Expected: PASS, tất cả test cũ vẫn pass.

- [ ] **Step 4: Commit**

`git commit -m "feat(attempt): align question navigator with mockup"`.

### Task 2: Màn hình đáp án chờ mở

**Files:**
- Create: `src/features/attempts/components/LockedResultScreen.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`
- Modify: `e2e/shared-layout.spec.ts`

**Interfaces:**
- Consumes: `Result` từ `@/features/shared/domain/types`; `getMockExam` để lấy tiêu đề đề.
- Produces: `LockedResultScreen({ result, examTitle, revealAtLabel }: { result: Result; examTitle: string; revealAtLabel: string })`.

- [ ] **Step 1: Viết E2E failing**

Thêm test cho `/attempts/a-1/result?state=locked`: có heading "Điểm có ngay, đáp án chờ mở", có `8/10`, không có văn bản "Đúng" hoặc "Sai" trong `table`, và có liên kết "Về danh sách đề" với `href="/exams"`. Chạy focused E2E để thấy FAIL.

- [ ] **Step 2: Tạo `LockedResultScreen.tsx`**

Props như Interfaces. Render thẻ căn giữa theo D6: vòng tròn nhạt chứa biểu tượng đồng hồ, tiêu đề `text-2xl`, đoạn mô tả gồm `examTitle`, thời gian nộp (`result.submittedAt`), điểm `result.score/result.maxScore`, dòng giải thích mở sau khi đề đóng và bật `allowReview`; bảng hai dòng "Trạng thái" = "Đã nộp · Điểm đã có" và "Mở đáp án lúc" = `revealAtLabel`; nút phụ "Xem lại bài làm" `disabled` và nút chính `Link href="/exams"` "Về danh sách đề". Dùng `primaryButton`/`secondaryButton` từ `@/features/shared/components/ui`.

- [ ] **Step 3: Đổi trang kết quả**

Khi `locked`, trả về `LockedResultScreen` thay cho cụm `ResultSummary` + `ResultTable`. Khi không locked, giữ nguyên cấu trúc cũ. Truyền `revealAtLabel="17:00 · 26/11/2026"`.

- [ ] **Step 4: Chạy focused E2E và typecheck**

Run: `npm run test:e2e -- e2e/shared-layout.spec.ts` — Expected: PASS.
Run: `npm run typecheck` — Expected: PASS.

- [ ] **Step 5: Commit**

`git commit -m "feat(attempt): add locked answer mock screen"`.

### Task 3: Bộ check cuối và cập nhật PR #20

**Files:**
- Modify: `AI_LOG.md`
- PR body temp: `C:\Users\Hello\AppData\Local\Temp\opencode\pr-shared-layout-body.md`

**Interfaces:**
- Consumes: kết quả Task 1-2.

- [ ] **Step 1: Cập nhật AI_LOG**

Thêm một entry ngắn theo format cũ: prompt nguyên văn của người dùng, đã tự kiểm chứng, AI sai ở đâu, limitations. Không xoá entry trước.

- [ ] **Step 2: Chạy bộ check từ sạch**

`rm -rf .next`, `npm ci`, rồi lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `npm run test:e2e`. Ghi full output kèm `EXIT=`.

- [ ] **Step 3: Cập nhật PR body và push**

Thay transcript mới vào body; giữ nguyên các mục khác. Push nhánh. Không merge.

## Execution Handoff

Execution method chưa được cung cấp cho plan này. Sau khi duyệt plan, hỏi người dùng chọn `subagent-driven` hay `native`; khuyến nghị `native` vì ba task nhỏ, hai task đầu độc lập và đã có E2E làm baseline.
