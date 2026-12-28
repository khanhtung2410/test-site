# CSV injection và test timeout khóa thật Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chứng minh A4 bằng test khóa advisory thật chờ hết timeout 15 giây và tách thư viện CSV an toàn dùng chung cho import cùng biên xuất tương lai, không thêm chức năng xuất CSV.

**Architecture:** Thêm module thuần `csv-safety.ts` chứa nhận diện ô công thức và serializer RFC 4180 có vô hiệu hóa công thức; parser import dùng chung hàm nhận diện. Thêm một integration test dùng hai kết nối `pg` thật giữ khóa `csv-import:${teacherId}` để transaction của action hết hạn sau 15 giây. Không đổi transaction options hay schema dữ liệu.

**Tech Stack:** TypeScript, Vitest, `csv-parse`, `pg`, Prisma, Next.js Server Actions.

**Spec:** `docs/superpowers/specs/2026-12-28-csv-injection-and-lock-timeout-design.md`

## Global Constraints

- Không thêm chức năng xuất CSV/Excel: không route, action, nút, E2E xuất file.
- Không chặn `=`, `+`, `-`, `@` ở form thủ công; không đổi `questionSchema` cho nội dung câu/đáp án.
- Không đổi `maxWait: 10_000`, `timeout: 15_000` của import và không thêm biến môi trường timeout.
- Chỉ dùng chữ cái Việt/Anh trong mọi nội dung viết ra; sửa file tiếng Việt bằng tool/Node UTF-8.
- Chạy toàn bộ kiểm tra sạch theo `docs/CONTRIBUTING.md` trước khi cập nhật PR #123.

## Review Focus

- Test khóa thật phải chờ đúng khóa `csv-import:${teacherId}`; nếu khóa sai, action chạy nhanh và test phải đỏ vì thời gian chờ.
- Test khóa thật phải chứng minh không ghi câu hỏi và trả đúng thông báo bận, không chỉ kiểm tra không ném lỗi.
- `serializeCsvCell` phải vô hiệu hóa cả ô có khoảng trắng đầu và vẫn quote đúng dấu phẩy, ngoặc kép, xuống dòng.
- Parser import phải giữ nguyên hành vi từ chối injection sau khi chuyển sang `isCsvFormula`.
- Test khóa thật phải nhả khóa và đóng kết nối trong `finally`, kể cả khi assertion lỗi.

---

### Task 1: Thư viện CSV an toàn dùng chung

**Files:**
- Create: `src/features/questions/lib/csv-safety.ts`
- Modify: `src/features/questions/lib/csv-import.ts`
- Test: `src/features/questions/lib/csv-safety.unit.test.ts`

**Interfaces:**
- Produces: `isCsvFormula(value: string): boolean`, `serializeCsvCell(value: string): string`, `serializeCsvRow(values: readonly string[]): string`, `serializeCsv(rows: readonly (readonly string[])[]): string`.

- [ ] **Step 1: Viết unit test đỏ cho `csv-safety.ts`**

Tạo `src/features/questions/lib/csv-safety.unit.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parse as parseCsv } from 'csv-parse/sync';
import { isCsvFormula, serializeCsv, serializeCsvCell } from './csv-safety';

describe('csv safety', () => {
  it.each(['=CMD()', '+SUM(1)', '-1+1', '@evil', '  =CMD()'])(
    'nhận diện ô công thức %s',
    (value) => {
      expect(isCsvFormula(value)).toBe(true);
    },
  );

  it.each(['', 'abc', '123', 'toan', "'=CMD()"])(
    'không coi %s là ô công thức',
    (value) => {
      expect(isCsvFormula(value)).toBe(false);
    },
  );

  it('vô hiệu hóa ô công thức và quote theo RFC 4180', () => {
    expect(serializeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(serializeCsvCell('=SUM(1,2)')).toBe("\"'=SUM(1,2)\"");
    expect(serializeCsvCell('  -1')).toBe("'  -1");
    expect(serializeCsvCell('a,b')).toBe('"a,b"');
    expect(serializeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(serializeCsvCell('a\nb')).toBe('"a\nb"');
  });

  it('serialize nhiều dòng và đọc lại được bằng csv-parse', () => {
    const rows = [
      ['=CMD()', 'a,b'],
      ['Cau hoi', 'x"y'],
      ['  -1', 'dong\nhai'],
    ];
    const output = serializeCsv(rows);
    expect(output).toBe(
      "'=CMD(),\"a,b\"\r\nCau hoi,\"x\"\"y\"\r\n'  -1,\"dong\nhai\"\r\n",
    );
    expect(parseCsv(output, { skip_empty_lines: false })).toEqual([
      ["'=CMD()", 'a,b'],
      ['Cau hoi', 'x"y'],
      ["'  -1", 'dong\nhai'],
    ]);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận đỏ**

Run: `npx vitest run --project unit src/features/questions/lib/csv-safety.unit.test.ts`
Expected: FAIL vì `./csv-safety` chưa tồn tại.

- [ ] **Step 3: Tạo `src/features/questions/lib/csv-safety.ts`**

```ts
const FORMULA_PREFIXES = new Set(['=', '+', '-', '@']);

export function isCsvFormula(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && FORMULA_PREFIXES.has(trimmed[0]);
}

export function serializeCsvCell(value: string): string {
  const safe = isCsvFormula(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function serializeCsvRow(values: readonly string[]): string {
  return values.map(serializeCsvCell).join(',');
}

export function serializeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(serializeCsvRow).map((row) => `${row}\r\n`).join('');
}
```

- [ ] **Step 4: Chuyển parser import sang dùng chung `isCsvFormula`**

Trong `src/features/questions/lib/csv-import.ts`:
- Thêm `import { isCsvFormula } from './csv-safety';`.
- Xóa hàm cục bộ `isCsvInjection`.
- Thay hai chỗ gọi `isCsvInjection(...)` bằng `isCsvFormula(...)`.

- [ ] **Step 5: Chạy test unit mới và test parser hiện có**

Run: `npx vitest run --project unit src/features/questions/lib/csv-safety.unit.test.ts src/features/questions/lib/csv-import.unit.test.ts`
Expected: tất cả PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/questions/lib/csv-safety.ts src/features/questions/lib/csv-safety.unit.test.ts src/features/questions/lib/csv-import.ts
git commit -m "feat(questions): add shared safe csv serializer and detection"
```

---

### Task 2: Integration test khóa advisory thật tới timeout 15 giây

**Files:**
- Modify: `src/features/questions/actions.ts`
- Modify: `src/features/questions/csv-import-action.integration.test.ts`

**Interfaces:**
- Consumes: `importQuestionsFromCsvAction`, `waitForLockWait`, `questionCount`, `header`, `row`, `csv`, `formDataFromFile` có sẵn trong file test.

**Ghi chú sau khi chạy thử:** Prisma không ngắt câu SQL đang chờ `pg_advisory_xact_lock` khi hết `timeout` giao dịch; nó chỉ báo hết hạn ở thao tác kế tiếp sau khi khóa được nhả. Vì vậy transaction import phải đặt `set_config('lock_timeout', '<timeout>ms', true)` (15 giây, lấy từ cùng hằng số `IMPORT_TRANSACTION_OPTIONS`) trước khi lấy advisory lock để PostgreSQL hủy câu chờ khóa thật với `55P03`; giữ nguyên `maxWait: 10_000`/`timeout: 15_000`.

- [ ] **Step 1: Thêm test khóa thật**

Chèn sau test mock timeout (`transaction bi tu choi vi cho khoa qua thoi gian...`):

```ts
  it(
    'advisory lock that lam transaction het han 15 giay tra thong bao ban',
    async () => {
      ctx.current = { id: teacherId, role: 'TEACHER' };
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) throw new Error('DATABASE_URL missing');
      const marker = `real_lock_${ctx.suffix}`;
      const data = csv([
        header(),
        row(`Real lock ${marker}`, '1', 'A', 'B', '', '', '1', ''),
      ]);
      const before = await questionCount();
      const blocker = new pg.Client({ connectionString });
      const observer = new pg.Client({ connectionString });
      await blocker.connect();
      await observer.connect();
      let actionPromise: Promise<ActionState> | undefined;
      try {
        await blocker.query('BEGIN');
        await blocker.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `csv-import:${teacherId}`,
        ]);
        const started = Date.now();
        actionPromise = importQuestionsFromCsvAction(
          initialActionState,
          formDataFromFile(data, 'real-lock.csv'),
        );
        await waitForLockWait(observer, '%pg_advisory_xact_lock%hashtextextended%');
        const result = await actionPromise;
        const elapsed = Date.now() - started;

        expect(result.ok).toBe(false);
        expect(result.message).toBe('Đang có lần nhập khác chạy, hãy thử lại sau ít giây');
        expect(result.fieldErrors).toEqual({});
        expect(elapsed).toBeGreaterThanOrEqual(14_000);
        expect(await questionCount()).toBe(before);
        expect(await prisma.question.count({ where: { text: { contains: marker } } })).toBe(0);
      } finally {
        await blocker.query('ROLLBACK').catch(() => {});
        await blocker.end().catch(() => {});
        await observer.end().catch(() => {});
        await actionPromise?.catch(() => {});
      }
    },
    30_000,
  );
```

- [ ] **Step 2: Chạy test đỏ bằng đột biến tạm thời**

Tạm đổi khóa trong `actions.ts` từ `` `csv-import:${session.id}` `` sang `` `csv-import-wrong:${session.id}` `` (không commit), rồi chạy:

Run: `npx vitest run --project integration src/features/questions/csv-import-action.integration.test.ts -t "advisory lock that"`
Expected: FAIL vì action không bị khóa (thời gian dưới 14 giây hoặc không thấy phiên chờ khóa). Ghi lại output `EXIT=1`.

Hoàn nguyên `actions.ts`, rồi thêm test khóa thật khi chưa có `lock_timeout` và chạy lại: test timeout 30 giây vì Prisma chờ khóa mãi (`EXIT=1`). Thêm `IMPORT_TRANSACTION_OPTIONS` và `SELECT set_config('lock_timeout', ${`${IMPORT_TRANSACTION_OPTIONS.timeout}ms`}, true)` trong transaction trước `pg_advisory_xact_lock`.

- [ ] **Step 3: Chạy test xanh**

Run: `npx vitest run --project integration src/features/questions/csv-import-action.integration.test.ts -t "advisory lock that"`
Expected: PASS, khoảng 15 giây.

- [ ] **Step 4: Chạy lại toàn bộ file integration**

Run: `npx vitest run --project integration src/features/questions/csv-import-action.integration.test.ts`
Expected: tất cả PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/questions/actions.ts src/features/questions/csv-import-action.integration.test.ts
git commit -m "fix(questions): enforce real advisory lock timeout"
```

---

### Task 3: Tài liệu, AI_LOG và kiểm chứng đầy đủ

**Files:**
- Modify: `docs/SECURITY.md`
- Modify: `docs/SPEC.md`
- Modify: `docs/REQUIREMENTS.md`
- Modify: `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md`
- Modify: `docs/superpowers/specs/2026-12-28-csv-injection-and-lock-timeout-design.md` (nếu cần ghi kết quả)
- Modify: `AI_LOG.md`

- [ ] **Step 1: Cập nhật tài liệu đúng trạng thái**

- `docs/SECURITY.md` T-14: giữ phạm vi từ chối ở import CSV; ghi form thủ công giữ nội dung toán hợp lệ, biên xuất dùng `serializeCsv` để thêm `'` trước ô nguy hiểm; repo chưa có chức năng xuất CSV/Excel.
- `docs/SPEC.md` D-24, `docs/REQUIREMENTS.md` FR-24, `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md` mục 5 và Giới hạn: cùng nội dung trên; nêu test khóa advisory thật đã có trong integration test, không còn là hạn chế chưa kiểm chứng.
- Chạy `npx prettier --write` cho các file vừa sửa.

- [ ] **Step 2: Chạy bộ kiểm tra sạch và lưu output UTF-8**

Dùng Node `spawnSync` (không dùng PowerShell redirection), lần lượt:
- xóa `.next`;
- `npm ci`;
- `npm run db:generate`;
- chuẩn bị `exam_e2e` bằng migrate deploy và seed;
- `npm run lint`;
- `npm run typecheck`;
- `npm test`;
- `npm run format:check`;
- `npm run check:language`;
- `npm run build`;
- `npm run test:e2e`.

Ghi toàn bộ stdout/stderr kèm `EXIT=` vào file tạm UTF-8; kiểm tra không có `U+FFFD` và `findDisallowedLetters` rỗng (thay ký tự route U+0192 của Next.js bằng `f` trong bản dán PR, giữ nguyên output gốc trong file tạm).

Khi chạy E2E đầy đủ phát hiện flake ở `e2e/csv-import.spec.ts`: cài `installCapture` trước khi đăng nhập để chặn prefetch RSC của trang đăng nhập/`/exams`, và dùng advisory lock `e2e_csv_import_template` tuần tự hóa hai project chromium/pixel7 trên cùng tài khoản teacher; không nới timeout.

- [ ] **Step 3: Cập nhật `AI_LOG.md`**

Prepend mục mới theo format hiện có: prompt nguyên văn (`yes but no export csv feature` cùng prompt trước `both`), công việc đã làm, kiểm chứng đầy đủ (tóm tắt kết quả và nơi dán output), phát hiện Accepted/Rejected, **AI sai ở đâu**, hạn chế. Giữ `---` và mục `## 2026-12-28 - Sửa các phát hiện FR-24 A1-A5 (PR #123)` ngay dưới.

- [ ] **Step 4: Commit tài liệu**

```bash
git add docs/SECURITY.md docs/SPEC.md docs/REQUIREMENTS.md docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md docs/superpowers/specs/2026-12-28-csv-injection-and-lock-timeout-design.md docs/superpowers/plans/2026-12-28-csv-injection-and-lock-timeout-plan.md AI_LOG.md
git commit -m "docs: record csv safety helper and real lock timeout test"
```

- [ ] **Step 5: Push và cập nhật PR #123**

Push nhánh `fix/csv-import-bom-header-delimiter`, cập nhật body PR #123 bằng `gh pr edit 123 --body-file ...` có đầy đủ output kiểm chứng và `EXIT=`; xác nhận remote khớp local và trả link PR.
