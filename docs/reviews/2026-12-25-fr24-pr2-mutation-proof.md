# Review / mutation proof - FR-24 PR 2 (question-duplicates)

- Date: 2026-12-25
- Branch: feat/fr24-csv-import-pr2
- Scope: `src/features/questions/lib/question-duplicates.ts` + property test parser khứ hồi (PR 2)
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

## Mutation (c) - Bỏ xử lý ngoặc kép viết đôi (property khứ hồi phải đỏ)

Thay đổi: trong hàm `toCsvField` của test khứ hồi, bỏ nhân đôi dấu ngoặc kép (`replace(/"/g, '""')`). Property khứ hồi sinh chuỗi có dấu ngoặc kép/dấu phẩy nên phải đỏ.

### Red (kỳ vọng EXIT=1)

```text
RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |unit| src/features/questions/lib/question-duplicates.unit.test.ts (11 tests | 2 failed) 85ms
   ❯ parser khứ hồi (PR 2 property) (2)
     × ghi CSV rồi phân tích lại ra đúng các câu ban đầu 33ms
     × mỗi dòng dữ liệu không rỗng cho đúng một kết quả (hợp lệ hoặc lỗi) 8ms

 Test Files  1 failed (1)
      Tests  2 failed | 9 passed (11)
   Start at  12:53:12
   Duration  699ms (setup 45%, import 22%, tests 16%, transform 16%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > parser khứ hồi (PR 2 property) > ghi CSV rồi phân tích lại ra đúng các câu ban đầu
Error: Property failed after 1 tests
{ seed: 20251225, path: "0:0:0:0:0:0:0:0:0:2:0:2:2", endOnFailure: true }
Counterexample: [[{"questionText":"a","options":[{"text":"a","isCorrect":true},{"text":"\"a","isCorrect":false}],"points":1,"tags":[]}]]
Shrunk 12 time(s)

Hint: Increase the verbosity level to see more details about the run
 ❯ throwError node_modules/fast-check/lib/fast-check.js:1055:9
 ❯ reportRunDetails node_modules/fast-check/lib/fast-check.js:1057:44
 ❯ Object.onAllRunsComplete node_modules/fast-check/lib/fast-check.js:1060:53
 ❯ node_modules/fast-check/lib/fast-check.js:1143:115
 ❯ runAllCallbacksAndReturn node_modules/fast-check/lib/fast-check.js:1093:15
 ❯ runPluginCompletionCallbacks node_modules/fast-check/lib/fast-check.js:1143:9
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1169:56
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:234:14
    232|
    233|   it('ghi CSV rồi phân tích lại ra đúng các câu ban đầu', async () => {
    234|     await fc.assert(
       |              ^
    235|       fc.property(arbRows, (rows) => {
    236|         const csv = buildCsv(rows);

Caused by: AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:238:27
 ❯ PropertyImplem.predicate node_modules/fast-check/lib/fast-check.js:387:118
 ❯ PropertyImplem.run node_modules/fast-check/lib/fast-check.js:356:28
 ❯ run node_modules/fast-check/lib/fast-check.js:1132:46
 ❯ propertyRunner node_modules/fast-check/lib/fast-check.js:488:15
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1168:28
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:234:14

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |unit| src/features/questions/lib/question-duplicates.unit.test.ts > parser khứ hồi (PR 2 property) > mỗi dòng dữ liệu không rỗng cho đúng một kết quả (hợp lệ hoặc lỗi)
Error: Property failed after 1 tests
{ seed: 20251225, path: "0:0:0:0:0:0:0:0:0:2:0:2:2", endOnFailure: true }
Counterexample: [[{"questionText":"a","options":[{"text":"a","isCorrect":true},{"text":"\"a","isCorrect":false}],"points":1,"tags":[]}]]
Shrunk 12 time(s)

Hint: Increase the verbosity level to see more details about the run
 ❯ throwError node_modules/fast-check/lib/fast-check.js:1055:9
 ❯ reportRunDetails node_modules/fast-check/lib/fast-check.js:1057:44
 ❯ Object.onAllRunsComplete node_modules/fast-check/lib/fast-check.js:1060:53
 ❯ node_modules/fast-check/lib/fast-check.js:1143:115
 ❯ runAllCallbacksAndReturn node_modules/fast-check/lib/fast-check.js:1093:15
 ❯ runPluginCompletionCallbacks node_modules/fast-check/lib/fast-check.js:1143:9
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1169:56
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:274:14
    272|
    273|   it('mỗi dòng dữ liệu không rỗng cho đúng một kết quả (hợp lệ hoặc lỗ…
    274|     await fc.assert(
       |              ^
    275|       fc.property(arbRows, (rows) => {
    276|         const csv = buildCsv(rows);

Caused by: AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:278:27
 ❯ PropertyImplem.predicate node_modules/fast-check/lib/fast-check.js:387:118
 ❯ PropertyImplem.run node_modules/fast-check/lib/fast-check.js:356:28
 ❯ run node_modules/fast-check/lib/fast-check.js:1132:46
 ❯ propertyRunner node_modules/fast-check/lib/fast-check.js:488:15
 ❯ runPropertyAndComplete node_modules/fast-check/lib/fast-check.js:1168:28
 ❯ Module.assert node_modules/fast-check/lib/fast-check.js:1178:43
 ❯ src/features/questions/lib/question-duplicates.unit.test.ts:274:14

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


EXIT=1
```

### Restore + Green (kỳ vọng EXIT=0)

```text
RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  12:53:20
   Duration  726ms (setup 42%, tests 35%, import 17%, transform 5%, worker 1%)


EXIT=0
```

## Ghi chú

- Mỗi mutation được hoàn nguyên bằng cách khôi phục file gốc (file mới, chưa được theo dõi git nên `git checkout -- <file>` không áp dụng; dùng bản sao tạm để hoàn nguyên), sau đó chạy lại test xác nhận EXIT=0.
- Không dùng `vitest -u`, không cập nhật snapshot.
