# Review / mutation proof - FR-24 PR 2 (question-duplicates)

- Date: 2026-12-25
- Branch: feat/fr24-csv-import-pr2
- Scope: `src/features/questions/lib/question-duplicates.ts` + mutation config `csv-parse` production (PR 2, mutation (c) thay thế)
- Lệnh test mục tiêu: `npx vitest run --project unit src/features/questions/lib/question-duplicates.unit.test.ts` (NO_COLOR=1)

## Mutation (a) - Bỏ chuẩn hóa Unicode trong `duplicateKey`

Thay đổi: bỏ `.normalize('NFC')` trong `normalizeText`.

### Red (kỳ vọng EXIT=1)

```text
RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |unit| src/features/questions/lib/question-duplicates.unit.test.ts (11 tests | 2 failed) 220ms
   ❯ question-duplicates (PR 2) (9)
     ❯ duplicateKey và findDuplicateGroups (7)
       × chữ có dấu dựng sẵn so với tổ hợp là trùng 7ms
     ❯ property test trùng (2)
       × khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode 6ms

 Test Files  1 failed (1)
      Tests  2 failed | 9 passed (11)
   Start at  12:51:34
   Duration  735ms (setup 39%, tests 39%, import 15%, transform 5%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > question-duplicates (PR 2) > duplicateKey và findDuplicateGroups > chữ có dấu dựng sẵn so với tổ hợp là trùng
AssertionError: expected '["câu hỏi về hà nội ệ",["b","đáp án á…' to be '["câu hỏi về hà nội ệ",["b",…' // Object.is equality

Expected: "["câu hỏi về hà nội ệ",["b","đáp án á"]]"
Received: "["câu hỏi về hà nội ệ",["b","đáp án á"]]"

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:35:31
     33|       };
     34|       expect(pre).not.toBe(decomposed);
     35|       expect(duplicateKey(a)).toBe(duplicateKey(b));
       |                               ^
     36|     });
     37|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > question-duplicates (PR 2) > property test trùng > khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode
Error: Property failed after 1 tests
{ seed: 20251225, path: "0:0:0:0:0:0:0:0:1", endOnFailure: true }
Counterexample: [{"questionText":"a","options":[{"text":"a"},{"text":"ằ"}]},["nfd"],false]
Shrunk 8 time(s)

Hint: Increase the verbosity level to see more details about the run
 ❯ throwError node_modules/fast-check/lib/fast-check.js:1055:9
 ❯ reportRunDetails node_modules/fast-check/lib/fast-check.js:1057:44
 ❯ Object.onAllRunsComplete node_modules/fast-check/lib/fast-check.js:1060:53
 ❯ node_modules/fast-check/lib/fast-check.js:1143:115
 ❯ runAllCallbacksAndReturn node_modules/fast-check/lib/fast-check.js:1093:15
 ❯ runPluginCompletionCallbacks node_modules/fast-check/lib/fast-check.js:1143:9
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1169:56
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:114:16
    112|
    113|     it('khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng…
    114|       await fc.assert(
       |                ^
    115|         fc.property(
    116|           arbDraft,

Caused by: AssertionError: expected '["a",["a","ằ"]]' to be '["a",["a","ằ"]]' // Object.is equality

Expected: "["a",["a","ằ"]]"
Received: "["a",["a","ằ"]]"

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:139:43
 ❯ PropertyImplem.predicate node_modules/fast-check/lib/fast-check.js:387:118
 ❯ PropertyImplem.run node_modules/fast-check/lib/fast-check.js:356:28
 ❯ run node_modules/fast-check/lib/fast-check.js:1132:46
 ❯ propertyRunner node_modules/fast-check/lib/fast-check.js:488:15
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1168:28
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:114:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


EXIT=1
```

### Restore + Green (kỳ vọng EXIT=0)

```text
RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  12:51:40
   Duration  744ms (setup 39%, tests 38%, import 17%, transform 6%, worker 1%)


EXIT=0
```

## Mutation (b) - Bỏ sắp xếp đáp án trong khóa

Thay đổi: bỏ `.sort()` khi xây khóa đáp án.

### Red (kỳ vọng EXIT=1)

```text
RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |unit| src/features/questions/lib/question-duplicates.unit.test.ts (11 tests | 3 failed) 298ms
   ❯ question-duplicates (PR 2) (9)
     ❯ duplicateKey và findDuplicateGroups (7)
       × cùng đáp án khác thứ tự là trùng 8ms
       × findDuplicateGroups tìm nhóm trùng trong cùng file (dòng sau trùng dòng trước) 3ms
     ❯ property test trùng (2)
       × khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode 8ms

 Test Files  1 failed (1)
      Tests  3 failed | 8 passed (11)
   Start at  12:51:51
   Duration  880ms (tests 43%, setup 33%, import 16%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > question-duplicates (PR 2) > duplicateKey và findDuplicateGroups > cùng đáp án khác thứ tự là trùng
AssertionError: expected '["câu hỏi",["a","b","c"]]' to be '["câu hỏi",["c","a","b"]]' // Object.is equality

Expected: "["câu hỏi",["c","a","b"]]"
Received: "["câu hỏi",["a","b","c"]]"

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:65:31
     63|       const a = { questionText: 'Câu hỏi', options: [{ text: 'A' }, { …
     64|       const b = { questionText: 'Câu hỏi', options: [{ text: 'C' }, { …
     65|       expect(duplicateKey(a)).toBe(duplicateKey(b));
       |                               ^
     66|     });
     67|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > question-duplicates (PR 2) > duplicateKey và findDuplicateGroups > findDuplicateGroups tìm nhóm trùng trong cùng file (dòng sau trùng dòng trước)
AssertionError: expected [ 2, 5 ] to deeply equal [ 2, 4, 5 ]

- Expected
+ Received

  [
    2,
-   4,
    5,
  ]

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:77:55
     75|       const groups = findDuplicateGroups(rows);
     76|       expect(groups).toHaveLength(1);
     77|       expect(groups[0].rows.map((r) => r.lineNumber)).toEqual([2, 4, 5…
       |                                                       ^
     78|     });
     79|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > question-duplicates (PR 2) > property test trùng > khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode
Error: Property failed after 1 tests
{ seed: 20251225, path: "0:0:0:0:0:0:0:0:0", endOnFailure: true }
Counterexample: [{"questionText":"a","options":[{"text":"a"},{"text":"ằ"}]},["upper"],true]
Shrunk 8 time(s)

Hint: Increase the verbosity level to see more details about the run
 ❯ throwError node_modules/fast-check/lib/fast-check.js:1055:9
 ❯ reportRunDetails node_modules/fast-check/lib/fast-check.js:1057:44
 ❯ Object.onAllRunsComplete node_modules/fast-check/lib/fast-check.js:1060:53
 ❯ node_modules/fast-check/lib/fast-check.js:1143:115
 ❯ runAllCallbacksAndReturn node_modules/fast-check/lib/fast-check.js:1093:15
 ❯ runPluginCompletionCallbacks node_modules/fast-check/lib/fast-check.js:1143:9
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1169:56
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:114:16
    112|
    113|     it('khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng…
    114|       await fc.assert(
       |                ^
    115|         fc.property(
    116|           arbDraft,

Caused by: AssertionError: expected '["a",["ằ","a"]]' to be '["a",["a","ằ"]]' // Object.is equality

Expected: "["a",["a","ằ"]]"
Received: "["a",["ằ","a"]]"

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:139:43
 ❯ PropertyImplem.predicate node_modules/fast-check/lib/fast-check.js:387:118
 ❯ PropertyImplem.run node_modules/fast-check/lib/fast-check.js:356:28
 ❯ run node_modules/fast-check/lib/fast-check.js:1132:46
 ❯ propertyRunner node_modules/fast-check/lib/fast-check.js:488:15
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1168:28
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:114:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯


EXIT=1
```

### Restore + Green (kỳ vọng EXIT=0)

```text
RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  12:52:00
   Duration  677ms (setup 42%, tests 35%, import 16%, transform 6%, worker 1%)


EXIT=0
```

## Mutation (c) - Cố định delimiter csv-parse thành dấu phẩy (mutation config production)

Thay đổi (production): trong `src/features/questions/lib/csv-import.ts`, đổi `delimiter,` thành `delimiter: ',',` ở cấu hình `parseCsv` chính (bỏ khả năng dùng dấu phân cách đã phát hiện). Mutation này chạm trực tiếp cấu hình `csv-parse` trong code production.

Lý do thay mutation cũ: mutation cũ sửa helper `toCsvField` trong chính file test (`question-duplicates.unit.test.ts`) nên không chạm code production; production dùng `csv-parse`, không có helper quote riêng để đột biến.

- Commit code-under-test (chạy lại): `53035b6` (branch `fix/fr27-fr24-review-b1-b4`, ngày 2026-12-28)
- File production bị đột biến: `src/features/questions/lib/csv-import.ts`
- File test: `src/features/questions/lib/csv-import.unit.test.ts`
- Lệnh: `npx vitest run --project unit src/features/questions/lib/csv-import.unit.test.ts -t "chấp nhận dấu chấm phẩy"`

### Red (kỳ vọng EXIT=1)

```text
 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |unit| src/features/questions/lib/csv-import.unit.test.ts (65 tests | 1 failed | 60 skipped) 43ms
   ❯ parseQuestionCsv (PR 1) (65)
     ❯ mức file (21)
       × chấp nhận dấu chấm phẩy 11ms

 Test Files  1 failed (1)
      Tests  1 failed | 4 passed | 60 skipped (65)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |unit| src/features/questions/lib/csv-import.unit.test.ts > parseQuestionCsv (PR 1) > mức file > chấp nhận dấu chấm phẩy
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/csv-import.unit.test.ts:24:25

EXIT=1
```

### Restore + Green (kỳ vọng EXIT=0)

```text
 RUN  v5.1.2 D:/thuc tap/test-site

 Test Files  1 passed (1)
      Tests  5 passed | 60 skipped (65)

EXIT=0
```

## Ghi chú

- Mỗi mutation được hoàn nguyên bằng cách khôi phục file gốc (file mới, chưa được theo dõi git nên `git checkout -- <file>` không áp dụng; dùng bản sao tạm để hoàn nguyên), sau đó chạy lại test xác nhận EXIT=0.
- Không dùng `vitest -u`, không cập nhật snapshot.
