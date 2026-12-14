# Gán lớp (FR-27) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giáo viên tạo lớp, thêm học viên, gán đề của mình cho lớp; đề có lớp chỉ hiện và chỉ bắt đầu được với thành viên, đề không gán lớp giữ nguyên công khai.

**Architecture:** Ba bảng mới `Class`, `ClassMember`, `ExamClass` (đề có 0 dòng `ExamClass` = công khai). Ghi qua Server Action có kiểm tra `ownerId`; đọc qua query `server-only`; danh sách học viên lọc bằng predicate thuần `isExamVisibleToStudent`; `startAttempt` kiểm tra thành viên trong cùng transaction Serializable. Không đổi snapshot/attempt DTO nên K1-K7 giữ nguyên.

**Tech Stack:** Next.js 16 (Server Actions, App Router), Prisma 7 + PostgreSQL, Zod, Vitest (unit + integration trên DB thật), Playwright (production build).

**Spec:** `docs/superpowers/specs/2026-12-13-class-assignment-design.md`

## Global Constraints

- Chỉ TEACHER quản lý lớp của mình; ADMIN và STUDENT không có quyền này trong bản FR-27 này (theo spec mục 3).
- K8: mọi query/action gọi `requireRole('TEACHER')` và luôn có `ownerId = session.id`; lớp/đề của giáo viên khác, id không tồn tại và sai vai trò đều trả cùng một 404 (`notFound()`), không 403.
- K1: không trả Prisma object qua ranh giới server/client, không đổi DTO lượt làm bài, không lộ `isCorrect`/đáp án đúng.
- Đề có 0 dòng `ExamClass` = công khai (tương thích ngược); đề có dòng = chỉ thành viên của ít nhất một lớp được gán.
- Attempt đã bắt đầu không bị ảnh hưởng khi lớp/đề đổi về sau (K3/K5); không chấm lại.
- Migration chỉ thêm bảng/index mới; không sửa cột cũ, không `migrate reset`.
- Chỉ chữ cái Việt/Anh trong code, comment, tài liệu, commit và PR body; chạy `npm run check:language`.
- Test ưu tiên integration/E2E trên PostgreSQL thật; unit chỉ cho predicate/schema thuần.
- Mọi kết luận "pass" phải kèm output `EXIT=` lấy bằng Node `spawnSync` UTF-8 (`NO_COLOR=1`).

## Review Focus

- Học viên bị xóa khỏi lớp giữa lúc đang làm bài: attempt hiện có vẫn lưu/nộp được; chỉ lần bắt đầu mới bị chặn 404.
- Giáo viên gửi `classIds` của giáo viên khác hoặc id không tồn tại: 404 và không có ghi một phần nào (transaction rollback).
- Xóa lớp đang được gán đề: bị chặn bởi kiểm tra server và `onDelete: Restrict`, không âm thầm mở đề thành công khai.
- Một học viên thuộc nhiều lớp và một đề gán nhiều lớp: hiện/bắt đầu khi giao khác rỗng.
- Đổi đề từ giới hạn lớp sang công khai hoặc ngược lại: danh sách học viên đổi ngay, attempt cũ không đổi.

---

## Task 1: Data model và migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_class_assignment/migration.sql` (Prisma sinh)

**Interfaces:**
- Produces: model `Class` (`id`, `ownerId`, `name`, `createdAt`, `updatedAt`), `ClassMember` (`classId`, `studentId`), `ExamClass` (`examId`, `classId`); quan hệ `User.ownedClasses`, `User.classMemberships`, `Exam.classes`; unique `Class(ownerId, name)`; `ClassMember` và `ExamClass` khóa chính tổ hợp.

- [x] **Step 1: Thêm model và quan hệ vào schema**

Thêm đúng như spec mục 6: `Class.owner` `onDelete: Restrict`, `ClassMember.class`/`student` `onDelete: Cascade`, `ExamClass.exam` `onDelete: Cascade`, `ExamClass.class` `onDelete: Restrict`; index `Class(ownerId)`, `ClassMember(studentId)`, `ExamClass(classId)`. Thêm `ownedClasses Class[]`, `classMemberships ClassMember[]` vào `User`; `classes ExamClass[]` vào `Exam`.

- [x] **Step 2: Sinh migration trên database dev**

Run: `npm run db:migrate:dev -- --name class_assignment`
Expected: Prisma tạo migration chỉ gồm `CREATE TABLE "Class"`, `"ClassMember"`, `"ExamClass"` và index/unique/FK; không có `DROP`/`ALTER` trên bảng cũ.

- [x] **Step 3: Áp migration cho database test/E2E và sinh client**

Run: `npm run db:migrate:extra`
Expected: `extra databases are up to date`; sau đó `npm run db:generate` pass.

- [x] **Step 4: Kiểm tra client có model mới**

Run: `node -e "const p=require('fs').readFileSync('src/generated/prisma/internal/class.ts','utf8'); console.log(p.length>0 ? 'OK' : 'FAIL')"`
Expected: `OK` (file generated tồn tại và có nội dung; không commit thư mục generated).

- [x] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat(db): add class and exam assignment models"
```

---

## Task 2: Predicate hiển thị đề theo lớp (TDD, unit)

**Files:**
- Create: `src/features/exams/lib/exam-visibility.ts`
- Test: `src/features/exams/lib/exam-visibility.test.ts`

**Interfaces:**
- Produces: `export function isExamVisibleToStudent(examClassIds: readonly string[], studentClassIds: readonly string[]): boolean` - `true` khi `examClassIds` rỗng hoặc có ít nhất một id chung.

- [x] **Step 1: Viết test đỏ (bảng dữ liệu)**

Các ca bắt buộc, đúng tên test: `de trong thi cong khai`, `de co lop va hoc vien khong co lop thi an`, `giao lop thi hien`, `khong giao lop thi an`, `hoc vien thuoc nhieu lop van hien`, `de gan nhieu lop chi can mot giao`. Assert trực tiếp boolean, không mock.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project unit src/features/exams/lib/exam-visibility.test.ts`
Expected: FAIL vì module chưa tồn tại.

- [x] **Step 3: Viết predicate tối thiểu**

`return examClassIds.length === 0 || examClassIds.some((id) => studentClassIds.includes(id));`

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run --project unit src/features/exams/lib/exam-visibility.test.ts`
Expected: PASS toàn bộ.

- [x] **Step 5: Commit**

```bash
git add src/features/exams/lib/exam-visibility.ts src/features/exams/lib/exam-visibility.test.ts
git commit -m "feat(exams): add class visibility predicate"
```

---

## Task 3: Query và Server Action quản lý lớp (TDD, integration)

**Files:**
- Create: `src/features/classes/queries.ts`
- Create: `src/features/classes/actions.ts`
- Modify: `src/features/shared/validation.ts` (thêm `classNameSchema`, `classMemberSchema`)
- Test: `src/features/classes/queries.integration.test.ts`
- Test: `src/features/classes/actions.integration.test.ts`

**Interfaces:**
- Produces (query, đều `requireRole('TEACHER')`):
  - `listTeacherClasses(): Promise<{ id: string; name: string; memberCount: number; examCount: number; updatedAt: string }[]>`
  - `getTeacherClass(classId: string): Promise<{ id: string; name: string; members: { id: string; name: string; username: string }[]; exams: { id: string; title: string }[] }>` - không sở hữu/không tồn tại thì `notFound()`
  - `listTeacherClassOptions(): Promise<{ id: string; name: string }[]>` - sắp theo `name`
- Produces (action, đều `requireRole('TEACHER')`, trả `ActionState`):
  - `createClassAction(_previousState: ActionState, formData: FormData)` - field `name`
  - `renameClassAction(_previousState: ActionState, formData: FormData)` - field `classId`, `name`
  - `deleteClassAction(_previousState: ActionState, formData: FormData)` - field `classId`
  - `addClassMemberAction(_previousState: ActionState, formData: FormData)` - field `classId`, `username`
  - `removeClassMemberAction(_previousState: ActionState, formData: FormData)` - field `classId`, `studentId`
- Produces (validation):
  - `classNameSchema: z.ZodString` (trim, min 1, max 100)
  - `classMemberSchema: z.ZodObject<{ classId: z.ZodString; username: z.ZodString }>`

- [x] **Step 1: Viết integration test đỏ cho query**

`queries.integration.test.ts` dùng `signSessionFor` + `sessionCookieJar` như `src/features/exams/queries.integration.test.ts` (mock `server-only`, `next/navigation`, `next/headers`). Seed hai giáo viên, một lớp của mỗi người, hai học viên, một đề gán lớp. Test: `chi tra lop cua giao vien dang nhap`, `dem dung so thanh vien va so de`, `giao vien khac nhan 404`, `id khong ton tai nhan 404`, `sai vai tro nhan 404`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/classes/queries.integration.test.ts`
Expected: FAIL vì module chưa tồn tại.

- [x] **Step 3: Viết queries tối thiểu**

`listTeacherClasses` dùng `_count: { select: { members: true, exams: true } }`; `getTeacherClass` dùng `findFirst({ where: { id, ownerId } })`; options chỉ `id`, `name`. Map DTO tường minh.

- [x] **Step 4: Viết integration test đỏ cho action**

`actions.integration.test.ts` mock `@/features/auth/session` với `ctx.current = { role: 'TEACHER', id: teacherId }`; `requireRole` trả session khi role khớp, ném `NEXT_NOT_FOUND` khi khác. Mock `next/navigation` (`notFound` ném `Error('NEXT_NOT_FOUND')`) và `next/cache`. Test bắt buộc: `tao lop luu ownerId`, `ten trung trong cung giao vien tra loi`, `giao vien khac khong sua duoc`, `giao vien khac khong xoa duoc`, `them hoc vien role STUDENT`, `them lai cung hoc vien khong loi`, `khong them duoc tai khoan khong phai STUDENT`, `xoa hoc vien khoi lop`, `xoa lop dang gan de bi chan va giu nguyen lop`, `goi action bang vai tro STUDENT bi tu choi`. Kiểm tra DB sau mỗi hành động, không chỉ `ActionState`.

- [x] **Step 5: Chạy test action để thấy đỏ**

Run: `npx vitest run --project integration src/features/classes/actions.integration.test.ts`
Expected: FAIL vì `actions.ts` chưa tồn tại.

- [x] **Step 6: Viết validation + action tối thiểu**

`createClassAction`: validate `name`, tạo `{ ownerId: session.id, name }`; lỗi unique P2002 trả `fieldErrors.name = ['Tên lớp đã tồn tại.']`. `renameClassAction`: `updateMany({ where: { id: classId, ownerId }, data: { name } })`; count 0 thì `notFound()`. `deleteClassAction`: đếm `examClass` của lớp; nếu > 0 trả `{ ok: false, message: 'Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.', fieldErrors: {} }`; ngược lại `deleteMany({ where: { id, ownerId } })`, count 0 thì `notFound()`. `addClassMemberAction`: kiểm tra lớp thuộc giáo viên (`findFirst`), tìm `user` theo `username` (trim, lowercase), yêu cầu `role === 'STUDENT'`, thiếu thì `fieldErrors.username = ['Không tìm thấy học viên.']`; ghi `createMany({ data: [{ classId, studentId }], skipDuplicates: true })`. `removeClassMemberAction`: kiểm tra sở hữu lớp rồi `deleteMany({ where: { classId, studentId } })`. Mỗi action gọi `revalidatePath('/teacher/classes')` và `revalidatePath('/teacher/classes/' + classId)` khi có `classId`.

- [x] **Step 7: Chạy cả hai file test để thấy xanh**

Run: `npx vitest run --project integration src/features/classes`
Expected: PASS toàn bộ.

- [x] **Step 8: Commit**

```bash
git add src/features/classes src/features/shared/validation.ts
git commit -m "feat(classes): add teacher class queries and actions"
```

---

## Task 4: Trang quản lý lớp và nav giáo viên

**Files:**
- Create: `src/features/classes/components/ClassList.tsx`
- Create: `src/features/classes/components/ClassDetail.tsx`
- Create: `src/app/(teacher)/teacher/classes/page.tsx`
- Create: `src/app/(teacher)/teacher/classes/[classId]/page.tsx`
- Modify: `src/features/teacher/components/TeacherShell.tsx`

**Interfaces:**
- Consumes: Task 3 query/action.
- Produces: route `/teacher/classes`, `/teacher/classes/[classId]`; nav item `{ href: '/teacher/classes', label: 'Lớp học' }` đặt sau "Danh sách đề thi".
- `ClassList({ classes }: { classes: Awaited<ReturnType<typeof listTeacherClasses>> })` và `ClassDetail({ detail }: { detail: Awaited<ReturnType<typeof getTeacherClass>> })` là client component.

- [x] **Step 1: Viết trang danh sách**

Server page gọi `listTeacherClasses()`, render `PageHeader title="Lớp học"`, form tạo lớp dùng `useActionState(createClassAction, initialActionState)` với `<label>Tên lớp</label>`, nút "Tạo lớp", thông báo lỗi `role="alert"`, danh sách dùng `DataTable` (cột: tên liên kết `/teacher/classes/[id]`, số thành viên, số đề). Trạng thái rỗng: "Chưa có lớp".

- [x] **Step 2: Viết trang chi tiết**

Server page gọi `getTeacherClass(classId)`. `ClassDetail` gồm: đổi tên (`renameClassAction`), danh sách đề đã gán (liên kết `/teacher/exams/[id]`), nếu có đề hiển thị "Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa." và nút xóa `disabled`; nếu không có đề, nút xóa dùng `window.confirm('Xóa lớp này?')` trong `onSubmit` của form (`deleteClassAction`). Form thêm thành viên: `<label>Tên đăng nhập học viên</label>`, nút "Thêm"; mỗi thành viên có nút "Bớt" gửi `studentId`. Mọi input có label thật, nút cao tối thiểu 44px theo token hiện có.

- [x] **Step 3: Thêm nav**

Thêm mục "Lớp học" vào `navItems` của `TeacherShell`; chạy test nav hiện có.

Run: `npx vitest run --project unit src/features/shared/lib/nav.test.ts`
Expected: PASS (nếu test khẳng định danh sách nav cụ thể, cập nhật kỳ vọng theo mục mới).

- [x] **Step 4: Kiểm tra typecheck**

Run: `npm run typecheck`
Expected: PASS; route `/teacher/classes/[classId]` có `params: Promise<{ classId: string }>`.

- [x] **Step 5: Commit**

```bash
git add src/features/classes src/app/"(teacher)"/teacher/classes src/features/teacher/components/TeacherShell.tsx
git commit -m "feat(classes): add class management pages"
```

---

## Task 5: Gán lớp khi tạo/sửa đề (TDD, integration)

**Files:**
- Modify: `src/features/shared/validation.ts` (`examSchema`)
- Modify: `src/features/exams/actions.ts`
- Modify: `src/features/exams/queries.ts`
- Modify: `src/features/shared/domain/types.ts` (`ExamDetail.classIds?: string[]`)
- Test: `src/features/exams/class-assignment.integration.test.ts`

**Interfaces:**
- Consumes: Task 1 models, Task 3 actions for class setup.
- Produces: `examSchema` nhận `classIds: string[]` (mặc định `[]`, tối đa 50, không trùng); `saveExamAction` đồng bộ `ExamClass` trong cùng transaction; `listTeacherExams` trả thêm `classIds: string[]`; `getTeacherExam` trả thêm `classIds: string[]` và `classes: { id: string; name: string }[]`.

- [x] **Step 1: Viết integration test đỏ**

`class-assignment.integration.test.ts` mock session/`notFound`/cache như `src/features/exams/actions.integration.test.ts`, seed hai giáo viên và hai lớp (mỗi giáo viên một lớp). Test bắt buộc: `tao de voi lop cua minh ghi ExamClass`, `de khong chon lop thi khong co ExamClass`, `lop cua giao vien khac tra 404 va khong tao de`, `lop khong ton tai tra 404`, `sua de thay danh sach lop dung`, `listTeacherExams tra classIds`, `getTeacherExam tra ten lop`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts`
Expected: FAIL vì `classIds` chưa được lưu.

- [x] **Step 3: Viết implementation tối thiểu**

`examInput` thêm `classIds: formData.getAll('classIds').map(String)`. Trong transaction, trước khi ghi đề: nếu `classIds.length > 0`, `transaction.class.findMany({ where: { id: { in: classIds }, ownerId: session.id }, select: { id: true } })`; số lượng khác `classIds.length` thì `notFound()`. Sau khi update/create đề: `transaction.examClass.deleteMany({ where: { examId } })` rồi `createMany` các cặp mới. Query thêm `classes: { select: { classId: true, class: { select: { name: true } } } }`.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/features/exams/actions.ts src/features/exams/queries.ts src/features/shared/validation.ts src/features/shared/domain/types.ts src/features/exams/class-assignment.integration.test.ts
git commit -m "feat(exams): assign exams to owned classes"
```

---

## Task 6: Cưỡng chế phía học viên (TDD, integration)

**Files:**
- Modify: `src/features/attempts/queries.ts` (`listStudentExams`)
- Modify: `src/features/attempts/lib/attempt-service.ts` (`startAttempt`)
- Test: `src/features/attempts/class-access.integration.test.ts`

**Interfaces:**
- Consumes: Task 2 predicate, Task 1 models.
- Produces: `listStudentExams` chỉ trả đề `hiddenFromStudents = false` và `isExamVisibleToStudent(examClassIds, studentClassIds)`; `startAttempt` ném `AttemptStartError('NOT_FOUND')` khi đề có lớp và học viên không thuộc lớp nào.

- [x] **Step 1: Viết integration test đỏ**

Seed bằng Prisma thật. Test bắt buộc: `de co lop an voi hoc vien ngoai lop`, `de co lop hien voi thanh vien`, `de khong gan lop van hien cho hoc vien khong thuoc lop nao`, `hoc vien thuoc nhieu lop van thay de`, `startAttempt ngoai lop nem NOT_FOUND`, `startAttempt thanh vien bat dau duoc`, `de khong gan lop startAttempt van chay`, `da bat dau truoc khi bi xoa khoi lop van luu duoc dap an`. Ca cuối gọi `saveAnswer` sau khi xóa `ClassMember` và kỳ vọng `{ status: 'saved' }`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts`
Expected: FAIL ở các ca lớp.

- [x] **Step 3: Viết implementation tối thiểu**

`listStudentExams`: query thêm `classes: { select: { classId: true } }`; query `classMember.findMany({ where: { studentId: session.id }, select: { classId: true } })`; lọc bằng `isExamVisibleToStudent(exam.classes.map((item) => item.classId), studentClassIds)` trước khi map. `startAttempt`: `exam.findUnique` include `classes: { select: { class: { select: { members: { where: { studentId }, select: { studentId: true } } } } } }`; sau `if (!exam)`, thêm `if (exam.classes.length > 0 && !exam.classes.some((item) => item.class.members.length > 0)) throw new AttemptStartError('NOT_FOUND');` trước các kiểm tra thời gian.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts`
Expected: PASS.

- [x] **Step 5: Chạy lại các test attempt hiện có (chống hồi quy K1-K7)**

Run: `npx vitest run --project integration src/features/attempts src/features/exams`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add src/features/attempts/queries.ts src/features/attempts/lib/attempt-service.ts src/features/attempts/class-access.integration.test.ts
git commit -m "feat(attempts): enforce class membership for class exams"
```

---

## Task 7: Chọn lớp trong form đề và hiển thị lớp

**Files:**
- Modify: `src/features/teacher/components/ExamCreateForm.tsx`
- Modify: `src/app/(teacher)/teacher/exams/page.tsx`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/page.tsx`
- Test: `src/features/teacher/components/ExamCreateForm.test.tsx`

**Interfaces:**
- Consumes: `listTeacherClassOptions`, `getTeacherExam.classIds`, `ExamDetail.classIds`.
- Produces: `ExamCreateForm({ questions, classes, exam }: { questions: Question[]; classes: { id: string; name: string }[]; exam?: ExamFormExam & { classIds?: string[] } })`; checkbox `name="classIds"`.

- [x] **Step 1: Viết component test đỏ**

Render với hai lớp, bấm checkbox lớp, submit; kỳ vọng `FormData.getAll('classIds')` có id đã chọn (mock `saveExamAction` hoặc đọc qua `onSubmit`). Thêm ca `de trong = cong khai` kiểm tra không gửi `classIds` khi không chọn. Hiển thị hint "Để trống nếu muốn mọi học viên thấy đề."

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project unit src/features/teacher/components/ExamCreateForm.test.tsx`
Expected: FAIL vì chưa có prop `classes`.

- [x] **Step 3: Thêm UI chọn lớp**

Trong `SectionCard` "Thông tin đề thi" (hoặc section riêng "Lớp được gán") render checkbox mỗi lớp với `defaultChecked={exam?.classIds?.includes(item.id)}`, state `chosenClasses`; submit đọc từ checkbox như `questionIds`. Detail page (non-edit) hiển thị "Lớp: A, B" hoặc "Công khai". Hai page gọi `listTeacherClassOptions()` và truyền xuống; trang sửa truyền `classIds` từ `getTeacherExam`.

- [x] **Step 4: Chạy test + typecheck**

Run: `npx vitest run --project unit src/features/teacher/components/ExamCreateForm.test.tsx` rồi `npm run typecheck`
Expected: PASS cả hai.

- [x] **Step 5: Commit**

```bash
git add src/features/teacher/components/ExamCreateForm.tsx src/app/"(teacher)"/teacher/exams src/features/teacher/components/ExamCreateForm.test.tsx
git commit -m "feat(exams): add class picker to exam form"
```

---

## Task 8: E2E, seed demo, tài liệu và kiểm chứng cuối

**Files:**
- Create: `e2e/helpers/class-fixture.ts`
- Create: `e2e/class-assignment.spec.ts`
- Modify: `e2e/helpers/auth.ts` (thêm `loginAsTeacherUsername`)
- Modify: `prisma/seed.ts` (lớp demo, không gán đề)
- Modify: `docs/SPEC.md` (quyết định D-22)
- Modify: `docs/REQUIREMENTS.md` (FR-27)
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/ERD.md`
- Modify: `docs/HANDOVER.md`
- Modify: `docs/HUONG_DAN_VAN_HANH.md`
- Modify: `docs/superpowers/specs/2026-12-13-class-assignment-design.md` (trạng thái đã duyệt)
- Modify: `AI_LOG.md`

**Interfaces:**
- Produces: `seedClassFixture(): Promise<{ teacherUsername: string; studentInUsername: string; studentOutUsername: string; questionText: string; cleanup: () => Promise<void> }>`; `loginAsTeacherUsername(page: Page, username: string): Promise<void>`.

- [x] **Step 1: Viết fixture E2E**

Dùng `pg` trực tiếp như `e2e/helpers/attempt-fixture.ts`: tạo 1 giáo viên, 2 học viên, 1 câu hỏi 2 đáp án; không tạo đề. Cleanup theo thứ tự FK: `ExamClass`, `ExamQuestion`, `AttemptAnswer`, `AttemptQuestion`, `Attempt`, `Exam`, `QuestionOption`, `Question`, `ClassMember`, `Class`, `User`. Dùng tag ngẫu nhiên để chạy song song an toàn.

- [x] **Step 2: Viết E2E**

`class-assignment.spec.ts` một test: giáo viên đăng nhập, `/teacher/classes`, tạo lớp "Lớp E2E <tag>", mở lớp, thêm `studentInUsername`; vào `/teacher/exams?mode=create`, tạo đề có câu hỏi + chọn lớp, kỳ vọng "Đã lưu đề thi."; đăng xuất; đăng nhập `studentInUsername`, `/exams` thấy tiêu đề và bấm bắt đầu được; đăng xuất; đăng nhập `studentOutUsername`, `/exams` không thấy tiêu đề. Dùng `getByLabel` cho mọi input (a11y), test tự chạy ở cả project chromium và pixel7 nên phủ 360px.

- [x] **Step 3: Chạy E2E**

Run: `$env:DATABASE_URL = (Get-Content .env.e2e -ErrorAction SilentlyContinue); npm run test:e2e -- class-assignment.spec.ts`
Nếu repo chưa có `.env.e2e`, đặt `DATABASE_URL` trỏ `exam_e2e` theo `docs/CONTRIBUTING.md` trước khi chạy; expected: PASS cả hai project.

- [x] **Step 4: Cập nhật seed demo**

Thêm `seed_class_teacher` tên "Lớp mẫu" (`ownerId: 'seed_user_teacher'`) và thành viên `seed_user_student`, `seed_user_student2` bằng `upsert`; không gán đề nào để mọi đề seed vẫn công khai. Run: `npm run db:seed` với database dev; expected pass, chạy lại lần hai vẫn pass (idempotent).

- [x] **Step 5: Cập nhật tài liệu**

- `SPEC.md`: thêm D-22 "Đề gán lớp: 0 lớp = công khai; có lớp = chỉ thành viên thấy/bắt đầu; giáo viên sở hữu đề gán lớp của mình; admin ngoài phạm vi bản này."
- `REQUIREMENTS.md`: FR-27 actor là "Giáo viên đã đăng nhập" (admin ngoài phạm vi), ghi rõ đề 0 lớp công khai.
- `PERMISSIONS.md`: đổi dòng "Quản lý lớp học" thành `Không / Có (của mình) / Không`; thêm quy tắc lớp của mình trả 404 và đề giới hạn lớp chỉ hiện với thành viên; chốt "Điều chưa chốt" thành giáo viên sở hữu đề.
- `ERD.md`: đưa ba model vào sơ đồ chính, ghi unique/FK/index và `Restrict` khi xóa lớp đang gán đề; sửa số model.
- `HANDOVER.md`: đánh dấu FR-27 xong, bỏ câu hỏi "Ai được gán đề cho lớp", ghi rủi ro admin chưa quản lý lớp.
- `HUONG_DAN_VAN_HANH.md`: thêm các bước giáo viên tạo lớp, thêm học viên theo username, gán đề, và lưu ý đề để trống lớp là công khai.
- Spec: đổi `Trạng thái: chờ chủ dự án duyệt` thành `đã duyệt (2026-12-14)`.
- `AI_LOG.md`: prepend entry đúng format, prompt nguyên văn "continue plan of implementing class", phần "AI sai ở đâu" nêu ví dụ cụ thể (nếu có), giới hạn (admin ngoài phạm vi, thêm thành viên bằng username).

- [ ] **Step 6: Chạy kiểm chứng đầy đủ từ trạng thái sạch**

Chạy bằng Node `spawnSync` UTF-8, `NO_COLOR=1`, lưu output đầy đủ:

```text
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
npm run test:e2e
npm run check:language
```

Expected: mọi lệnh `EXIT=0`; nếu lệnh nào khác 0, sửa và chạy lại toàn bộ, không dùng kết quả cũ.

- [x] **Step 7: Commit tài liệu + E2E**

```bash
git add e2e prisma/seed.ts docs AI_LOG.md
git commit -m "test(e2e): cover class assignment flow and update docs"
```

- [ ] **Step 8: Review và PR**

Dùng skill `requesting-code-review`, lưu kết quả vào `docs/reviews/2026-12-14-requesting-code-review.md` theo `docs/reviews/TEMPLATE.md`; xử lý finding (Accepted/Rejected kèm lý do). Sau đó:

```bash
gh pr create --base main --head feat/fr27-class-assignment --title "feat: add class assignment for exams (FR-27)" --body-file <file>
```

PR body phải chứa toàn bộ output kiểm chứng ở Step 6 với `EXIT=` và link tới spec/plan; trả link PR cho người dùng.

---

## Self-Review

- Spec coverage: mục 6 -> Task 1; mục 7 quản lý lớp -> Task 3-4; gán đề -> Task 5, 7; danh sách/bắt đầu -> Task 6; mục 8 tài liệu -> Task 8; mục 9 UI -> Task 4, 7; mục 10 test -> Task 2, 3, 5, 6, 8; mục 11 rủi ro -> Task 8 docs + integration tests.
- Type consistency: `classIds` dùng thống nhất ở `examSchema`, `ExamCreateForm`, `ExamDetail`, `getTeacherExam`; action/form field names khớp (`classId`, `studentId`, `username`, `name`); predicate dùng ở Task 6 đúng chữ ký Task 2.
- Review Focus: mỗi dòng có test ở Task 6 (xóa thành viên giữa lượt), Task 5 (spoof/rollback), Task 3 (xóa lớp bị chặn), Task 6 (nhiều lớp), Task 5+6 (đổi công khai/giới hạn).
- Proportion: plan nêu chữ ký, tên test và quyết định; không chép toàn bộ thân hàm.
