# Review / mutation proof - FR-25 PR 1 (bộ tổng hợp thống kê từng câu)

- **Ngày:** 2026-12-29
- **Nhánh:** `feat/fr25-question-stats-aggregator`
- **Code-under-test:** commit `f7bab61` (`src/features/exams/lib/question-stats.ts`), test `src/features/exams/lib/question-stats.test.ts`
- **Lệnh test mục tiêu:** `npx vitest run --project unit src/features/exams/lib/question-stats.test.ts` với `NO_COLOR=1`
- **Trạng thái ban đầu:** 22 test xanh `EXIT=0` (xem mục Revert + Green).

Ghi chú: mỗi mutation sửa trực tiếp file production, chạy lệnh trên, ghi `EXIT=1`, rồi khôi phục nguyên văn file gốc (file đã commit nên có thể dùng bản sao tạm; không dùng `vitest -u`).

## Mutation (a) - Dùng số lượt toàn đề thay số lượt của câu

Thay đổi: `const attempts = row.attempts;` thành `const attempts = input.summary.terminal;` trong `buildQuestionStats`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  11 failed | 11 passed (22)
AssertionError: expected { key: 'question:q1:fp1', …(13) } to match object { attempts: 6, correct: 2, …(2) }
FAIL MULTI: đếm từng phương án sai, không gộp thành tổ hợp
EXIT=1
```

## Mutation (b) - Bỏ `blank` khỏi công thức `wrong`

Thay đổi: `const wrong = attempts - correct - blank;` thành `const wrong = attempts - correct;`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  3 failed | 19 passed (22)
AssertionError: expected { key: 'question:q1:fp1', …(13) } to match object { text: 'Câu 1', type: 'SINGLE', …(9) }
FAIL SINGLE: tính tỉ lệ đúng, sai, bỏ trống và đáp án sai bị chọn nhiều nhất
FAIL câu bỏ trống nhiều: bỏ trống không bị tính là lựa chọn sai
FAIL property: khớp chính xác số đếm, tỉ lệ và topWrong tính lại từ input
EXIT=1
```

## Mutation (c) - Cho `topWrong` gồm cả phương án đúng

Thay đổi: `options.filter((option) => !option.isCorrect)` thành `options.filter(() => true)`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  8 failed | 14 passed (22)
AssertionError: expected { texts: [ 'A' ], picks: 2, rate: 0.5 } to deeply equal { Object (texts, picks, ...) }
FAIL SINGLE: tính tỉ lệ đúng, sai, bỏ trống và đáp án sai bị chọn nhiều nhất
FAIL không có phương án sai nào được chọn: topWrong là null
EXIT=1
```

## Mutation (d) - Bỏ nhánh hòa `topWrong`

Thay đổi: `.filter((option) => option.picks === maxWrongPicks)` thành `.filter((option) => option.picks === maxWrongPicks).slice(0, 1)`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  2 failed | 20 passed (22)
AssertionError: expected { texts: [ 'B' ], picks: 3, rate: 0.6 } to deeply equal { texts: [ 'B', 'C' ], picks: 3, …(1) }
FAIL hòa giữa hai phương án sai: liệt kê đủ cả hai
FAIL property: khớp chính xác số đếm, tỉ lệ và topWrong tính lại từ input
EXIT=1
```

## Mutation (e) - Bỏ chặn chia cho 0

Thay đổi: `correctRate: attempts > 0 ? correct / attempts : 0,` thành `correctRate: correct / attempts,`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  2 failed | 20 passed (22)
AssertionError: expected { key: 'question:q1:fp1', …(13) } to match object { attempts: +0, correct: +0, …(4) }
  - "correctRate": 0,
  + "correctRate": NaN,
FAIL không có lượt nào: không chia cho 0, mọi tỉ lệ bằng 0
FAIL property: khớp chính xác số đếm, tỉ lệ và topWrong tính lại từ input
EXIT=1
```

## Mutation (f) - Bỏ `examOrder` khi sắp xếp câu

Thay đổi: `if (a.examOrder !== null || b.examOrder !== null) {` thành `if (false && (a.examOrder !== null || b.examOrder !== null)) {`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
Tests  1 failed | 21 passed (22)
AssertionError: expected [ 'Alpha', 'Alpha removed', …(3) ] to deeply equal [ 'Zulu', 'Mike', 'Alpha', …(2) ]
FAIL sắp theo examOrder trước, không theo thứ tự chữ cái; câu đã bỏ nằm cuối
EXIT=1
```

## Revert + Green (kỳ vọng EXIT=0)

```text
Test Files  1 passed (1)
Tests  22 passed (22)
EXIT=0
```
