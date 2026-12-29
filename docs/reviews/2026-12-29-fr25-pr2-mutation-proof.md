# Review / mutation proof - FR-25 PR 2 (truy vấn thống kê từng câu)

- **Ngày:** 2026-12-29
- **Nhánh:** `feat/fr25-question-stats-query`
- **Code-under-test:** commit `5b56e6e` (bản đầu) và `6a73514` (sau review; `src/features/exams/queries.ts`), test `src/features/exams/queries.question-stats.integration.test.ts`
- **Lệnh test mục tiêu:** `npx vitest run --project integration src/features/exams/queries.question-stats.integration.test.ts` với PostgreSQL that (`exam_test`) và `NO_COLOR=1`
- **Trạng thái ban đầu:** 9 test xanh `EXIT=0`; sau khi sửa review có 12 test xanh `EXIT=0` (xem mục Revert + Green).

Ghi chú: mỗi mutation sửa trực tiếp file production, chạy lệnh trên và ghi `EXIT=1`, rồi khôi phục nguyên văn file gốc (không dùng `vitest -u`). Mutation (a)-(e) chạy trên `5b56e6e`; mutation (f)-(i) chạy trên `6a73514` sau khi bổ sung test cho finding review.

## Mutation (a) - Bỏ lọc trạng thái kết thúc

Thay đổi: bỏ `AND a.status IN ('SUBMITTED', 'EXPIRED')` ở cả hai truy vấn để gồm cả lượt `IN_PROGRESS`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
 FAIL ... > tính đúng đúng/sai/bỏ trống, MULTI, phương án, nhiều lượt nhiều học viên và loại lượt đang làm
AssertionError: expected { terminal: 5, submitted: 3, ...(2) } to strictly equal { terminal: 4, submitted: 3, ...(2) }
-   "students": 2,
+   "students": 3,
-   "terminal": 4,
+   "terminal": 5,
EXIT=1
```

## Mutation (b) - Bỏ ràng buộc chủ sở hữu đề

Thay đổi: `where: { id: examId, authorId: session.id }` thành `where: { id: examId }`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
 FAIL ... > chuyển đăng nhập khi thiếu phiên và trả cùng một lỗi 404 cho mọi trường hợp không có quyền
AssertionError: promise resolved "{ ...(2) }" instead of rejecting
EXIT=1
```

## Mutation (c) - Dùng `submittedAt` thay `startedAt` cho `latestAt`

Thay đổi: thêm `a."submittedAt"` vào CTE `terminal` và dùng `t."submittedAt" AS "startedAt"` khi tạo `snapshots`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
 FAIL ... > tách phiên bản khi đổi đề, sắp latestAt theo startedAt, giữ snapshot K5 và đánh dấu câu gốc đã xóa
AssertionError: expected [ 'Câu một bản cũ', ...(3) ] to deeply equal [ 'Câu một bản mới', ...(3) ]
-   "Câu một bản mới",
    "Câu một bản cũ",
+   "Câu một bản mới",
EXIT=1
```

## Mutation (d) - Đổi `<` thành `<=` ở điều kiện `savedAt` của truy vấn câu

Thay đổi: `AND va."savedAt" < t."expiresAt"` thành `AND va."savedAt" <= t."expiresAt"`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
 FAIL ... > tự chốt lượt hết hạn và chỉ tính đáp án lưu trước expiresAt
AssertionError: expected { ...(14) } to match object { attempts: 1, correct: +0, ...(5) }
-   "blank": 1,
+   "blank": 0,
-   "wrong": 0,
+   "wrong": 1,
EXIT=1
```

## Mutation (e) - Đổi `<` thành `<=` ở điều kiện `savedAt` của truy vấn phương án

Thay đổi: `AND va."savedAt" < s."expiresAt"` thành `AND va."savedAt" <= s."expiresAt"`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
 FAIL ... > tự chốt lượt hết hạn và chỉ tính đáp án lưu trước expiresAt
AssertionError: expected { ...(14) } to match object { attempts: 1, correct: +0, ...(5) }
       {
         "isCorrect": true,
-       "picks": 0,
-       "rate": 0,
+       "picks": 1,
+       "rate": 1,
         "text": "A",
       },
EXIT=1
```

## Mutation (f) - Nới guard vai trò để nhận cả ADMIN và STUDENT

Thay đổi: `requireRole('TEACHER')` thành `requireRole('TEACHER', 'ADMIN', 'STUDENT')`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
 FAIL ... > chuyển đăng nhập khi thiếu phiên và trả cùng một lỗi 404 cho mọi trường hợp không có quyền
AssertionError: promise resolved "{ ...(2) }" instead of rejecting
EXIT=1
```

## Mutation (g) - Dùng `min(startedAt)` thay `max(startedAt)` cho `latestAt`

Thay đổi: `max(s."startedAt")` thành `min(s."startedAt")`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
 FAIL ... > sắp phiên bản theo startedAt lớn nhất của từng phiên bản
AssertionError: expected [ [ 3, 1, 1 ], [ 2, 2, 2 ] ] to deeply equal [ [ 2, 2, 1 ], [ 3, 1, 2 ] ]
EXIT=1
```

## Mutation (h) - Bỏ `points` khỏi fingerprint nội dung

Thay đổi: xóa `aq.points,` trong `questionFingerprint`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  2 failed | 10 passed (12)
 FAIL ... > tách phiên bản khi đổi riêng từng trường nội dung của câu hoặc phương án
AssertionError: expected [ { ...(14) }, { ...(14) }, ...(7) ] to have a length of 10 but got 9
EXIT=1
```

## Mutation (i) - Đổi isolation level của batch transaction sang ReadCommitted

Thay đổi: `Prisma.TransactionIsolationLevel.RepeatableRead` thành `ReadCommitted`.

### Kết quả (kỳ vọng EXIT=1)

```text
Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
 FAIL ... > đọc summary, câu và phương án trong một giao dịch RepeatableRead
AssertionError: expected 'ReadCommitted' to be 'RepeatableRead'
EXIT=1
```

## Revert + Green (kỳ vọng EXIT=0)

```text
Test Files  1 passed (1)
      Tests  12 passed (12)
EXIT=0
```
