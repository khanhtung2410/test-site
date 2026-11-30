# UI/UX Design System Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Áp dụng palette UI/UX Pro Max cho web (qua token CSS) và chuẩn bị plugin local để áp dụng cho mockup Figma.

**Architecture:** `globals.css` tổ chức 4 lớp token với alias `--color-*` giữ nguyên để không sửa `.tsx`; plugin `figma-plugin/apply-uiux/` ánh xạ hex cũ sang hex mới trên các frame mockup; docs ghi rõ phần Figma chỉ kiểm chứng sau khi người dùng chạy plugin.

**Tech Stack:** Tailwind 4 (`@theme inline`), Next.js 16, Figma Plugin API 1.0, Node 22.

**Spec:** `docs/superpowers/specs/2026-11-30-uiux-design-system-refresh-design.md`

## Global Constraints

- Nhánh `refactor/shared-layout-and-tokens`, PR #20 đang mở; push commit mới, **không merge**.
- Hex chỉ nằm ở lớp `--raw-*` trong `globals.css` và trong plugin `figma-plugin/` (đã bị `.gitignore` loại trừ); **không có `#hex` trong `.tsx`**.
- Chữ cái Việt/Anh; `npm run check:language` sạch.
- Giữ alias `--color-*` nên mọi file `.tsx` render cùng tên token; không đổi a11y (`min-h-[44px]`, focus ring, `role`, `aria-*`).
- Output kiểm chứng dùng Node `spawnSync`, UTF-8, `NO_COLOR=1`, kèm `EXIT=`.
- Figma MCP hết quota; không gọi tool Figma để sửa frame; plugin do người dùng tự chạy.

## Review Focus

- Alias `--color-*` vẫn đủ 13 tên cũ và trỏ đúng giá trị mới — Task 1 thêm test kiểm tra từng alias.
- Không có hex lọt vào `.tsx` — Task 1 grep.
- Tương phản chữ trên nền primary và soft — Task 1 ghi giá trị cụ thể và so với ngưỡng 4.5:1.
- Plugin chỉ đổi frame mockup đúng regex và không đụng frame palette — Task 2 static check + README hướng dẫn.
- Docs không tuyên bố Figma đã đổi khi chưa chạy plugin — Task 3 E2E/docs review.

---

### Task 1: Token CSS 4 lớp và rule toàn cục

**Files:**
- Modify: `src/app/globals.css`
- Create: `src/features/shared/components/ui.tokens.test.ts`

**Interfaces:**
- Consumes: bảng ánh xạ trong spec §6.
- Produces: `--color-*` aliases với giá trị mới; `--raw-*`, `--primitive-*`, `--semantic-*`; `@theme inline` mapping.

- [ ] **Step 1: Viết test failing cho alias**

Trong `ui.tokens.test.ts`, đọc `src/app/globals.css` và assert: mỗi tên `--color-primary`, `--color-primary-hover`, `--color-primary-soft`, `--color-secondary`, `--color-accent`, `--color-success`, `--color-error`, `--color-warning`, `--color-background`, `--color-surface`, `--color-border`, `--color-neutral-0`, `--color-neutral-50`, `--color-neutral-200`, `--color-neutral-600`, `--color-neutral-900` xuất hiện ít nhất một lần; `--color-primary: #7c3aed` và `--color-border: #efe7fc` đúng giá trị; không có `#hex` trong file `.tsx` (dùng `fs.readdirSync` đệ quy). Chạy `npm test -- src/features/shared/components/ui.tokens.test.ts` để thấy FAIL.

- [ ] **Step 2: Viết lại `globals.css`**

Khai báo `--raw-*` cho mọi giá trị bảng §6; `--primitive-*` trỏ tới `--raw-*`; `--semantic-*` trỏ tới primitive theo vai trò; cuối cùng `--color-*` alias trỏ semantic/primitive để giữ tên cũ. Giữ `color-scheme: light` và `body` rule. Thêm `@theme inline` ánh xạ `--color-background`, `--color-foreground`, `--font-sans` sang token. Thêm rule toàn cục: `header { border-bottom: 1px solid var(--color-border); }`, `button, a { cursor: pointer; }`, `button, a, nav { transition: background-color 150ms ease, color 150ms ease; }`, `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }`, và `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 0.01ms !important; } }`.

- [ ] **Step 3: Chạy test và check**

Run: `npm test -- src/features/shared/components/ui.tokens.test.ts` — Expected: PASS.
Run: `npm run lint`, `npm run typecheck`, `npm run format:check` — Expected: all EXIT=0.

- [ ] **Step 4: Commit**

`git commit -m "style(tokens): apply UI UX Pro Max palette"`.

### Task 2: Plugin Figma local

**Files:**
- Create: `figma-plugin/apply-uiux/code.js` (git-ignored, không nằm trong PR)
- Create: `figma-plugin/apply-uiux/manifest.json` (git-ignored)
- Modify: `figma-plugin/README.md` (git-ignored)

**Interfaces:**
- Consumes: bảng ánh xạ spec §6 và cấu trúc `figma-plugin/recolor/code.js`.
- Produces: plugin chạy được trong Figma desktop; static syntax check qua `node --check`.

- [ ] **Step 1: Viết plugin**

Sao chép cấu trúc `recolor/code.js`: async IIFE, `figma.loadAllPagesAsync()`, regex `^(0[1-5]|02[bc]|D[1-6]|L[12]|S[1-7]) ·`, hàm `rgb`, `hexOf`, `solid`, `is`. Dùng `MAP` ánh xạ cũ → mới theo §6 cộng option `#eff6ff → #ede9fe`, chữ `#1e40af → #5b21b6`. Thay `fills`/`strokes` SOLID; đổi `cornerRadius` của frame card/nút từ 8/12 thành 16/24; giữ `figma.notify`/`figma.closePlugin`. Không đụng frame "Student test · Color palette".

- [ ] **Step 2: Viết manifest và README**

`manifest.json` giống `recolor` nhưng `name: "Apply UI UX Design System"`, `id: "apply-uiux-design-system-local"`. Thêm mục README hướng dẫn import/chạy plugin và export ảnh.

- [ ] **Step 3: Static check**

Run: `node --check figma-plugin/apply-uiux/code.js` — Expected: EXIT=0.
Run: `git status --short` — Expected: không thấy file plugin (đã ignore).

- [ ] **Step 4: Commit (chỉ file tracked nếu có)**

Không commit file plugin; nếu README bị ignore thì chỉ ghi trong report. Không push.

### Task 3: Docs, kiểm chứng cuối, cập nhật PR

**Files:**
- Modify: `docs/MOCKUPS.md`, `AI_LOG.md`
- Temp: `C:\Users\Hello\AppData\Local\Temp\opencode\pr-uiux-body.md`

**Interfaces:**
- Consumes: Task 1 và Task 2.

- [ ] **Step 1: Cập nhật docs**

Trong `MOCKUPS.md`, thay bảng design token bằng bảng §6 và thêm dòng "Figma chưa áp dụng cho đến khi chạy plugin `apply-uiux`". Trong `AI_LOG.md`, prepend entry ngắn ghi prompt nguyên văn của người dùng, quyết định đổi palette, và limitation về Figma MCP hết quota.

- [ ] **Step 2: Chạy bộ check từ sạch**

`rm -rf .next`, `npm ci`, rồi lint, typecheck, format:check, check:language, `npm test`, build, typecheck, `test:e2e`. Ghi full output kèm `EXIT=`.

- [ ] **Step 3: Cập nhật body PR #20 và push**

Gộp transcript mới vào body; giữ các mục khác. Push nhánh. Không merge.

## Execution Handoff

Execution method chưa được cung cấp cho plan này. Sau khi duyệt, hỏi người dùng chọn `subagent-driven` hay `native`; khuyến nghị `native` vì ba task nhỏ, task 2 nằm ngoài git và không thể review bằng diff thường.
