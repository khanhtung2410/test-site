# Mutation proof FR-24 PR 4 (CSV import UI)

## Môi trường

- Ngày: 2026-12-25
- Nhánh: `feat/fr24-csv-import-pr4`
- DB: `.env.test` (load bằng `process.loadEnvFile('.env.test')`, kết nối localhost PostgreSQL thành công).
- Lưu ý: lần chạy trước đó bị `ENOTFOUND base` do nạp env sai; sau khi load `.env.test` đúng thì E2E chạy được.

## Mutation (a): Bỏ nhãn của ô chọn file (getByLabel phải đỏ)

- Mục tiêu test: `e2e/csv-import.spec.ts` (dự kiến fail ở `getByLabel('File CSV', { exact: true })`; thực tế fail sớm hơn ở bước axe vì label bị thiếu).
- Mutation đã áp dụng:
  - `src/features/questions/components/CsvImportForm.tsx`
  - Bỏ text nhãn `File CSV` khỏi `<label>` của input file.
- Rebuild sau mutation: `npm run build` EXIT=0.

### Đỏ (sau mutation)

Command:
`node -e "process.loadEnvFile('.env.test'); ... spawnSync npm run test:e2e -- --project=chromium e2e/csv-import.spec.ts"` (NO_COLOR=1)

Output (trích):
```text
Running 1 test using 1 worker
  x  1 [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (..)

  1) [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng 

    Error: expect(received).toEqual(expected) // deep equality
    +   {
    +     "description": "Ensure every form element has a label",
    +     "id": "label",
    +     "impact": "critical",
    +     "nodes": Array [
    +       {
    +         "failureSummary": "Fix any of the following:
    +   Element does not have an implicit (wrapped) <label>
    +   Element does not have an explicit <label>
    +   aria-label attribute does not exist or is empty
    +   aria-labelledby attribute does not exist, references elements that do not exist or references elements that are empty
    +   Element has no title attribute
    +   Element has no placeholder attribute
    +   Element's default semantics were not overridden with role=\"none\" or role=\"presentation\"",
    +         "html": "<input accept=\".csv,text/csv\" required=\"\" class=\"min-h-[44px] rounded-lg border px-3 text-sm w-full\" type=\"file\" name=\"file\">",
    +         "impact": "critical",
    +         "target": Array [ "input[accept=\".csv,text/csv\"]" ],
    +       },
    +     ],
    +     "tags": Array [ "cat.forms", "wcag2a", "wcag412", ... ],
    +   },

      222 |       // Axe + bàn phím + 360px trên trang import
      223 |       const importAxe = await new AxeBuilder({ page }).analyze();
    > 224 |       expect(importAxe.violations).toEqual([]);
          |                                    ^
        at D:\thuc tap\test-site\e2e\csv-import.spec.ts:224:36

  1 failed
EXIT=1
```

### Hoàn nguyên

- `git checkout -- src/features/questions/components/CsvImportForm.tsx`
- Rebuild: `npm run build` EXIT=0

### Xanh (sau hoàn nguyên)

```text
Running 1 test using 1 worker
  ok 1 [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (10.5s)

  1 passed (15.0s)
EXIT=0
```

## Mutation (b): Bỏ vùng role="alert" của lỗi mức file (E2E phải đỏ)

- Mục tiêu test: `e2e/csv-import.spec.ts`, case Windows-1258 `page.getByRole('alert').filter({ hasText: 'UTF-8' })`.
- Mutation đã áp dụng:
  - `src/features/questions/components/CsvImportForm.tsx`
  - Bỏ thuộc tính `role="alert"` khỏi vùng lỗi mức file.
- Rebuild sau mutation: `npm run build` EXIT=0.

### Đỏ (sau mutation)

```text
Running 1 test using 1 worker
  x  1 [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (11.7s)

  1) [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng 

    Error: expect(locator).toBeVisible() failed

    Locator: getByRole('alert').filter({ hasText: 'UTF-8' })
    Expected: visible
    Timeout: 5000ms
    Error: element(s) not found

    Call log:
      - Expect "toBeVisible" with timeout 5000ms
      - waiting for getByRole('alert').filter({ hasText: 'UTF-8' })

      318 |       await page.getByRole('button', { name: 'Nhập CSV' }).click();
      319 |       const fileAlert = page.getByRole('alert').filter({ hasText: 'UTF-8' });
    > 320 |       await expect(fileAlert).toBeVisible();
          |                               ^
        at D:\thuc tap\test-site\e2e\csv-import.spec.ts:320:31

  1 failed
EXIT=1
```

### Hoàn nguyên

- `git checkout -- src/features/questions/components/CsvImportForm.tsx`
- Rebuild: `npm run build` EXIT=0

### Xanh (sau hoàn nguyên)

```text
Running 1 test using 1 worker
  ok 1 [chromium] › e2e\csv-import.spec.ts:192:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (9.7s)

  1 passed (16.9s)
EXIT=0
```

## Ghi chú

- Mutation (a) đỏ ở bước axe label (sớm hơn `getByLabel`) vì test có cả axe và `getByLabel`; cả hai đều là bằng chứng nhãn bị thiếu.
- Giữa các lần mutation đã rebuild production (`npm run build`) trước khi chạy E2E vì Playwright dùng `npm run start`.
- Một lần chạy sau revert mutation (b) cho EXIT=1 với cùng triệu chứng (file không UTF-8 bị import thành công) do trạng thái môi trường chạy tạm thời; lần chạy tiếp theo sau khi xác nhận source đã hoàn nguyên cho EXIT=0. Không sửa code sản phẩm; chỉ ghi nhận.
