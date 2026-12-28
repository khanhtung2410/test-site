# Bằng chứng mutation FR-27: gán đề cho lớp — outputs đỏ/xanh (2026-12-25)

- **Nghiên cứu:** mutation proof cho FR-27 (gán đề cho lớp), finding mentor B1.
- **Tài nguyên liên kết:** `docs/superpowers/plans/2026-12-14-class-assignment.md` (Task 2, 3, 4, 5, 6, 7, 8).
- **Commit bằng chứng (file này):** `cefe967` (docs/fr27 mutation proof) trên main; proof gốc chạy trên main HEAD `daa8099` (ghi trong log). Mutation T6a được chạy lại bổ sung ngày 2026-12-28 trên commit `53035b6` (branch `fix/fr27-fr24-review-b1-b4`) vì section chi tiết bị thiếu.
- **Code-under-test (commit chứa thay đổi/guard):** `src/features/exams/lib/exam-visibility.ts`=`8e6c0d0`; `src/features/attempts/lib/attempt-service.ts`=`8e6c0d0`/`e1d096a`; `src/features/attempts/queries.ts`=`8e6c0d0`; `src/features/classes/lib/class-service.ts`=`03771c8`/`6cc9f34`; `src/features/classes/actions.ts`=`03771c8`; `src/features/classes/components/ClassDetail.tsx`=`c4d658d`; `src/features/teacher/components/ExamCreateForm.tsx`=`92dbb2f`; `src/features/exams/actions.ts`=`2dc8927`/`3c2af47`/`570eea6`; `src/features/classes/admin-actions.ts`=`03771c8`/`1c3380a`.
- **Cách sinh:** mỗi mutation áp dụng một dòng sửa trên file nguồn (không đổi test), chạy test mục tiêu qua Node `spawnSync` UTF-8 với `NO_COLOR=1` và `DATABASE_URL` trỏ `exam_test` (integration) hoặc `exam_e2e` (E2E), hoàn nguyên bằng `git checkout -- <file>`, rồi chạy lại. Mỗi mutation có cặp đỏ (`EXIT=1`) và xanh (`EXIT=0`) dưới đây.
- **Mỗi mutation ghi:** commit/code-under-test ở header + file test + lệnh + EXIT đỏ/xanh + đường dẫn test.
- **Quy ước:** ký hiệu marker build Next.js (ký tự có dấu móc, mã U+0192) trong log build được thay bằng `&#402;` để `npm run check:language` qua (xem convention đã dùng ở `docs/reviews/2026-12-24-requesting-code-review.md`).

## Tổng hợp 24 mutation

| ID | Task | Mục tiêu | Lệnh | Đỏ EXIT=1 | Xanh EXIT=0 | Khôi phục |
|---|---|---|---|---|---|---|
| T2a | Task 2(a) | Bo hiddenFromStudents: false khoi studentVisibleExamWhere | `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de an khong hien"` | 1 | 0 | true |
| T2b | Task 2(b) | Bo nhanh classes: { none: {} } khoi studentVisibleExamWhere | `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de trong thi cong khai"` | 1 | 0 | true |
| T2c | Task 2(c) | Bo dieu kien studentId trong members.some | `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de co lop va hoc vien khong co lop thi an"` | 1 | 0 | true |
| T2d | Task 2(d) | Bo nhanh attempts.some.studentId khoi studentListedExamWhere | `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "danh sach giu de"` | 1 | 0 | true |
| T3a | Task 3(a) | Chuyen kiem tra visibility len truoc nhanh current resume | `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "bi xoa khoi lop khi dang lam startAttempt tra luot cu"` | 1 | 0 | true |
| T3b | Task 3(b) | Bo kiem tra visibility trong startAttempt | `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "ngoai lop nem NOT_FOUND"` | 1 | 0 | true |
| T3c | Task 3(c) | Doi listStudentExams tu studentListedExamWhere sang studentVisibleExamWhere | `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep"` | 1 | 0 | true |
| T3d | Task 3(d) | Bo hiddenFromStudents: false khoi studentVisibleExamWhere | `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "startAttempt de an nem NOT_FOUND"` | 1 | 0 | true |
| T4a | Task 4(a) | Bo owner scope o renameClass | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong doi ten duoc"` | 1 | 0 | true |
| T4b | Task 4(b) | Bo owner scope o deleteClass | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong xoa duoc"` | 1 | 0 | true |
| T4c | Task 4(c) | Bo owner scope o buoc kiem tra lop cua addClassMember | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong them hoc vien vao lop"` | 1 | 0 | true |
| T4d | Task 4(d) | Bo catch P2003 trong deleteClass | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "xoa lop dang gan de bi chan va giu nguyen lop|xoa lop dung luc de duoc gan tra thong bao chan khong loi 500"` | 1 | 0 | true |
| T4e | Task 4(e) | Bo dieu kien role STUDENT trong addClassMember | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "khong them duoc tai khoan khong phai STUDENT"` | 1 | 0 | true |
| T4f | Task 4(f) | Bo requireRole('TEACHER') trong createClassAction | `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "goi action bang vai tro STUDENT bi tu choi"` | 1 | 0 | true |
| T6a | Task 6(a) / Task 8(d) | Bo loc ownerId khi dong bo ExamClass trong saveExamAction | `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "giao vien sua de khong xoa lien ket lop cua nguoi khac"` | 1 | 0 | true |
| T6b | Task 6(b) | Bo ownerId: session.id o class.findMany trong saveExamAction | `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop cua giao vien khac tra 404 va khong tao de"` | 1 | 0 | true |
| T6c | Task 6(c) | Bo so sanh ownedClasses.length !== input.classIds.length | `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop khong ton tai tra 404"` | 1 | 0 | true |
| T8a | Task 8(a) | Bo requireRole('ADMIN') trong adminCreateClassAction | `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "giao vien goi action admin tra 404"` | 1 | 0 | true |
| T8b | Task 8(b) | Bo dieu kien role TEACHER khi kiem tra ownerId | `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin tao lop voi ownerId khong phai giao vien tra loi"` | 1 | 0 | true |
| T8c | Task 8(c) | Bo kiem tra ton tai lop/de trong adminAssignExamAction | `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin gan de vao lop khong ton tai tra 404"` | 1 | 0 | true |
| T5a | Task 5(a) | Bo disabled={hasExams || deletePending} o nut Xoa lop | `npx playwright test e2e/class-management.spec.ts` | 1 | 0 | true |
| T5b | Task 5(b) | Doi label o them hoc vien thanh Ten tai khoan hoc vien | `npx playwright test e2e/class-management.spec.ts` | 1 | 0 | true |
| T7a | Task 7(a) | Doi name="classIds" thanh name="classIdsBroken" | `npx playwright test e2e/class-exam-form.spec.ts --project=chromium` | 1 | 0 | true |
| T7b | Task 7(b) | Bo defaultChecked={exam?.classIds?.includes(item.id)} o checkbox lop | `npx playwright test e2e/class-exam-form.spec.ts --project=chromium` | 1 | 0 | true |

---

## Chi tiết từng mutation

### Task 2: helper `where` luật "học viên thấy đề"

### T2a — Bo hiddenFromStudents: false khoi studentVisibleExamWhere

- File bị đột biến: `src/features/exams/lib/exam-visibility.ts`
- File test: `src/features/exams/lib/exam-visibility.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de an khong hien"`
- Ký vọng đỏ: đúng test `de an khong hien` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de an khong hien"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/lib/exam-visibility.integration.test.ts (11 tests | 2 failed | 9 skipped) 517ms
   ❯ exam visibility where helpers (11)
     × de an khong hien du cong khai 34ms
     × de an khong hien du hoc vien la thanh vien 4ms

 Test Files  1 failed (1)
      Tests  2 failed | 9 skipped (11)
   Start at  16:17:25
   Duration  1.92s (setup 45%, tests 33%, import 14%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > de an khong hien du cong khai
AssertionError: expected [ …(7) ] to not include 'exam_vis_1798103846904_hidden'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:176:44
    174|
    175|   it('de an khong hien du cong khai', async () => {
    176|     expect(await visibleIds(studentA)).not.toContain(examHidden);
       |                                            ^
    177|   });
    178|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > de an khong hien du hoc vien la thanh vien
AssertionError: expected [ …(4) ] to not include 'exam_vis_1798103846904_hidden_classed'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:181:44
    179|   it('de an khong hien du hoc vien la thanh vien', async () => {
    180|     // examHiddenClassed is hidden and assigned to classB; studentB is…
    181|     expect(await visibleIds(studentB)).not.toContain(examHiddenClassed…
       |                                            ^
    182|     expect(await listedIds(studentB)).not.toContain(examHiddenClassed);
    183|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de an khong hien"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  2 passed | 9 skipped (11)
   Start at  16:17:28
   Duration  1.54s (setup 41%, tests 37%, import 16%, transform 6%, worker 1%)

EXIT=0
```
---

### T2b — Bo nhanh classes: { none: {} } khoi studentVisibleExamWhere

- File bị đột biến: `src/features/exams/lib/exam-visibility.ts`
- File test: `src/features/exams/lib/exam-visibility.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de trong thi cong khai"`
- Ký vọng đỏ: đúng test `de trong thi cong khai` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de trong thi cong khai"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/lib/exam-visibility.integration.test.ts (11 tests | 1 failed | 10 skipped) 588ms
   ❯ exam visibility where helpers (11)
     × de trong thi cong khai 50ms

 Test Files  1 failed (1)
      Tests  1 failed | 10 skipped (11)
   Start at  16:17:30
   Duration  1.89s (setup 43%, tests 38%, import 12%, transform 7%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > de trong thi cong khai
AssertionError: expected [ 'exam_vis_1798103851957_multi' ] to include 'exam_vis_1798103851957_public'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:150:40
    148|
    149|   it('de trong thi cong khai', async () => {
    150|     expect(await visibleIds(studentB)).toContain(examPublic);
       |                                        ^
    151|   });
    152|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de trong thi cong khai"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 10 skipped (11)
   Start at  16:17:33
   Duration  1.46s (tests 44%, setup 34%, import 16%, transform 6%, worker 1%)

EXIT=0
```
---

### T2c — Bo dieu kien studentId trong members.some

- File bị đột biến: `src/features/exams/lib/exam-visibility.ts`
- File test: `src/features/exams/lib/exam-visibility.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de co lop va hoc vien khong co lop thi an"`
- Ký vọng đỏ: đúng test `de co lop va hoc vien khong co lop thi an` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de co lop va hoc vien khong co lop thi an"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/lib/exam-visibility.integration.test.ts (11 tests | 1 failed | 10 skipped) 434ms
   ❯ exam visibility where helpers (11)
     × de co lop va hoc vien khong co lop thi an 27ms

 Test Files  1 failed (1)
      Tests  1 failed | 10 skipped (11)
   Start at  16:17:35
   Duration  1.42s (tests 39%, setup 37%, import 15%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > de co lop va hoc vien khong co lop thi an
AssertionError: expected [ …(5) ] to not include 'exam_vis_1798103856633_nomember'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:154:44
    152|
    153|   it('de co lop va hoc vien khong co lop thi an', async () => {
    154|     expect(await visibleIds(studentB)).not.toContain(examNoMember);
       |                                            ^
    155|   });
    156|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "de co lop va hoc vien khong co lop thi an"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 10 skipped (11)
   Start at  16:17:37
   Duration  1.55s (tests 46%, setup 36%, import 12%, transform 5%, worker 1%)

EXIT=0
```
---

### T2d — Bo nhanh attempts.some.studentId khoi studentListedExamWhere

- File bị đột biến: `src/features/exams/lib/exam-visibility.ts`
- File test: `src/features/exams/lib/exam-visibility.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "danh sach giu de"`
- Ký vọng đỏ: đúng test `danh sach giu de` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "danh sach giu de"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/lib/exam-visibility.integration.test.ts (11 tests | 2 failed | 9 skipped) 426ms
   ❯ exam visibility where helpers (11)
     × danh sach giu de da co luot du bi xoa khoi lop 37ms
     × danh sach giu de da nop du bi xoa khoi lop 8ms

 Test Files  1 failed (1)
      Tests  2 failed | 9 skipped (11)
   Start at  16:17:40
   Duration  1.43s (tests 41%, setup 33%, import 16%, transform 9%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > danh sach giu de da co luot du bi xoa khoi lop
AssertionError: expected [ Array(2) ] to include 'exam_vis_1798103861015_removed'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:187:39
    185|   it('danh sach giu de da co luot du bi xoa khoi lop', async () => {
    186|     expect(await visibleIds(studentB)).not.toContain(examRemoved);
    187|     expect(await listedIds(studentB)).toContain(examRemoved);
       |                                       ^
    188|   });
    189|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |integration| src/features/exams/lib/exam-visibility.integration.test.ts > exam visibility where helpers > danh sach giu de da nop du bi xoa khoi lop
AssertionError: expected [ Array(2) ] to include 'exam_vis_1798103861015_removed'
 ❯ src/features/exams/lib/exam-visibility.integration.test.ts:192:39
    190|   it('danh sach giu de da nop du bi xoa khoi lop', async () => {
    191|     // examRemoved attempt is SUBMITTED; studentB no longer has class …
    192|     expect(await listedIds(studentB)).toContain(examRemoved);
       |                                       ^
    193|   });
    194|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts -t "danh sach giu de"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  2 passed | 9 skipped (11)
   Start at  16:17:42
   Duration  1.41s (setup 42%, tests 39%, import 14%, transform 5%)

EXIT=0
```
---

### Task 3: cưỡng chế phía học viên (startAttempt / listStudentExams)

### T3a — Chuyen kiem tra visibility len truoc nhanh current resume

- File bị đột biến: `src/features/attempts/lib/attempt-service.ts`
- File test: `src/features/attempts/class-access.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "bi xoa khoi lop khi dang lam startAttempt tra luot cu"`
- Ký vọng đỏ: đúng test `bi xoa khoi lop khi dang lam startAttempt tra luot cu` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "bi xoa khoi lop khi dang lam startAttempt tra luot cu"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/attempts/class-access.integration.test.ts (17 tests | 1 failed | 16 skipped) 546ms
   ❯ startAttempt theo lop (8)
     × bi xoa khoi lop khi dang lam startAttempt tra luot cu va nop duoc 74ms

 Test Files  1 failed (1)
      Tests  1 failed | 16 skipped (17)
   Start at  16:17:44
   Duration  1.88s (tests 38%, setup 33%, import 15%, transform 13%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/attempts/class-access.integration.test.ts > startAttempt theo lop > bi xoa khoi lop khi dang lam startAttempt tra luot cu va nop duoc
AttemptStartError: Attempt start failed: NOT_FOUND
 ❯ src/features/attempts/lib/attempt-service.ts:138:27
    136|         select: { id: true },
    137|       });
    138|       if (!visible) throw new AttemptStartError('NOT_FOUND');
       |                           ^
    139|
    140|       const current = exam.attempts[0];
 ❯ Proxy._transactionWithCallback node_modules/@prisma/client/src/runtime/getPrismaClient.ts:859:18
 ❯ runSerializable src/features/attempts/lib/attempt-service.ts:84:14
 ❯ Module.startAttempt src/features/attempts/lib/attempt-service.ts:114:10
 ❯ src/features/attempts/class-access.integration.test.ts:395:21

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "bi xoa khoi lop khi dang lam startAttempt tra luot cu"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 16 skipped (17)
   Start at  16:17:47
   Duration  1.56s (tests 48%, setup 33%, import 14%, transform 5%)

EXIT=0
```
---

### T3b — Bo kiem tra visibility trong startAttempt

- File bị đột biến: `src/features/attempts/lib/attempt-service.ts`
- File test: `src/features/attempts/class-access.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "ngoai lop nem NOT_FOUND"`
- Ký vọng đỏ: đúng test `ngoai lop nem NOT_FOUND` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "ngoai lop nem NOT_FOUND"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/attempts/class-access.integration.test.ts (17 tests | 1 failed | 16 skipped) 578ms
   ❯ startAttempt theo lop (8)
     × ngoai lop nem NOT_FOUND 76ms

 Test Files  1 failed (1)
      Tests  1 failed | 16 skipped (17)
   Start at  16:17:49
   Duration  1.74s (tests 39%, setup 36%, import 14%, transform 10%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/attempts/class-access.integration.test.ts > startAttempt theo lop > ngoai lop nem NOT_FOUND
AssertionError: promise resolved "{ …(18) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "allowReview": false,
+   "attemptNumber": 1,
+   "createdAt": 2026-12-24T09:17:51.247Z,
+   "durationSeconds": 1800,
+   "examId": "exam_clsaccess_1798103870376_b0ep_a",
+   "expiresAt": 2026-12-24T09:47:51.206Z,
+   "extraSeconds": 0,
+   "id": "cmy1cmakv00014kwmdk9633eo",
+   "maxScore": 5,
+   "questions": [
+     {
+       "attemptId": "cmy1cmakv00014kwmdk9633eo",
+       "awardedPoints": null,
+       "id": "cmy1cmakx00024kwmmkbjn726",
+       "isCorrect": null,
+       "options": [
+         {
+           "attemptQuestionId": "cmy1cmakx00024kwmmkbjn726",
+           "id": "cmy1cmaky00034kwmsmhm9oon",
+           "isCorrect": true,
+           "sortOrder": 0,
+           "sourceOptionId": "cmy1cmaha00004kwm622vcq6b",
+           "text": "Dung",
+         },
+       ],
+       "points": 5,
+       "sortOrder": 0,
+       "sourceQuestionId": "question_clsaccess_1798103870376_b0ep",
+       "text": "Cau hoi",
+       "type": "SINGLE",
+     },
+   ],
+   "score": null,
+   "seed": "20d45f1f3004e004a17f242903795226",
+   "startedAt": 2026-12-24T09:17:51.206Z,
+   "status": "IN_PROGRESS",
+   "studentId": "user_clsaccess_1798103870376_b0ep_outsider",
+   "submittedAt": null,
+   "updatedAt": 2026-12-24T09:17:51.247Z,
+   "windowClosesAt": 2099-01-01T00:00:00.000Z,
  }

 ❯ src/features/attempts/class-access.integration.test.ts:331:75
    329|   it('ngoai lop nem NOT_FOUND', async () => {
    330|     ctx.currentId = outsiderId;
    331|     await expect(startAttempt({ examId: examAId, studentId: outsiderId…
       |                                                                           ^
    332|       code: 'NOT_FOUND',
    333|     });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "ngoai lop nem NOT_FOUND"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 16 skipped (17)
   Start at  16:17:52
   Duration  1.42s (tests 44%, setup 35%, import 14%, transform 6%, worker 1%)

EXIT=0
```
---

### T3c — Doi listStudentExams tu studentListedExamWhere sang studentVisibleExamWhere

- File bị đột biến: `src/features/attempts/queries.ts`
- File test: `src/features/attempts/class-access.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep"`
- Ký vọng đỏ: đúng test `da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/attempts/class-access.integration.test.ts (17 tests | 1 failed | 16 skipped) 757ms
   ❯ startAttempt theo lop (8)
     × da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep 182ms

 Test Files  1 failed (1)
      Tests  1 failed | 16 skipped (17)
   Start at  16:17:54
   Duration  1.92s (tests 48%, setup 31%, import 12%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/attempts/class-access.integration.test.ts > startAttempt theo lop > da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep
AssertionError: expected undefined to be 'cmy1cme6a0001ewwmcu8n89cf' // Object.is equality

- Expected:
"cmy1cme6a0001ewwmcu8n89cf"

+ Received:
undefined

 ❯ src/features/attempts/class-access.integration.test.ts:382:37
    380|     const exams = await listStudentExams();
    381|     const hidden = exams.find((exam) => exam.id === removalExamId);
    382|     expect(hidden?.activeAttemptId).toBe(attempt.id);
       |                                     ^
    383|   });
    384|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 16 skipped (17)
   Start at  16:17:57
   Duration  1.43s (tests 63%, setup 20%, import 12%, transform 4%)

EXIT=0
```
---

### T3d — Bo hiddenFromStudents: false khoi studentVisibleExamWhere

- File bị đột biến: `src/features/exams/lib/exam-visibility.ts`
- File test: `src/features/attempts/class-access.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "startAttempt de an nem NOT_FOUND"`
- Ký vọng đỏ: đúng test `startAttempt de an nem NOT_FOUND` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "startAttempt de an nem NOT_FOUND"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/attempts/class-access.integration.test.ts (17 tests | 1 failed | 16 skipped) 393ms
   ❯ startAttempt theo lop (8)
     × startAttempt de an nem NOT_FOUND 46ms

 Test Files  1 failed (1)
      Tests  1 failed | 16 skipped (17)
   Start at  16:17:59
   Duration  1.04s (tests 51%, setup 30%, import 12%, transform 6%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/attempts/class-access.integration.test.ts > startAttempt theo lop > startAttempt de an nem NOT_FOUND
AssertionError: promise resolved "{ …(18) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "allowReview": false,
+   "attemptNumber": 1,
+   "createdAt": 2026-12-24T09:18:00.166Z,
+   "durationSeconds": 1800,
+   "examId": "exam_clsaccess_1798103879684_5s67_hidden",
+   "expiresAt": 2026-12-24T09:48:00.144Z,
+   "extraSeconds": 0,
+   "id": "cmy1cmhgm0001d4wm4d6cobdt",
+   "maxScore": 5,
+   "questions": [
+     {
+       "attemptId": "cmy1cmhgm0001d4wm4d6cobdt",
+       "awardedPoints": null,
+       "id": "cmy1cmhgo0002d4wmsli555v6",
+       "isCorrect": null,
+       "options": [
+         {
+           "attemptQuestionId": "cmy1cmhgo0002d4wmsli555v6",
+           "id": "cmy1cmhgp0003d4wme2yxctqi",
+           "isCorrect": true,
+           "sortOrder": 0,
+           "sourceOptionId": "cmy1cmhek0000d4wmwzvbu2ye",
+           "text": "Dung",
+         },
+       ],
+       "points": 5,
+       "sortOrder": 0,
+       "sourceQuestionId": "question_clsaccess_1798103879684_5s67",
+       "text": "Cau hoi",
+       "type": "SINGLE",
+     },
+   ],
+   "score": null,
+   "seed": "ea0539559d044bc7e38bb23b82d5531a",
+   "startedAt": 2026-12-24T09:18:00.144Z,
+   "status": "IN_PROGRESS",
+   "studentId": "user_clsaccess_1798103879684_5s67_student",
+   "submittedAt": null,
+   "updatedAt": 2026-12-24T09:18:00.166Z,
+   "windowClosesAt": 2099-01-01T00:00:00.000Z,
  }

 ❯ src/features/attempts/class-access.integration.test.ts:351:68
    349|   it('startAttempt de an nem NOT_FOUND', async () => {
    350|     ctx.currentId = studentId;
    351|     await expect(startAttempt({ examId: hiddenExamId, studentId })).re…
       |                                                                    ^
    352|       code: 'NOT_FOUND',
    353|     });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/attempts/class-access.integration.test.ts -t "startAttempt de an nem NOT_FOUND"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 16 skipped (17)
   Start at  16:18:00
   Duration  954ms (tests 48%, setup 33%, import 13%, transform 6%, worker 1%)

EXIT=0
```
---

### Task 4: query/action quản lý lớp của giáo viên

### T4a — Bo owner scope o renameClass

- File bị đột biến: `src/features/classes/lib/class-service.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong doi ten duoc"`
- Ký vọng đỏ: đúng test `giao vien khac khong doi ten duoc` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong doi ten duoc"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 1 failed | 18 skipped) 649ms
   ❯ class actions (19)
     × giao vien khac khong doi ten duoc 82ms

 Test Files  1 failed (1)
      Tests  1 failed | 18 skipped (19)
   Start at  16:18:02
   Duration  1.86s (tests 39%, import 31%, transform 16%, setup 14%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > giao vien khac khong doi ten duoc
AssertionError: promise resolved "{ ok: true, …(2) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "fieldErrors": {},
+   "message": "Đã đổi tên lớp.",
+   "ok": true,
  }

 ❯ src/features/classes/actions.integration.test.ts:166:6
    164|     await expect(
    165|       renameClassAction(initialActionState, form({ classId: classRenam…
    166|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    167|     const found = await prisma.class.findUniqueOrThrow({ where: { id: …
    168|     expect(found.name).toBe('Lop doi ten ' + ctx.suffix);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong doi ten duoc"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 18 skipped (19)
   Start at  16:18:04
   Duration  1.62s (setup 34%, tests 33%, import 26%, transform 6%, worker 1%)

EXIT=0
```
---

### T4b — Bo owner scope o deleteClass

- File bị đột biến: `src/features/classes/lib/class-service.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong xoa duoc"`
- Ký vọng đỏ: đúng test `giao vien khac khong xoa duoc` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong xoa duoc"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 1 failed | 18 skipped) 643ms
   ❯ class actions (19)
     × giao vien khac khong xoa duoc 83ms

 Test Files  1 failed (1)
      Tests  1 failed | 18 skipped (19)
   Start at  16:18:07
   Duration  2.02s (tests 39%, setup 29%, import 22%, transform 9%, worker 2%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > giao vien khac khong xoa duoc
AssertionError: promise resolved "{ ok: true, …(2) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "fieldErrors": {},
+   "message": "Đã xóa lớp.",
+   "ok": true,
  }

 ❯ src/features/classes/actions.integration.test.ts:193:6
    191|     await expect(
    192|       deleteClassAction(initialActionState, form({ classId: classRenam…
    193|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    194|     expect(await prisma.class.findUnique({ where: { id: classRenameId …
    195|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong xoa duoc"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 18 skipped (19)
   Start at  16:18:09
   Duration  1.58s (tests 45%, setup 29%, import 21%, transform 5%, worker 1%)

EXIT=0
```
---

### T4c — Bo owner scope o buoc kiem tra lop cua addClassMember

- File bị đột biến: `src/features/classes/lib/class-service.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong them hoc vien vao lop"`
- Ký vọng đỏ: đúng test `giao vien khac khong them hoc vien vao lop` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong them hoc vien vao lop"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 1 failed | 18 skipped) 477ms
   ❯ class actions (19)
     × giao vien khac khong them hoc vien vao lop (404) 90ms

 Test Files  1 failed (1)
      Tests  1 failed | 18 skipped (19)
   Start at  16:18:12
   Duration  1.47s (tests 38%, setup 30%, import 24%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > giao vien khac khong them hoc vien vao lop (404)
AssertionError: promise resolved "{ ok: true, …(2) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "fieldErrors": {},
+   "message": "Đã thêm học viên.",
+   "ok": true,
  }

 ❯ src/features/classes/actions.integration.test.ts:296:6
    294|         form({ classId: classMembersId, username: 'student_' + ctx.suf…
    295|       ),
    296|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    297|   });
    298|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "giao vien khac khong them hoc vien vao lop"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 18 skipped (19)
   Start at  16:18:14
   Duration  1.55s (tests 47%, setup 28%, import 20%, transform 5%, worker 1%)

EXIT=0
```
---

### T4d — Bo catch P2003 trong deleteClass

- File bị đột biến: `src/features/classes/lib/class-service.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "xoa lop dang gan de bi chan va giu nguyen lop|xoa lop dung luc de duoc gan tra thong bao chan khong loi 500"`
- Ký vọng đỏ: đúng test `xoa lop dang gan de bi chan va giu nguyen lop|xoa lop dung luc de duoc gan tra thong bao chan khong loi 500` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "xoa lop dang gan de bi chan va giu nguyen lop|xoa lop dung luc de duoc gan tra thong bao chan khong loi 500"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 2 failed | 17 skipped) 1062ms
   ❯ class actions (19)
     × xoa lop dang gan de bi chan va giu nguyen lop 68ms
     × xoa lop dung luc de duoc gan tra thong bao chan khong loi 500 616ms

 Test Files  1 failed (1)
      Tests  2 failed | 17 skipped (19)
   Start at  16:18:16
   Duration  2.39s (tests 50%, setup 23%, import 20%, transform 6%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > xoa lop dang gan de bi chan va giu nguyen lop
PrismaClientKnownRequestError: 
Invalid `getPrisma().class.deleteMany()` invocation in
D:/thuc tap/test-site/src/features/classes/lib/class-service.ts:38:43

  35 }
  36 
  37 export async function deleteClass(scope: ClassScope, classId: string): Promise<ActionState> {
→ 38   const deleted = await getPrisma().class.deleteMany(
Foreign key constraint violated on the constraint: `ExamClass_classId_fkey`
 ❯ vn.handleRequestError node_modules/@prisma/client/src/runtime/RequestHandler.ts:238:13
 ❯ vn.handleAndLogRequestError node_modules/@prisma/client/src/runtime/RequestHandler.ts:184:12
 ❯ vn.request node_modules/@prisma/client/src/runtime/RequestHandler.ts:153:12
 ❯ a node_modules/@prisma/client/src/runtime/getPrismaClient.ts:1012:24
 ❯ deleteClass src/features/classes/lib/class-service.ts:38:19
     36|
     37| export async function deleteClass(scope: ClassScope, classId: string):…
     38|   const deleted = await getPrisma().class.deleteMany({ where: where(sc…
       |                   ^
     39|   if (deleted.count === 0) notFound();
     40|   return { ok: true, message: 'Đã xóa lớp.', fieldErrors: {} };
 ❯ Module.deleteClassAction src/features/classes/actions.ts:94:18
 ❯ src/features/classes/actions.integration.test.ts:262:20

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > xoa lop dung luc de duoc gan tra thong bao chan khong loi 500
PrismaClientKnownRequestError: 
Invalid `getPrisma().class.deleteMany()` invocation in
D:/thuc tap/test-site/src/features/classes/lib/class-service.ts:38:43

  35 }
  36 
  37 export async function deleteClass(scope: ClassScope, classId: string): Promise<ActionState> {
→ 38   const deleted = await getPrisma().class.deleteMany(
Foreign key constraint violated on the constraint: `ExamClass_classId_fkey`
 ❯ vn.handleRequestError node_modules/@prisma/client/src/runtime/RequestHandler.ts:238:13
 ❯ vn.handleAndLogRequestError node_modules/@prisma/client/src/runtime/RequestHandler.ts:184:12
 ❯ vn.request node_modules/@prisma/client/src/runtime/RequestHandler.ts:153:12
 ❯ a node_modules/@prisma/client/src/runtime/getPrismaClient.ts:1012:24
 ❯ deleteClass src/features/classes/lib/class-service.ts:38:19
     36|
     37| export async function deleteClass(scope: ClassScope, classId: string):…
     38|   const deleted = await getPrisma().class.deleteMany({ where: where(sc…
       |                   ^
     39|   if (deleted.count === 0) notFound();
     40|   return { ok: true, message: 'Đã xóa lớp.', fieldErrors: {} };
 ❯ Module.deleteClassAction src/features/classes/actions.ts:94:18
 ❯ src/features/classes/actions.integration.test.ts:339:22

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "xoa lop dang gan de bi chan va giu nguyen lop|xoa lop dung luc de duoc gan tra thong bao chan khong loi 500"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  2 passed | 17 skipped (19)
   Start at  16:18:20
   Duration  2.32s (tests 50%, setup 29%, import 17%, transform 4%, worker 1%)

EXIT=0
```
---

### T4e — Bo dieu kien role STUDENT trong addClassMember

- File bị đột biến: `src/features/classes/lib/class-service.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "khong them duoc tai khoan khong phai STUDENT"`
- Ký vọng đỏ: đúng test `khong them duoc tai khoan khong phai STUDENT` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "khong them duoc tai khoan khong phai STUDENT"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 1 failed | 18 skipped) 431ms
   ❯ class actions (19)
     × khong them duoc tai khoan khong phai STUDENT 77ms

 Test Files  1 failed (1)
      Tests  1 failed | 18 skipped (19)
   Start at  16:18:23
   Duration  2.02s (setup 41%, tests 28%, import 23%, transform 7%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > khong them duoc tai khoan khong phai STUDENT
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ src/features/classes/actions.integration.test.ts:229:23
    227|       form({ classId: classMembersId, username: 'teacher2_' + ctx.suff…
    228|     );
    229|     expect(result.ok).toBe(false);
       |                       ^
    230|     expect(result.fieldErrors.username).toEqual(['Không tìm thấy học v…
    231|     expect(

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "khong them duoc tai khoan khong phai STUDENT"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 18 skipped (19)
   Start at  16:18:26
   Duration  1.53s (tests 36%, setup 36%, import 22%, transform 6%, worker 1%)

EXIT=0
```
---

### T4f — Bo requireRole('TEACHER') trong createClassAction

- File bị đột biến: `src/features/classes/actions.ts`
- File test: `src/features/classes/actions.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "goi action bang vai tro STUDENT bi tu choi"`
- Ký vọng đỏ: đúng test `goi action bang vai tro STUDENT bi tu choi` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "goi action bang vai tro STUDENT bi tu choi"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/actions.integration.test.ts (19 tests | 1 failed | 18 skipped) 602ms
   ❯ class actions (19)
     × goi action bang vai tro STUDENT bi tu choi 113ms

 Test Files  1 failed (1)
      Tests  1 failed | 18 skipped (19)
   Start at  16:18:28
   Duration  1.81s (tests 40%, setup 32%, import 20%, transform 8%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/actions.integration.test.ts > class actions > goi action bang vai tro STUDENT bi tu choi
AssertionError: expected [Function] to throw error including 'NEXT_NOT_FOUND' but got '\nInvalid `getPrisma().class.create()…'

- Expected
+ Received

- NEXT_NOT_FOUND
+
+ Invalid `getPrisma().class.create()` invocation in
+ D:/thuc tap/test-site/src/features/classes/actions.ts:47:29
+
+   44 }
+   45 
+   46 try {
+ → 47   await getPrisma().class.create(
+ Foreign key constraint violated on the constraint: `Class_ownerId_fkey`

 ❯ src/features/classes/actions.integration.test.ts:279:6
    277|     await expect(
    278|       createClassAction(initialActionState, form({ name: 'Lop hoc vien…
    279|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    280|   });
    281|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "goi action bang vai tro STUDENT bi tu choi"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 18 skipped (19)
   Start at  16:18:31
   Duration  1.52s (tests 38%, setup 32%, import 24%, transform 6%, worker 1%)

EXIT=0
```
---

### Task 5 và Task 7: mutation E2E (UI lớp và chọn lớp trong form đề)

### T5a — Bo disabled={hasExams || deletePending} o nut Xoa lop

- File bị đột biến: `src/features/classes/components/ClassDetail.tsx`
- File test E2E: `e2e/class-management.spec.ts`
- Lệnh build: `npm run build`
- Lệnh test: `npx playwright test e2e/class-management.spec.ts`
- Ký vọng đỏ: nut Xoa lop cua lop co de khong con disabled (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 327ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 295ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 5.4s
  Running TypeScript ...
  Finished TypeScript in 9.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 2.1s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần đỏ — chạy E2E

```text
$ npx playwright test e2e/class-management.spec.ts

Running 2 tests using 2 workers

  x  2 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (15.3s)
  x  1 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (15.7s)


  1) [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 

    Error: expect(locator).toBeDisabled() failed

    Locator:  getByRole('button', { name: 'Xóa lớp' })
    Expected: disabled
    Received: enabled
    Timeout:  5000ms

    Call log:
      - Expect "toBeDisabled" getByRole('button', { name: 'Xóa lớp' }) with timeout 5000ms
      - waiting for getByRole('button', { name: 'Xóa lớp' })
        14 × locator resolved to <button type="submit" class="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-neutral-600)] px-3 py-2 text-sm font-medium hover:bg-[var(--color-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-60">Xóa lớp</button>
           - unexpected value "enabled"


      88 |       page.getByRole('link', { name: fixture.classedExamTitle, exact: true }),
      89 |     ).toBeVisible();
    > 90 |     await expect(page.getByRole('button', { name: 'Xóa lớp' })).toBeDisabled();
         |                                                                 ^
      91 |   } finally {
      92 |     await fixture.cleanup();
      93 |   }
        at D:\thuc tap\test-site\e2e\class-management.spec.ts:90:65

    Error Context: test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\trace.zip
    Usage:

        npx playwright show-trace test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 

    Error: expect(locator).toBeDisabled() failed

    Locator:  getByRole('button', { name: 'Xóa lớp' })
    Expected: disabled
    Received: enabled
    Timeout:  5000ms

    Call log:
      - Expect "toBeDisabled" getByRole('button', { name: 'Xóa lớp' }) with timeout 5000ms
      - waiting for getByRole('button', { name: 'Xóa lớp' })
        14 × locator resolved to <button type="submit" class="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-neutral-600)] px-3 py-2 text-sm font-medium hover:bg-[var(--color-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-60">Xóa lớp</button>
           - unexpected value "enabled"


      88 |       page.getByRole('link', { name: fixture.classedExamTitle, exact: true }),
      89 |     ).toBeVisible();
    > 90 |     await expect(page.getByRole('button', { name: 'Xóa lớp' })).toBeDisabled();
         |                                                                 ^
      91 |   } finally {
      92 |     await fixture.cleanup();
      93 |   }
        at D:\thuc tap\test-site\e2e\class-management.spec.ts:90:65

    Error Context: test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\trace.zip
    Usage:

        npx playwright show-trace test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2 failed
    [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 
    [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 
[WebServer] (node:15520) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:7504) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:7224) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 297ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 94ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1949ms
  Running TypeScript ...
  Finished TypeScript in 6.1s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1768ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần xanh — chạy E2E

```text
$ npx playwright test e2e/class-management.spec.ts

Running 2 tests using 2 workers

  ok 2 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (9.7s)
  ok 1 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (10.0s)

  2 passed (14.1s)
[WebServer] (node:2468) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:12672) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:12192) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```
---

### T5b — Doi label o them hoc vien thanh Ten tai khoan hoc vien

- File bị đột biến: `src/features/classes/components/ClassDetail.tsx`
- File test E2E: `e2e/class-management.spec.ts`
- Lệnh build: `npm run build`
- Lệnh test: `npx playwright test e2e/class-management.spec.ts`
- Ký vọng đỏ: E2E khong tim thay label Ten dang nhap hoc vien (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 182ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 38ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1305ms
  Running TypeScript ...
  Finished TypeScript in 3.5s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 942ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần đỏ — chạy E2E

```text
$ npx playwright test e2e/class-management.spec.ts

Running 2 tests using 2 workers

  x  2 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (2.0m)
  x  1 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (2.0m)


  1) [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 

    Test timeout of 120000ms exceeded.

    Error: locator.click: Test timeout of 120000ms exceeded.
    Call log:
      - waiting for getByLabel('Tên đăng nhập học viên')


      51 |     // Them hoc vien bang ban phim (Tab toi o "Ten dang nhap hoc vien", go, Enter)
      52 |     const usernameInput = page.getByLabel('Tên đăng nhập học viên');
    > 53 |     await usernameInput.click();
         |                         ^
      54 |     await usernameInput.fill(fixture.studentInUsername);
      55 |     await usernameInput.press('Enter');
      56 |     await expect(page.getByText(fixture.studentInUsername)).toBeVisible();
        at D:\thuc tap\test-site\e2e\class-management.spec.ts:53:25

    Error Context: test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\trace.zip
    Usage:

        npx playwright show-trace test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-chromium\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 

    Test timeout of 120000ms exceeded.

    Error: locator.click: Test timeout of 120000ms exceeded.
    Call log:
      - waiting for getByLabel('Tên đăng nhập học viên')


      51 |     // Them hoc vien bang ban phim (Tab toi o "Ten dang nhap hoc vien", go, Enter)
      52 |     const usernameInput = page.getByLabel('Tên đăng nhập học viên');
    > 53 |     await usernameInput.click();
         |                         ^
      54 |     await usernameInput.fill(fixture.studentInUsername);
      55 |     await usernameInput.press('Enter');
      56 |     await expect(page.getByText(fixture.studentInUsername)).toBeVisible();
        at D:\thuc tap\test-site\e2e\class-management.spec.ts:53:25

    Error Context: test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\trace.zip
    Usage:

        npx playwright show-trace test-results\class-management-giao-vien-4ac25-thay-chan-xoa-khi-lop-co-de-pixel7\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2 failed
    [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 
    [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de 
[WebServer] (node:1344) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:9548) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6796) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 380ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 64ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 2.1s
  Running TypeScript ...
  Finished TypeScript in 6.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1370ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần xanh — chạy E2E

```text
$ npx playwright test e2e/class-management.spec.ts

Running 2 tests using 2 workers

  ok 2 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (9.5s)
  ok 1 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (9.7s)

  2 passed (15.0s)
[WebServer] (node:9704) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:1096) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:20136) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```
---

### T7a — Doi name="classIds" thanh name="classIdsBroken"

- File bị đột biến: `src/features/teacher/components/ExamCreateForm.tsx`
- File test E2E: `e2e/class-exam-form.spec.ts`
- Lệnh build: `npm run build`
- Lệnh test: `npx playwright test e2e/class-exam-form.spec.ts --project=chromium`
- Ký vọng đỏ: classIds khong duoc submit nen trang chi tiet khong hien Lop: <ten lop> (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 245ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 83ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1937ms
  Running TypeScript ...
  Finished TypeScript in 6.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1541ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần đỏ — chạy E2E

```text
$ npx playwright test e2e/class-exam-form.spec.ts --project=chromium

Running 1 test using 1 worker

  x  1 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (9.3s)


  1) [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua 

    Error: expect(locator).toBeVisible() failed

    Locator: getByText('Lớp: Lop E2E e2e_cls_my1cupsp_jzuwey')
    Expected: visible
    Timeout: 5000ms
    Error: element(s) not found

    Call log:
      - Expect "toBeVisible" getByText('Lớp: Lop E2E e2e_cls_my1cupsp_jzuwey') with timeout 5000ms
      - waiting for getByText('Lớp: Lop E2E e2e_cls_my1cupsp_jzuwey')


      33 |     await page.goto('/teacher/exams');
      34 |     await page.getByRole('link', { name: fixture.className }).first().click();
    > 35 |     await expect(page.getByText(`Lớp: ${fixture.className}`)).toBeVisible();
         |                                                               ^
      36 |     await page.getByRole('link', { name: 'Sửa' }).click();
      37 |
      38 |     const checked = page.getByRole('checkbox', { name: fixture.className, exact: true });
        at D:\thuc tap\test-site\e2e\class-exam-form.spec.ts:35:63

    Error Context: test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\trace.zip
    Usage:

        npx playwright show-trace test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua 
[WebServer] (node:13404) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:10108) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 374ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 87ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1647ms
  Running TypeScript ...
  Finished TypeScript in 5.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1749ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần xanh — chạy E2E

```text
$ npx playwright test e2e/class-exam-form.spec.ts --project=chromium

Running 1 test using 1 worker

  ok 1 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (5.4s)

  1 passed (9.2s)
[WebServer] (node:19636) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:9524) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```
---

### T7b — Bo defaultChecked={exam?.classIds?.includes(item.id)} o checkbox lop

- File bị đột biến: `src/features/teacher/components/ExamCreateForm.tsx`
- File test E2E: `e2e/class-exam-form.spec.ts`
- Lệnh build: `npm run build`
- Lệnh test: `npx playwright test e2e/class-exam-form.spec.ts --project=chromium`
- Ký vọng đỏ: checkbox lop khong duoc chon san khi mo form sua (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 440ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 69ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1674ms
  Running TypeScript ...
  Finished TypeScript in 5.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1619ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần đỏ — chạy E2E

```text
$ npx playwright test e2e/class-exam-form.spec.ts --project=chromium

Running 1 test using 1 worker

  x  1 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (10.2s)


  1) [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua 

    Error: expect(locator).toBeChecked() failed

    Locator:  getByRole('checkbox', { name: 'Lop E2E e2e_cls_my1cw1b6_csyjza', exact: true })
    Expected: checked
    Received: unchecked
    Timeout:  5000ms

    Call log:
      - Expect "toBeChecked" getByRole('checkbox', { name: 'Lop E2E e2e_cls_my1cw1b6_csyjza', exact: true }) with timeout 5000ms
      - waiting for getByRole('checkbox', { name: 'Lop E2E e2e_cls_my1cw1b6_csyjza', exact: true })
        11 × locator resolved to <input type="checkbox" name="classIds" value="cmy1cw3910001aswm14qvi2pb" class="ml-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]"/>
           - unexpected value "unchecked"


      37 |
      38 |     const checked = page.getByRole('checkbox', { name: fixture.className, exact: true });
    > 39 |     await expect(checked).toBeChecked();
         |                           ^
      40 |     await checked.uncheck();
      41 |     await page.getByRole('button', { name: 'Lưu đề thi' }).click();
      42 |     await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();
        at D:\thuc tap\test-site\e2e\class-exam-form.spec.ts:39:27

    Error Context: test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\trace.zip
    Usage:

        npx playwright show-trace test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-chromium\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua 
[WebServer] (node:5572) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:15560) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên) — build

```text
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 299ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 68ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1557ms
  Running TypeScript ...
  Finished TypeScript in 6.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1879ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
```
#### Lần xanh — chạy E2E

```text
$ npx playwright test e2e/class-exam-form.spec.ts --project=chromium

Running 1 test using 1 worker

  ok 1 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (5.2s)

  1 passed (9.1s)
[WebServer] (node:8724) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:5556) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```
---

### Task 6: gán lớp khi tạo/sửa đề

### T6a — Bo loc ownerId khi dong bo ExamClass trong saveExamAction

- File bị đột biến: `src/features/exams/actions.ts`
- File test: `src/features/exams/class-assignment.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "giao vien sua de khong xoa lien ket lop cua nguoi khac"`
- Ký vọng đỏ: đúng test `giao vien sua de khong xoa lien ket lop cua nguoi khac` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).
- Commit code-under-test (chạy lại): `53035b6` (branch `fix/fr27-fr24-review-b1-b4`, ngày 2026-12-28)

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "giao vien sua de khong xoa lien ket lop cua nguoi khac"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/class-assignment.integration.test.ts (10 tests | 1 failed | 8 skipped) 685ms
   ❯ exam class assignment (10)
     × giao vien sua de khong xoa lien ket lop cua nguoi khac 107ms

 Test Files  1 failed | 1 skipped (2)
      Tests  1 failed | 1 passed | 16 skipped (18)
   Start at  12:13:22
   Duration  4.04s (setup 37%, import 29%, tests 20%, transform 13%, worker 1%)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/class-assignment.integration.test.ts > exam class assignment > giao vien sua de khong xoa lien ket lop cua nguoi khac
AssertionError: expected [ { …(2) } ] to deeply equal [ { …(2) }, { …(2) } ]

- Expected
+ Received

  [
    {
      "classId": "class_examcls_1798434805815_b",
      "examId": "cmy6tne1a00017owm1zynuw4j",
    },
-   {
-     "classId": "class_examcls_1798434805815_other",
-     "examId": "cmy6tne1a00017owm1zynuw4j",
-   },
  ]

 ❯ src/features/exams/class-assignment.integration.test.ts:209:18

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```

#### Lần xanh (sau khi hoàn nguyên)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "giao vien sua de khong xoa lien ket lop cua nguoi khac"

 RUN  v5.1.2 D:/thuc tap/test-site

 Test Files  1 passed | 1 skipped (2)
      Tests  2 passed | 16 skipped (18)
   Start at  12:13:37
   Duration  2.66s (setup 36%, import 30%, tests 25%, transform 7%, worker 1%)

EXIT=0
```

---
### T6b — Bo ownerId: session.id o class.findMany trong saveExamAction

- File bị đột biến: `src/features/exams/actions.ts`
- File test: `src/features/exams/class-assignment.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop cua giao vien khac tra 404 va khong tao de"`
- Ký vọng đỏ: đúng test `lop cua giao vien khac tra 404 va khong tao de` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop cua giao vien khac tra 404 va khong tao de"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/class-assignment.integration.test.ts (10 tests | 1 failed | 9 skipped) 649ms
   ❯ exam class assignment (10)
     × lop cua giao vien khac tra 404 va khong tao de 78ms

 Test Files  1 failed (1)
      Tests  1 failed | 9 skipped (10)
   Start at  16:18:39
   Duration  3.26s (setup 43%, tests 25%, import 19%, transform 12%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/class-assignment.integration.test.ts > exam class assignment > lop cua giao vien khac tra 404 va khong tao de
AssertionError: promise resolved "{ ok: true, …(2) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "fieldErrors": {},
+   "message": "Đã lưu đề thi.",
+   "ok": true,
  }

 ❯ src/features/exams/class-assignment.integration.test.ts:143:6
    141|     await expect(
    142|       saveExamAction(initialActionState, form({ title, classIds: [othe…
    143|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    144|     expect(await prisma.exam.count({ where: { authorId: teacherId, tit…
    145|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop cua giao vien khac tra 404 va khong tao de"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 9 skipped (10)
   Start at  16:18:43
   Duration  1.88s (tests 37%, setup 30%, import 25%, transform 8%, worker 1%)

EXIT=0
```
---

### T6c — Bo so sanh ownedClasses.length !== input.classIds.length

- File bị đột biến: `src/features/exams/actions.ts`
- File test: `src/features/exams/class-assignment.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop khong ton tai tra 404"`
- Ký vọng đỏ: đúng test `lop khong ton tai tra 404` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop khong ton tai tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/exams/class-assignment.integration.test.ts (10 tests | 1 failed | 9 skipped) 712ms
   ❯ exam class assignment (10)
     × lop khong ton tai tra 404 143ms

 Test Files  1 failed (1)
      Tests  1 failed | 9 skipped (10)
   Start at  16:18:46
   Duration  2.15s (tests 40%, setup 29%, import 21%, transform 8%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/exams/class-assignment.integration.test.ts > exam class assignment > lop khong ton tai tra 404
AssertionError: expected [Function] to throw error including 'NEXT_NOT_FOUND' but got '\nInvalid `transaction.examClass.crea…'

- Expected
+ Received

- NEXT_NOT_FOUND
+
+ Invalid `transaction.examClass.createMany()` invocation in
+ D:/thuc tap/test-site/src/features/exams/actions.ts:141:37
+
+   138   where: { examId, class: { ownerId: session.id } },
+   139 });
+   140 if (input.classIds.length > 0) {
+ → 141   await transaction.examClass.createMany(
+ Foreign key constraint violated on the constraint: `ExamClass_classId_fkey`

 ❯ src/features/exams/class-assignment.integration.test.ts:168:6
    166|     await expect(
    167|       saveExamAction(initialActionState, form({ title, classIds: ['cla…
    168|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    169|     expect(await prisma.exam.count({ where: { authorId: teacherId, tit…
    170|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts -t "lop khong ton tai tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 9 skipped (10)
   Start at  16:18:49
   Duration  1.80s (tests 37%, setup 30%, import 26%, transform 6%, worker 1%)

EXIT=0
```
---

### Task 8: quyền Admin

### T8a — Bo requireRole('ADMIN') trong adminCreateClassAction

- File bị đột biến: `src/features/classes/admin-actions.ts`
- File test: `src/features/classes/admin.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "giao vien goi action admin tra 404"`
- Ký vọng đỏ: đúng test `giao vien goi action admin tra 404` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "giao vien goi action admin tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/admin.integration.test.ts (18 tests | 1 failed | 17 skipped) 568ms
   ❯ admin class actions (18)
     × giao vien goi action admin tra 404 132ms

 Test Files  1 failed (1)
      Tests  1 failed | 17 skipped (18)
   Start at  16:18:52
   Duration  1.87s (tests 37%, setup 27%, import 24%, transform 11%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/admin.integration.test.ts > admin class actions > giao vien goi action admin tra 404
AssertionError: promise resolved "{ ok: true, …(2) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "fieldErrors": {},
+   "message": "Đã tạo lớp.",
+   "ok": true,
  }

 ❯ src/features/classes/admin.integration.test.ts:223:6
    221|     await expect(
    222|       adminCreateClassAction(initialActionState, form({ name: 'X', own…
    223|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    224|   });
    225|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "giao vien goi action admin tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 17 skipped (18)
   Start at  16:18:55
   Duration  1.60s (tests 32%, setup 32%, import 24%, transform 10%, worker 1%)

EXIT=0
```
---

### T8b — Bo dieu kien role TEACHER khi kiem tra ownerId

- File bị đột biến: `src/features/classes/admin-actions.ts`
- File test: `src/features/classes/admin.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin tao lop voi ownerId khong phai giao vien tra loi"`
- Ký vọng đỏ: đúng test `admin tao lop voi ownerId khong phai giao vien tra loi` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin tao lop voi ownerId khong phai giao vien tra loi"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/admin.integration.test.ts (18 tests | 1 failed | 17 skipped) 501ms
   ❯ admin class actions (18)
     × admin tao lop voi ownerId khong phai giao vien tra loi 67ms

 Test Files  1 failed (1)
      Tests  1 failed | 17 skipped (18)
   Start at  16:18:57
   Duration  1.86s (tests 33%, setup 31%, import 24%, transform 11%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/admin.integration.test.ts > admin class actions > admin tao lop voi ownerId khong phai giao vien tra loi
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ src/features/classes/admin.integration.test.ts:164:20
    162|       form({ name: 'Bad ' + ctx.suffix, ownerId: studentId }),
    163|     );
    164|     expect(res.ok).toBe(false);
       |                    ^
    165|     expect(res.fieldErrors.ownerId?.[0]).toBe('Không tìm thấy giáo viê…
    166|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin tao lop voi ownerId khong phai giao vien tra loi"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 17 skipped (18)
   Start at  16:19:00
   Duration  1.67s (setup 37%, tests 34%, import 21%, transform 6%, worker 1%)

EXIT=0
```
---

### T8c — Bo kiem tra ton tai lop/de trong adminAssignExamAction

- File bị đột biến: `src/features/classes/admin-actions.ts`
- File test: `src/features/classes/admin.integration.test.ts`
- Lệnh: `npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin gan de vao lop khong ton tai tra 404"`
- Ký vọng đỏ: đúng test `admin gan de vao lop khong ton tai tra 404` thất bại (EXIT=1); hoàn nguyên lại xanh (EXIT=0).

#### Lần đỏ (giấu guard)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin gan de vao lop khong ton tai tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |integration| src/features/classes/admin.integration.test.ts (18 tests | 1 failed | 17 skipped) 631ms
   ❯ admin class actions (18)
     × admin gan de vao lop khong ton tai tra 404 80ms

 Test Files  1 failed (1)
      Tests  1 failed | 17 skipped (18)
   Start at  16:19:02
   Duration  1.83s (tests 41%, setup 29%, import 21%, transform 9%, worker 1%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |integration| src/features/classes/admin.integration.test.ts > admin class actions > admin gan de vao lop khong ton tai tra 404
AssertionError: expected [Function] to throw error including 'NEXT_NOT_FOUND' but got 'Cannot read properties of null (readi…'

Expected: "NEXT_NOT_FOUND"
Received: "Cannot read properties of null (reading 'id')"

 ❯ src/features/classes/admin.integration.test.ts:299:6
    297|         form({ classId: 'class_' + ctx.suffix + '_missing', examId }),
    298|       ),
    299|     ).rejects.toThrow('NEXT_NOT_FOUND');
       |      ^
    300|   });
    301|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯

EXIT=1
```
#### Lần xanh (sau khi hoàn nguyên bằng git checkout --)

```text
$ npx vitest run --project integration src/features/classes/admin.integration.test.ts -t "admin gan de vao lop khong ton tai tra 404"

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  1 passed | 17 skipped (18)
   Start at  16:19:05
   Duration  1.46s (tests 40%, setup 30%, import 23%, transform 6%, worker 1%)

EXIT=0
```
---

## Giới hạn

- Mutation được chạy trên database `exam_test` (integration) và `exam_e2e` (E2E) riêng, không chạm dữ liệu production.
- Test đồng thời P2003 (Task 4(d) race) đã chạy 3 lần liên tục đều `EXIT=0` trong PR #89/#94 trước đây; mẫu output đỏ/xanh ở trên là lần chạy đơn lẻ trên branch `main` mới nhất (HEAD `daa8099`).
- Task 7 mutation (a)(b) là E2E trên production build; mỗi lần đỏ/xanh đều kèm `npm run build` `EXIT=0` để xác nhận build không lỗi do đột biến.
- Một vài output build Next.js chứa ký hiệu marker build (ký tự có dấu móc, mã U+0192), đã được thay bằng `&#402;` theo quy ước repo để `check:language` qua.
- Các mutation Task 5(a)(b) (nút Xóa lớp bị disabled, label ô thành viên) đã được ghi trong PR #90; output đầy đủ ở trên được ghi lại trên branch `main` mới nhất để bằng chứng ở trong repo.
