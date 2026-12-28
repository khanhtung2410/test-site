# Review / mutation proof - FR-24 PR 1 (csv-import parser)

- Date: 2026-12-25
- Branch: feat/fr24-csv-import (PR #116, đã merge); proof bổ sung trên nhánh follow-up `docs/review-fr24-code`
- Commit bằng chứng: 2050d36 (đã merge PR #122). Code-under-test: src/features/questions/lib/csv-import.ts trên main sau PR #116 (fc6762).
- Scope: `src/features/questions/lib/csv-import.ts` (parser) + `src/features/questions/lib/csv-import.unit.test.ts`
- Lệnh test mục tiêu: `npx vitest run --project unit src/features/questions/lib/csv-import.unit.test.ts` (NO_COLOR=1)

Ghi chú: đây là bằng chứng mutation bổ sung cho PR1 (F1 trong `docs/reviews/2026-12-25-requesting-code-review-fr24-code.md`). Mỗi ca: sửa đúng 1 guard trong `csv-import.ts`, chạy test mục tiêu (kỳ vọng EXIT=1), hoàn nguyên, chạy lại (kỳ vọng EXIT=0).

## Mutation (a) - Bỏ UTF-8 nghiêm ngặt

Thay đổi: `new TextDecoder('utf-8', { fatal: true })` -> `new TextDecoder('utf-8')`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > mức file > byte Windows-1258 không phải UTF-8 từ chối cả file
AssertionError: expected 1 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1

 ❯ src/features/questions/lib/csv-import.unit.test.ts:112:45
    110|       expect(result.ok).toBe(false);
    111|       if (!result.ok) {
    112|         expect(result.errors[0].lineNumber).toBe(0);
       |                                             ^
    113|         expect(result.errors[0].message).toContain('UTF-8');
    114|       }
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (b) - Bỏ nhận dấu chấm phẩy

Thay đổi: `return semicolons > commas ? ';' : ',';` -> `return ',';`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > mức file > chấp nhận dấu chấm phẩy
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/csv-import.unit.test.ts:24:25
     22|     ])('chấp nhận %s', (_name, text) => {
     23|       const result = run(text);
     24|       expect(result.ok).toBe(true);
       |                         ^
     25|       if (result.ok) {
     26|         expect(result.rows).toHaveLength(1);
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (c) - Bỏ kiểm tra khoảng trống giữa các đáp án

Thay đổi: bỏ nhánh báo lỗi khi gặp ô đáp án trống rồi sau đó có đáp án có nội dung (gap check).

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > theo dòng > đáp án có khoảng trống ở giữa bị lỗi
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/csv-import.unit.test.ts:253:93
    251|       expect(result.ok).toBe(true);
    252|       if (result.ok) {
    253|         expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.co…
       |                                                                                             ^
    254|           true,
    255|         );
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (d) - Bỏ kiểm tra dap_an_dung trỏ ngoài dải đáp án hợp lệ

Thay đổi: `if (v < 1 || v > optionValues.length)` -> `if (v < 1)`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > theo dòng > file 5 dòng, 2 dòng lỗi → 3 dòng hợp lệ và 2 lỗi số dòng đúng
AssertionError: expected [ { lineNumber: 2, …(4) }, …(3) ] to have a length of 3 but got 4

- Expected
+ Received

- 3
+ 4

 ❯ src/features/questions/lib/csv-import.unit.test.ts:388:29
    386|       expect(result.ok).toBe(true);
    387|       if (result.ok) {
    388|         expect(result.rows).toHaveLength(3);
       |                             ^
    389|         expect(result.rows.map((r) => r.lineNumber)).toEqual([2, 4, 6]…
    390|         expect(result.rowErrors).toHaveLength(2);
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (e) - Đổi điểm mặc định từ 1 sang 0

Thay đổi: `let points = DEFAULT_POINTS;` -> `let points = 0;`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > theo dòng > điểm điểm trống
AssertionError: expected +0 to be 1 // Object.is equality

- Expected
+ Received

- 1
+ 0

 ❯ src/features/questions/lib/csv-import.unit.test.ts:289:41
    287|           expect(result.rows).toHaveLength(0);
    288|         } else {
    289|           expect(result.rows[0].points).toBe(expectedPoints);
       |                                         ^
    290|         }
    291|       }
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (f) - Bỏ từ chối nhãn chữ cái

Thay đổi: bỏ kiểm tra `LABEL_REGEX` trên ô đáp án.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > theo dòng > nhãn C: bị từ chối
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/csv-import.unit.test.ts:268:93
    266|       expect(result.ok).toBe(true);
    267|       if (result.ok) {
    268|         expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.co…
       |                                                                                             ^
    269|           true,
    270|         );
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (g) - Bỏ giới hạn số dòng

Thay đổi: bỏ kiểm tra `dataRows.length > limits.maxRows`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > mức file > vượt số dòng với giới hạn nhỏ truyền qua tham số
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ src/features/questions/lib/csv-import.unit.test.ts:141:25
    139|       const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n' + 'A,B,C…
    140|       const result = run(text, { maxBytes: 1_000_000, maxRows: 2 });
    141|       expect(result.ok).toBe(false);
       |                         ^
    142|       if (!result.ok) {
    143|         expect(result.errors[0].lineNumber).toBe(0);
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Mutation (h) - Báo sai số dòng sau ô có xuống dòng

Thay đổi: `const lineNumber = countNewlines(buf, startOffset) + 1;` -> `const lineNumber = i + 1;`.

### Red (EXIT=1)

```text
FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > ngoặc kép và cấu trúc ô > xuống dòng trong ô, số dòng các dòng sau vẫn đúng
AssertionError: expected 3 to be 4 // Object.is equality

- Expected
+ Received

- 4
+ 3

 ❯ src/features/questions/lib/csv-import.unit.test.ts:172:43
    170|         expect(result.rows[0].lineNumber).toBe(2);
    171|         expect(result.rows[0].questionText).toBe('dòng\nthứ hai');
    172|         expect(result.rows[1].lineNumber).toBe(4);
       |                                           ^
    173|       }
    174|     });
```

### Green (hoàn nguyên, EXIT=0)

```text
Test Files  1 passed (1)
Tests  53 passed (53)
```

## Kết quả

- 8/8 mutation đều bị test bắt (RED EXIT=1) và đều xanh lại sau khi hoàn nguyên (GREEN EXIT=0).
- Bằng chứng này bổ sung cho F1 (review `2026-12-25-requesting-code-review-fr24-code.md`).
