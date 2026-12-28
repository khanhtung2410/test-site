# FR-27: Gán đề cho lớp — Implementation Plan

> **Trạng thái (2026-12-21):** các task triển khai đã được merge vào `main` (PR #74, #88, #89, #90, #91, #92, #94, #98, #99). PR #90/#91 đã merge.

> **Mutation proof (nguồn bằng chứng trong repo):** toàn bộ 24 mutation đỏ/xanh với lệnh, output đầy đủ và `EXIT=` được ghi vào `docs/reviews/2026-12-25-fr27-mutation-proof.md` (nguồn chính, người đọc tự kiểm chứng được). Task 2 (4 case: `de an khong hien du cong khai`, `de trong thi cong khai`, `de co lop va hoc vien khong co lop thi an`, `danh sach giu de da co luot du bi xoa khoi lop` -> EXIT=1, restore EXIT=0). Task 3 (4 case: `bi xoa khoi lop khi dang lam startAttempt tra luot cu`, `ngoai lop nem NOT_FOUND`, `da bat dau truoc khi bi xoa khoi lop van luu duoc dap an va thay de de lam tiep`, `startAttempt de an nem NOT_FOUND` -> EXIT=1, restore EXIT=0). Task 4 (6 case: owner scope rename/delete/them hoc vien, catch P2003, role STUDENT, requireRole TEACHER -> EXIT=1, restore EXIT=0; race xoa-lop-va-gan-de 3 lan -> EXIT=0). Task 5 (2 case E2E: nut Xoa lop bi disabled, label o thanh vien -> EXIT=1, restore EXIT=0). Task 6 (3 case: bo loc ownerId dong bo ExamClass, bo ownerId class.findMany, bo so sanh ownedClasses.length -> EXIT=1, restore EXIT=0). Task 7 (2 case E2E: name="classIdsBroken", bo defaultChecked -> EXIT=1, restore EXIT=0). Task 8 (3 case: requireRole ADMIN, ownerId phai la TEACHER, kiem tra ton tai lop/de -> EXIT=1, restore EXIT=0).

> **Còn mở:** không. Tất cả mutation proof FR-27 đã có output đỏ/xanh đầy đủ trong repo tại `docs/reviews/2026-12-25-fr27-mutation-proof.md`; PR #99 (Task 6(b)(c), Task 7(a)(b)) đã được ghi lại vào file bằng chứng này.

**REQUIRED SUB-SKILL:** Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin hoặc giáo viên tạo lớp, thêm học viên, gán đề cho lớp; đề có lớp chỉ hiện và chỉ bắt đầu lượt mới được với thành viên, đề không gán lớp giữ nguyên công khai. Giáo viên chỉ thao tác trên lớp và đề của mình; Admin thao tác trên mọi lớp.

**Architecture:** Ba bảng mới `Class`, `ClassMember`, `ExamClass` (đề có 0 dòng `ExamClass` = công khai). Ghi qua Server Action; đọc qua query `server-only`. Giáo viên: `requireRole('TEACHER')` + `ownerId`. Admin: `requireRole('ADMIN')`, không lọc `ownerId`, dùng action/query riêng nhưng chung một lớp logic `class-service`. Luật "học viên thấy đề" chỉ có một nguồn: helper Prisma `where` `studentVisibleExamWhere` (đề không ẩn, và không gán lớp hoặc học viên là thành viên của ít nhất một lớp được gán), dùng cho cả `listStudentExams` và việc tạo lượt mới trong `startAttempt` (transaction Serializable). Kiểm tra thành viên chỉ chạy khi tạo lượt mới, sau nhánh làm tiếp; học viên đã có lượt vẫn thấy đề và làm tiếp, nộp được. Không đổi snapshot/attempt DTO nên K1-K7 giữ nguyên.

**Tech Stack:** Next.js 16 (Server Actions, App Router), Prisma 7 + PostgreSQL, Zod, Vitest (integration trên DB thật trước, unit cho hàm thuần), Playwright (production build).

**Spec:** `docs/superpowers/specs/2026-12-13-class-assignment-design.md`

## Quyết định chốt trước khi code

Các quyết định này được ghi vào spec và D-22 ở PR 0 (Task 0). Những dòng ghi "đề xuất" cần chủ dự án xác nhận khi duyệt PR 0; nếu đổi thì sửa plan trước khi bắt đầu Task 1.

1. Phạm vi quyền (theo FR-27, actor "Admin hoặc giáo viên"):
   - Giáo viên: tạo/đổi tên/xóa lớp của mình, thêm/bớt học viên trong lớp của mình, gán đề của mình vào lớp của mình. Lớp hoặc đề của người khác trả 404.
   - Admin: xem và quản lý mọi lớp (tạo, đổi tên, xóa, thêm/bớt học viên), gán bất kỳ đề nào vào bất kỳ lớp nào.
   - Học viên: không quản lý lớp; gọi thẳng action thì nhận 404.
2. Admin tạo lớp: bắt buộc chọn giáo viên phụ trách, `ownerId` là giáo viên đó (đề xuất). Lý do: lớp do Admin sở hữu sẽ không hiện ở trang nào của giáo viên và không giáo viên nào gán đề vào được.
3. Giáo viên không gán đề của mình vào lớp do người khác phụ trách (theo phạm vi ở mục 1). Chỉ Admin gán chéo.
4. Giáo viên sửa đề chỉ đồng bộ liên kết với các lớp của chính mình. Liên kết tới lớp của giáo viên khác (do Admin gán) được giữ nguyên khi giáo viên lưu đề.
5. Học viên đang bị khóa vẫn được thêm vào lớp (đề xuất): thành viên lớp không phụ thuộc trạng thái khóa, khóa chỉ chặn đăng nhập.
6. Học viên đã có lượt làm (đang làm hoặc đã nộp) vẫn thấy đề trong danh sách dù bị xóa khỏi lớp hoặc đề được đổi sang giới hạn lớp; chỉ lần tạo lượt mới bị chặn 404.

## Global Constraints

- K8: mọi query/action của giáo viên gọi `requireRole('TEACHER')` và luôn có `ownerId = session.id`; mọi query/action của Admin gọi `requireRole('ADMIN')` và không lọc `ownerId`. Lớp/đề của giáo viên khác, id không tồn tại và sai vai trò (kể cả học viên gọi thẳng action, giáo viên gọi action Admin, Admin gọi action giáo viên) đều trả cùng một 404 (`notFound()`), không 403.
- K1: không trả Prisma object qua ranh giới server/client, không đổi DTO lượt làm bài, không lộ `isCorrect`/đáp án đúng; DTO danh sách đề của học viên không trả `classIds` hay tên lớp.
- Đề có 0 dòng `ExamClass` = công khai (tương thích ngược); đề có dòng = chỉ thành viên của ít nhất một lớp được gán mới bắt đầu lượt mới.
- Chỉ một nguồn cho luật hiển thị: `studentVisibleExamWhere` (Task 2). Không viết predicate JS lọc sau khi tải, không viết điều kiện `include` riêng trong `startAttempt`.
- Attempt đã bắt đầu không bị ảnh hưởng khi lớp/đề đổi về sau (K3/K5): vẫn hiện trong danh sách, làm tiếp, lưu và nộp được; không chấm lại.
- Migration chỉ thêm bảng/index mới; không sửa cột cũ, không `migrate reset`.
- Chỉ chữ cái Việt/Anh trong code, comment, tài liệu, commit và PR body; chạy `npm run check:language`. Trong tài liệu này dùng dấu ASCII (`-`, `->`, nháy thẳng).
- Thứ tự test: E2E (production build) và integration (PostgreSQL thật `exam_test`/`exam_e2e`) trước, unit sau; unit chỉ cho hàm thuần (schema validation, nav). Không viết component unit test: giao diện được chứng minh bằng E2E. Chi tiết ở mục "Chiến lược test".
- Không chạy `vitest -u` và không cập nhật snapshot hiện có; snapshot đỏ trên một invariant là blocker, không phải việc làm mới thường lệ.
- Không tăng timeout để che race; sửa thứ tự (khóa dòng hoặc barrier) hoặc ghi flake thành finding.
- Mọi kết luận "pass" phải kèm output `EXIT=` lấy bằng Node `spawnSync` UTF-8 với `NO_COLOR=1` (AGENTS.md), không chạy qua PowerShell.
- Không tự đổi trạng thái spec thành "đã duyệt"; chỉ chủ dự án đổi.

## Chiến lược test (theo mục 2A của quy tắc agent)

Thứ tự ưu tiên: E2E và integration trước, unit sau. Hành vi K1-K8 của FR-27 được chứng minh trên stack thật, không bằng mock.

1. **E2E (Playwright, production build `next build && next start`, không dùng dev server)** cho luồng người dùng thấy được: tạo lớp, thêm/bớt học viên bằng bàn phím, xóa lớp bị chặn, chọn lớp trong form đề, Admin tạo lớp và gán đề, học viên trong và ngoài lớp, học viên bị xóa khỏi lớp giữa lượt (tải lại vẫn thấy "Làm tiếp" và nộp được). Mỗi trang mới có: kiểm tra axe, thao tác bằng bàn phím, viewport 360px (project `pixel7`). Mỗi PR có UI mới mang theo E2E của nó.
2. **Integration (Vitest + PostgreSQL thật)** cho invariant: luật hiển thị đề, cưỡng chế trong `startAttempt` (transaction Serializable), phân quyền K8, ghi nguyên tử/rollback, khóa ngoại `Restrict`. Test đồng thời (xóa lớp đúng lúc gán đề) không mock database; điều khiển thứ tự bằng khóa dòng của một phiên `pg` riêng, chờ bằng điều kiện trong `pg_stat_activity` (không `sleep`/`setTimeout`), và chạy lại 3 lần liên tiếp với cả 3 lần `EXIT=0`.
3. **Unit** chỉ cho hàm thuần: `classNameSchema`, `classMemberSchema` (gồm chuẩn hóa username), `adminClassSchema`, `classIds` trong `examSchema`, và nav. Mọi ca biên theo bảng. Unit test không thay thế bằng chứng integration/E2E cho cùng invariant.
4. **Snapshot** (inline, chuẩn hóa id và thời gian trước khi so) cho hình dạng không được lệch: DTO danh sách đề của học viên (K1: không `classIds`, không tên lớp), DTO truy vấn lớp của giáo viên và Admin, `listTeacherExams`/`getTeacherExam`, và `ActionState` của các action lớp (trùng tên, xóa bị chặn, không tìm thấy học viên). Snapshot attempt/result DTO hiện có phải giữ nguyên; snapshot mới chỉ cập nhật bằng diff đã review.
5. **Property-based/fuzz**: chưa thêm `fast-check` trong FR-27 vì chưa có property test thực sự đầu tiên. Ca biên của schema là bảng ca (rỗng, đúng giới hạn, vượt giới hạn, trùng, khoảng trắng, hoa/thường) và không gọi là fuzzing.
6. **Mutation proof** cho mỗi guard mới (bước "Mutation proof" cuối mỗi task, chạy sau commit): tạm sửa guard, chạy test phải đỏ với `EXIT=1` và đúng test được nêu, hoàn nguyên bằng `git checkout -- <file>`, chạy lại phải `EXIT=0`; dán cả hai output vào PR. Chưa dùng Stryker; khi có, mutant sống ở đường chấm điểm, hết hạn, thứ tự khóa hoặc phân quyền là blocker.
7. **Bằng chứng**: mọi PR dán output đầy đủ có `EXIT=`.

## Quy trình chung cho mọi PR

Bản kế hoạch chia thành 7 PR, mỗi PR một nhánh từ `main` mới nhất và chỉ bắt đầu sau khi PR trước đã merge:

- PR 0: Task 0 - spec và plan vào đúng thư mục (không có code).
- PR 1: Task 1, 2, 3 - migration, helper hiển thị đề, cưỡng chế phía học viên (đề chưa gán lớp nên không đổi hành vi).
- PR 2: Task 4 - query/action lớp cho giáo viên.
- PR 3: Task 5 - trang lớp và nav giáo viên (kèm fixture và E2E quản lý lớp).
- PR 4: Task 6, 7 - gán lớp trong form đề (kèm E2E form đề).
- PR 5: Task 8 - quyền Admin: action/query và trang `/admin/classes` (kèm E2E Admin).
- PR 6: Task 9 - E2E luồng học viên, seed, tài liệu.

Mỗi PR có:

- Kích thước mục tiêu dưới 400 dòng diff (không tính migration sinh tự động và file test sinh dữ liệu); nếu vượt, tách tiếp, không gộp.
- Entry `AI_LOG.md` (prepend, đúng format) với prompt nguyên văn của lượt làm việc đó.
- Kiểm chứng bằng runner Node (bên dưới): `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, dán output kèm `EXIT=` vào body PR. PR có UI chạy thêm E2E của nó trên production build; PR 6 chạy `npm run build` và toàn bộ `npm run test:e2e` từ trạng thái sạch.
- Output của bước "Mutation proof" (cả lần đỏ `EXIT=1` và lần xanh `EXIT=0` sau khi hoàn nguyên) và, với test đồng thời, 3 lần chạy liên tiếp đều `EXIT=0`.
- Review bằng skill `requesting-code-review`, lưu kết quả vào `docs/reviews/<ngày>-requesting-code-review-fr27-pr<N>.md` theo `docs/reviews/TEMPLATE.md`, xử lý finding (Accepted/Rejected kèm lý do).

### Runner Node

Dùng runner Node sẵn có của repo nếu đã có. Nếu chưa, lưu đoạn sau thành `run-checks.cjs` **ngoài repo** (ví dụ thư mục tạm), không commit:

```js
const { spawnSync } = require('node:child_process');

const env = { ...process.env, NO_COLOR: '1' };
const args = process.argv.slice(2);
while (args[0] && /^[A-Z][A-Z0-9_]*=/.test(args[0])) {
  const [key, ...rest] = args.shift().split('=');
  env[key] = rest.join('=');
}

let failed = false;
for (const command of args) {
  const result = spawnSync(command, {
    shell: true,
    encoding: 'utf8',
    env,
    maxBuffer: 1 << 28,
  });
  console.log('$ ' + command);
  console.log((result.stdout ?? '') + (result.stderr ?? ''));
  console.log('EXIT=' + result.status);
  if (result.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
```

Cách dùng: `node run-checks.cjs "npm run lint" "npm run typecheck"`. Biến môi trường đặt ở đầu danh sách, dạng `KEY=value`, ví dụ `node run-checks.cjs "DATABASE_URL=<URL>" "npm run test:e2e -- class-assignment.spec.ts"`.

## Review Focus

- Học viên bị xóa khỏi lớp giữa lúc đang làm bài: danh sách vẫn có thẻ "Làm tiếp"; `startAttempt` trả lượt cũ; lưu đáp án và nộp được; sau khi lượt cũ kết thúc thì không bắt đầu lượt mới (404).
- Đổi đề từ công khai sang giới hạn lớp khi có học viên ngoài lớp đang làm: lượt đó vẫn làm tiếp và nộp được; học viên khác ngoài lớp không thấy và không bắt đầu được.
- Giáo viên gửi `classIds` của giáo viên khác hoặc id không tồn tại: 404 và không có ghi một phần nào (transaction rollback).
- Giáo viên lưu đề không xóa liên kết lớp của người khác do Admin gán.
- Xóa lớp đang được gán đề (kể cả gán xảy ra đúng lúc xóa): bị chặn bởi `onDelete: Restrict`, người dùng thấy cùng thông báo "Lớp đang được gán đề...", không trang lỗi 500, không âm thầm mở đề thành công khai.
- Một học viên thuộc nhiều lớp và một đề gán nhiều lớp: hiện/bắt đầu khi giao khác rỗng.
- Phân quyền: giáo viên sửa lớp của giáo viên khác -> 404; Admin sửa được mọi lớp; học viên gọi thẳng action -> 404.
- K1: DTO danh sách đề cho học viên không trả `classIds` hay tên lớp.

---

## Task 0 (PR 0): Đưa spec và plan vào repo

**Files:**

- Create: `docs/superpowers/specs/2026-12-13-class-assignment-design.md`
- Create: `docs/superpowers/plans/2026-12-14-class-assignment.md`
- Modify: `AI_LOG.md`

Không để file kế hoạch ở `docs/` gốc. PR này không chứa code; Task 1 chỉ bắt đầu sau khi PR này đã merge.

- [x] **Step 1: Tạo nhánh từ `main` mới nhất**

```bash
git switch main && git pull && git switch -c docs/fr27-class-assignment-plan
```

- [x] **Step 2: Đặt spec đúng thư mục và sửa nội dung**

Chép spec thiết kế vào `docs/superpowers/specs/2026-12-13-class-assignment-design.md`, giữ trạng thái "bản nháp" (không ghi "đã duyệt"). Sửa theo review trước khi commit:

- Mục 3 (actor/phạm vi): Admin hoặc giáo viên; ba gạch đầu dòng phạm vi quyền ở mục "Quyết định chốt trước khi code" của plan; bỏ câu "admin ngoài phạm vi".
- Mục 7 (quản lý lớp): thêm luồng Admin (tạo lớp chọn giáo viên phụ trách, quản lý mọi lớp, gán bất kỳ đề nào vào bất kỳ lớp nào); giáo viên sửa đề chỉ đồng bộ liên kết với lớp của mình; thêm học viên đang bị khóa vẫn được.
- Mục 7 (hiển thị/bắt đầu): kiểm tra thành viên chỉ khi tạo lượt mới; học viên đã có lượt vẫn thấy đề, làm tiếp và nộp được.
- Mục 9 (UI): thêm `/admin/classes` và mục nav "Lớp học" của AdminShell.
- Mục 10 (test): theo mục "Chiến lược test" của plan; thêm ca F1, K8 cho hai vai trò, xóa lớp đúng lúc gán (test đồng thời), đổi đề công khai sang có lớp khi có lượt đang làm, snapshot DTO không lộ lớp, mutation proof cho các guard mới.
- Mục 11 (rủi ro): bỏ rủi ro "admin chưa quản lý lớp"; thêm rủi ro liên kết chéo Admin gán và học viên bị xóa khỏi lớp giữa lượt.
- Soạn D-22 trong spec (văn bản sẽ chép sang `docs/SPEC.md` ở Task 9): "Đề gán lớp: 0 lớp = công khai; có lớp = chỉ thành viên thấy và bắt đầu lượt mới, học viên đã có lượt vẫn làm tiếp được. Giáo viên quản lý lớp và gán đề của mình vào lớp của mình; Admin quản lý mọi lớp và gán bất kỳ đề nào vào bất kỳ lớp nào. Admin tạo lớp chọn giáo viên phụ trách làm chủ lớp."

- [x] **Step 3: Đặt plan đúng thư mục**

Chép file này vào `docs/superpowers/plans/2026-12-14-class-assignment.md` (cùng quy ước tên với `2026-12-05-attempt-edge-cases.md`). Dòng `**Spec:**` phải trỏ đúng đường dẫn ở Step 2.

- [x] **Step 4: Kiểm chứng tài liệu**

Run (qua runner Node): `node run-checks.cjs "npm run format:check" "npm run check:language"`
Expected: cả hai `EXIT=0`. Dán nguyên output vào body PR.

- [x] **Step 5: Thêm entry `AI_LOG.md`**

Prepend entry đúng format, prompt nguyên văn, giới hạn: spec còn là bản nháp.

- [x] **Step 6: Commit và PR**

```bash
git add docs/superpowers/specs/2026-12-13-class-assignment-design.md docs/superpowers/plans/2026-12-14-class-assignment.md AI_LOG.md
git commit -m "docs(plan): add FR-27 class assignment spec and plan"
gh pr create --base main --head docs/fr27-class-assignment-plan --title "docs(plan): add FR-27 class assignment spec and plan" --body-file <file>
```

PR chỉ chứa đúng hai file tài liệu và entry `AI_LOG.md`. Chờ chủ dự án duyệt và merge, và chỉ bắt đầu Task 1 khi mục D của review (trừ dòng Should) đã đạt.

---

## Task 1 (PR 1): Data model và migration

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

## Task 2 (PR 1): Helper Prisma `where` cho luật "học viên thấy đề" (TDD, integration)

Thay cho predicate JS `isExamVisibleToStudent` của bản plan cũ: một helper duy nhất, dùng ở Task 3 cho cả danh sách và `startAttempt`, gồm cả việc chặn đề `hiddenFromStudents`.

**Files:**

- Create: `src/features/exams/lib/exam-visibility.ts`
- Test: `src/features/exams/lib/exam-visibility.integration.test.ts`

**Interfaces:**

- Produces: `studentVisibleExamWhere(studentId: string): Prisma.ExamWhereInput` - `hiddenFromStudents: false` và (`classes: { none: {} }` hoặc `classes: { some: { class: { members: { some: { studentId } } } } }`). Đây là điều kiện để **bắt đầu lượt mới**.
- Produces: `studentListedExamWhere(studentId: string): Prisma.ExamWhereInput` - `OR` của `studentVisibleExamWhere(studentId)` và `{ hiddenFromStudents: false, attempts: { some: { studentId } } }`. Đây là điều kiện để **hiện trong danh sách**: đề học viên đã có lượt (đang làm hoặc đã nộp) vẫn hiện. Tên quan hệ `attempts` theo `schema.prisma` hiện có.
- Kiểu `Prisma` import từ đúng nơi repo đang import (thư mục `src/generated/prisma`).

- [x] **Step 1: Viết integration test đỏ**

Seed bằng Prisma thật (hai lớp, vài học viên, vài đề), gọi `prisma.exam.findMany({ where: { id: { in: seededIds }, ...helper } })` và so sánh tập id. Test bắt buộc, đúng tên: `de trong thi cong khai`, `de co lop va hoc vien khong co lop thi an`, `giao lop thi hien`, `khong giao lop thi an`, `hoc vien thuoc nhieu lop van hien`, `de gan nhieu lop chi can mot giao`, `de an khong hien du cong khai`, `de an khong hien du hoc vien la thanh vien`, `danh sach giu de da co luot du bi xoa khoi lop`, `danh sach giu de da nop du bi xoa khoi lop`, `danh sach khong giu de chua co luot khi bi xoa khoi lop`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts`
Expected: FAIL vì module chưa tồn tại.

- [x] **Step 3: Viết helper tối thiểu**

Hai hàm thuần trả object `where`; `studentListedExamWhere` tái dùng `studentVisibleExamWhere`, không lặp lại điều kiện lớp.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts`
Expected: PASS toàn bộ.

- [x] **Step 5: Commit**

```bash
git add src/features/exams/lib/exam-visibility.ts src/features/exams/lib/exam-visibility.integration.test.ts
git commit -m "feat(exams): add student exam visibility where helper"
```

- [x] **Step 6: Mutation proof** (PR #88 body: 4 mutation đỏ `EXIT=1`, restore xanh `EXIT=0`).

Chạy sau commit để `git checkout --` hoàn nguyên đúng bản đã commit. Với từng mutation: áp dụng, chạy `npx vitest run --project integration src/features/exams/lib/exam-visibility.integration.test.ts` qua runner Node (kỳ vọng `EXIT=1` và đúng test nêu bên dưới đỏ), hoàn nguyên bằng `git checkout -- src/features/exams/lib/exam-visibility.ts`, chạy lại (kỳ vọng `EXIT=0`). Ghi output đỏ/xanh vào docs/reviews/2026-12-25-fr27-mutation-proof.md (commit chứa thay đổi, lệnh, EXIT đỏ/xanh, đường dẫn test).

- (a) bỏ `hiddenFromStudents: false` -> `de an khong hien du cong khai` đỏ.
- (b) bỏ nhánh `classes: { none: {} }` -> `de trong thi cong khai` đỏ.
- (c) bỏ điều kiện `studentId` trong `members: { some: ... }` -> `de co lop va hoc vien khong co lop thi an` đỏ.
- (d) bỏ nhánh `attempts: { some: { studentId } }` của `studentListedExamWhere` -> `danh sach giu de da co luot du bi xoa khoi lop` đỏ.

---

## Task 3 (PR 1): Cưỡng chế phía học viên (TDD, integration)

**Files:**

- Modify: `src/features/attempts/queries.ts` (`listStudentExams`)
- Modify: `src/features/attempts/lib/attempt-service.ts` (`startAttempt`)
- Test: `src/features/attempts/class-access.integration.test.ts`

**Interfaces:**

- Consumes: Task 2 helper, Task 1 models.
- Produces: `listStudentExams` lọc bằng `studentListedExamWhere(session.id)`; DTO giữ nguyên, không thêm `classIds` hay tên lớp. `startAttempt` chỉ kiểm tra thành viên khi **tạo lượt mới**: sau nhánh `current` (làm tiếp lượt đang làm, `attempt-service.ts` khoảng dòng 127-130) và trước mọi kiểm tra tạo lượt mới (thời gian, số lượt), chạy `tx.exam.findFirst({ where: { id: examId, ...studentVisibleExamWhere(studentId) }, select: { id: true } })` trong cùng transaction Serializable; không có kết quả thì `throw new AttemptStartError('NOT_FOUND')`.

- [x] **Step 1: Viết integration test đỏ**

Seed bằng Prisma thật. Test bắt buộc, đúng tên:

- Danh sách: `de co lop an voi hoc vien ngoai lop`, `de co lop hien voi thanh vien`, `de khong gan lop van hien cho hoc vien khong thuoc lop nao`, `hoc vien thuoc nhieu lop van thay de`, `de an khong hien trong danh sach`.
- Bắt đầu: `startAttempt ngoai lop nem NOT_FOUND`, `startAttempt thanh vien bat dau duoc`, `de khong gan lop startAttempt van chay`, `startAttempt de an nem NOT_FOUND`.
- F1 (xóa khỏi lớp giữa lượt): `bi xoa khoi lop khi dang lam danh sach van co the lam tiep` (thẻ vẫn có `activeAttemptId`), `bi xoa khoi lop khi dang lam startAttempt tra luot cu`, `bi xoa khoi lop khi dang lam van luu duoc dap an` (gọi `saveAnswer`, kỳ vọng `{ status: 'saved' }`), `bi xoa khoi lop khi dang lam van nop duoc` (gọi hàm nộp bài trong `attempt-service`), `bi xoa khoi lop sau khi nop khong bat dau luot moi` (`startAttempt` ném `NOT_FOUND`).
- K1 (snapshot): `DTO danh sach de khong tra classIds hay ten lop` - inline snapshot của DTO danh sách (id và thời gian đã chuẩn hóa), không có `classIds`, `classes` hay tên lớp đã seed; `DTO luot lam bai khong doi` - snapshot DTO của `startAttempt` hiện có giữ nguyên, không `-u`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts`
Expected: FAIL ở các ca lớp.

- [x] **Step 3: Viết implementation tối thiểu**

`listStudentExams`: thay điều kiện lọc hiện có bằng `where: studentListedExamWhere(session.id)`; không `include` lớp, không query `classMember`, không lọc JS. `startAttempt`: **không** thêm `classes` vào `include`/`select` của `exam.findUnique`; giữ `if (!exam)` như cũ, giữ nhánh `current`, rồi thêm kiểm tra `findFirst` với helper ngay sau nhánh `current`. Mở `attempt-service.ts` để xác nhận vị trí chính xác của nhánh `current` trước khi thêm.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts`
Expected: PASS.

- [x] **Step 5: Chạy lại các test attempt hiện có (chống hồi quy K1-K7)**

Run: `npx vitest run --project integration src/features/attempts src/features/exams`
Expected: PASS, không có snapshot nào bị cập nhật hay ghi mới ngoài snapshot K1 ở Step 1.

- [x] **Step 6: Kiểm tra thẻ đề**

Mở `exam-card.ts` và xác nhận thẻ không dẫn học viên bị xóa khỏi lớp (đã nộp hết lượt) tới nút "Bắt đầu" cho lượt mới sẽ nhận 404. Nếu thẻ có thể dẫn tới đó, ẩn nút bắt đầu lượt mới trong trường hợp này bằng cùng helper (không viết luật thứ hai), kèm một test.

- [x] **Step 7: Commit**

```bash
git add src/features/attempts/queries.ts src/features/attempts/lib/attempt-service.ts src/features/attempts/class-access.integration.test.ts
git commit -m "feat(attempts): enforce class membership for new attempts"
```

- [x] **Step 8: Mutation proof** (PR #88 body: 4 mutation đỏ/xanh resume/visibility/list/hidden).

Chạy sau commit để `git checkout --` hoàn nguyên đúng bản đã commit. Với từng mutation: áp dụng, chạy `npx vitest run --project integration src/features/attempts/class-access.integration.test.ts` qua runner Node (kỳ vọng `EXIT=1` và đúng test nêu bên dưới đỏ), hoàn nguyên bằng `git checkout -- src/features/attempts/queries.ts src/features/attempts/lib/attempt-service.ts src/features/exams/lib/exam-visibility.ts`, chạy lại (kỳ vọng `EXIT=0`). Ghi output đỏ/xanh vào docs/reviews/2026-12-25-fr27-mutation-proof.md (commit chứa thay đổi, lệnh, EXIT đỏ/xanh, đường dẫn test).

- (a) chuyển kiểm tra helper lên trước nhánh `current` trong `startAttempt` -> `bi xoa khoi lop khi dang lam startAttempt tra luot cu` đỏ.
- (b) bỏ kiểm tra helper trong `startAttempt` -> `startAttempt ngoai lop nem NOT_FOUND` đỏ.
- (c) đổi `listStudentExams` từ `studentListedExamWhere` sang `studentVisibleExamWhere` -> `bi xoa khoi lop khi dang lam danh sach van co the lam tiep` đỏ.
- (d) bỏ `hiddenFromStudents: false` khỏi `studentVisibleExamWhere` -> `startAttempt de an nem NOT_FOUND` và `de an khong hien trong danh sach` đỏ.

---

## Task 4 (PR 2): Query và Server Action quản lý lớp của giáo viên (TDD, integration)

**Files:**

- Create: `src/features/classes/lib/class-service.ts`
- Create: `src/features/classes/queries.ts`
- Create: `src/features/classes/actions.ts`
- Modify: `src/features/shared/validation.ts` (thêm `classNameSchema`, `classMemberSchema`)
- Test: `src/features/classes/queries.integration.test.ts`
- Test: `src/features/classes/actions.integration.test.ts`
- Test (unit, hàm thuần): `src/features/shared/class-validation.test.ts`

**Interfaces:**

- Produces (`class-service.ts`, không gọi `requireRole`; Task 8 tái dùng cho Admin). Tham số `scope: { ownerId?: string }` - giáo viên truyền `{ ownerId: session.id }`, Admin truyền `{}`; mọi `where` theo lớp đều trải `...scope`, lớp ngoài phạm vi thì `notFound()`:
  - `renameClass(scope, classId, name): Promise<ActionState>`
  - `deleteClass(scope, classId): Promise<ActionState>`
  - `addClassMember(scope, classId, username): Promise<ActionState>`
  - `removeClassMember(scope, classId, studentId): Promise<ActionState>`
- Produces (query, đều `requireRole('TEACHER')`):
  - `listTeacherClasses(): Promise<{ id: string; name: string; memberCount: number; examCount: number; updatedAt: string }[]>`
  - `getTeacherClass(classId: string): Promise<{ id: string; name: string; members: { id: string; name: string; username: string }[]; exams: { id: string; title: string }[] }>` - không sở hữu/không tồn tại thì `notFound()`; `exams` gồm mọi đề đang gán cho lớp (kể cả do Admin gán), vì chúng chặn việc xóa lớp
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

- [x] **Step 1: Viết unit test đỏ cho schema (bảng ca biên)**

`class-validation.test.ts` (project `unit`), mỗi ca là một dòng bảng, assert trực tiếp kết quả `safeParse`. `classNameSchema`: rỗng lỗi, chỉ khoảng trắng lỗi, 1 ký tự đạt, đúng 100 ký tự đạt, 101 ký tự lỗi, `Lớp 10A` có khoảng trắng hai đầu ra `Lớp 10A`. `classMemberSchema`: `HS01` có khoảng trắng hai đầu ra username `hs01`, username rỗng hoặc chỉ khoảng trắng lỗi, `classId` rỗng lỗi. Đây là ca biên theo bảng, không gọi là fuzzing.

Run: `npx vitest run --project unit src/features/shared/class-validation.test.ts`
Expected: FAIL vì schema chưa tồn tại.

- [x] **Step 2: Viết integration test đỏ cho query**

`queries.integration.test.ts` dùng `signSessionFor` + `sessionCookieJar` như `src/features/exams/queries.integration.test.ts` (mock `server-only`, `next/navigation`, `next/headers`). Seed hai giáo viên, một lớp của mỗi người, hai học viên, một đề gán lớp. Test: `chi tra lop cua giao vien dang nhap`, `dem dung so thanh vien va so de`, `giao vien khac nhan 404`, `id khong ton tai nhan 404`, `sai vai tro nhan 404`, `snapshot DTO listTeacherClasses va getTeacherClass` (inline snapshot, id và thời gian đã chuẩn hóa).

- [x] **Step 3: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/classes/queries.integration.test.ts`
Expected: FAIL vì module chưa tồn tại.

- [x] **Step 4: Viết queries tối thiểu**

`listTeacherClasses` dùng `_count: { select: { members: true, exams: true } }`; `getTeacherClass` dùng `findFirst({ where: { id, ownerId } })`; options chỉ `id`, `name`. Map DTO tường minh.

- [x] **Step 5: Viết integration test đỏ cho action**

`actions.integration.test.ts` mock `@/features/auth/session` với `ctx.current = { role: 'TEACHER', id: teacherId }`; `requireRole` trả session khi role khớp, ném `NEXT_NOT_FOUND` khi khác. Mock `next/navigation` (`notFound` ném `Error('NEXT_NOT_FOUND')`) và `next/cache`. Test bắt buộc:

- `tao lop luu ownerId`
- `ten trung trong cung giao vien tra loi`
- `giao vien khac khong sua duoc lop (404)`
- `giao vien khac khong xoa duoc lop (404)`
- `giao vien khac khong them hoc vien vao lop (404)`
- `them hoc vien role STUDENT`
- `them lai cung hoc vien khong loi`
- `khong them duoc tai khoan khong phai STUDENT`
- `them hoc vien dang bi khoa van them duoc` (theo quyết định 5; field khóa theo `schema.prisma` hiện có)
- `xoa hoc vien khoi lop`
- `xoa lop dang gan de bi chan va giu nguyen lop` (kiểm tra `ActionState` có đúng thông báo "Lớp đang được gán đề..." và lớp còn trong DB)
- `goi action bang vai tro STUDENT tra 404`
- `goi action bang vai tro ADMIN tra 404` (Admin dùng action riêng ở Task 8)
- `snapshot ActionState cac loi cua action lop` (inline snapshot: tên trùng, xóa bị chặn, không tìm thấy học viên)
- `xoa lop dung luc de duoc gan tra thong bao chan khong loi 500` (test đồng thời, không mock database): một phiên `pg` riêng `BEGIN` rồi `INSERT` một dòng `ExamClass` cho lớp đó và chưa commit (khóa dòng lớp); gọi `deleteClass` (sẽ chờ khóa); chờ đến khi `pg_stat_activity` cho thấy phiên xóa có `wait_event_type = 'Lock'` bằng vòng lặp thăm dò điều kiện có giới hạn số lần, không `sleep`/`setTimeout`; `COMMIT`; kỳ vọng kết quả là thông báo "Lớp đang được gán đề..." và lớp cùng dòng `ExamClass` còn nguyên trong DB. Chạy 3 lần liên tiếp.

Kiểm tra DB sau mỗi hành động, không chỉ `ActionState`.

- [x] **Step 6: Chạy test action để thấy đỏ**

Run: `npx vitest run --project integration src/features/classes/actions.integration.test.ts`
Expected: FAIL vì `actions.ts` chưa tồn tại.

- [x] **Step 7: Viết validation + service + action tối thiểu**

`createClassAction`: validate `name`, tạo `{ ownerId: session.id, name }`; lỗi unique P2002 trả `fieldErrors.name = ['Tên lớp đã tồn tại.']`. `renameClass`: `updateMany({ where: { id: classId, ...scope }, data: { name } })`; count 0 thì `notFound()`. `deleteClass`: **không đếm trước**; gọi `deleteMany({ where: { id: classId, ...scope } })` trong `try`, bắt lỗi Prisma `P2003` (FK `Restrict` từ `ExamClass`) và trả `{ ok: false, message: 'Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.', fieldErrors: {} }`; count 0 thì `notFound()`. Cách này đóng cả trường hợp đề được gán đúng giữa kiểm tra và xóa, vì khóa ngoại là hàng rào duy nhất. `addClassMember`: kiểm tra lớp trong phạm vi (`findFirst({ where: { id: classId, ...scope } })`, không có thì `notFound()`), tìm `user` theo `username` (đã chuẩn hóa bởi `classMemberSchema`: trim, lowercase), yêu cầu `role === 'STUDENT'` (không kiểm tra trạng thái khóa), thiếu thì `fieldErrors.username = ['Không tìm thấy học viên.']`; ghi `createMany({ data: [{ classId, studentId }], skipDuplicates: true })`. `removeClassMember`: kiểm tra lớp trong phạm vi rồi `deleteMany({ where: { classId, studentId } })`. Mỗi action gọi `revalidatePath('/teacher/classes')` và `revalidatePath('/teacher/classes/' + classId)` khi có `classId`.

- [x] **Step 8: Chạy cả hai file test để thấy xanh**

Run: `npx vitest run --project unit src/features/shared/class-validation.test.ts` rồi `npx vitest run --project integration src/features/classes`
Expected: PASS toàn bộ. Sau đó chạy `npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "dung luc"` thêm 3 lần liên tiếp; cả 3 lần `EXIT=0`, không tăng timeout.

- [x] **Step 9: Commit**

```bash
git add src/features/classes src/features/shared/validation.ts src/features/shared/class-validation.test.ts
git commit -m "feat(classes): add teacher class queries and actions"
```

- [x] **Step 10: Mutation proof** (PR #89 body: owner scope/P2003/role/requireRole đỏ rồi xanh; race delete-vs-assign 3 lần `EXIT=0`).

Chạy sau commit để `git checkout --` hoàn nguyên đúng bản đã commit. Với từng mutation: áp dụng, chạy `npx vitest run --project integration src/features/classes` qua runner Node (kỳ vọng `EXIT=1` và đúng test nêu bên dưới đỏ), hoàn nguyên bằng `git checkout -- src/features/classes/lib/class-service.ts src/features/classes/actions.ts`, chạy lại (kỳ vọng `EXIT=0`). Ghi output đỏ/xanh vào docs/reviews/2026-12-25-fr27-mutation-proof.md (commit chứa thay đổi, lệnh, EXIT đỏ/xanh, đường dẫn test).

- (a) bỏ `...scope` ở `renameClass` -> `giao vien khac khong sua duoc lop (404)` đỏ.
- (b) bỏ `...scope` ở `deleteClass` -> `giao vien khac khong xoa duoc lop (404)` đỏ.
- (c) bỏ `...scope` ở bước kiểm tra lớp của `addClassMember` -> `giao vien khac khong them hoc vien vao lop (404)` đỏ.
- (d) bỏ `catch` lỗi `P2003` trong `deleteClass` -> `xoa lop dang gan de bi chan va giu nguyen lop` và `xoa lop dung luc de duoc gan tra thong bao chan khong loi 500` đỏ.
- (e) bỏ điều kiện `role === 'STUDENT'` -> `khong them duoc tai khoan khong phai STUDENT` đỏ.
- (f) bỏ `requireRole('TEACHER')` trong `createClassAction` -> `goi action bang vai tro STUDENT tra 404` đỏ.

---

## Task 5 (PR 3): Trang quản lý lớp và nav giáo viên

**Files:**

- Create: `src/features/classes/components/ClassList.tsx`
- Create: `src/features/classes/components/ClassDetail.tsx`
- Create: `src/app/(teacher)/teacher/classes/page.tsx`
- Create: `src/app/(teacher)/teacher/classes/[classId]/page.tsx`
- Modify: `src/features/teacher/components/TeacherShell.tsx`
- Create: `e2e/helpers/class-fixture.ts`
- Create: `e2e/class-management.spec.ts`
- Modify: `e2e/helpers/auth.ts` (thêm `loginAsTeacherUsername`)

**Interfaces:**

- Consumes: Task 4 query/action.
- Produces: route `/teacher/classes`, `/teacher/classes/[classId]`; nav item `{ href: '/teacher/classes', label: 'Lớp học' }` đặt sau "Danh sách đề thi".
- `ClassList({ classes, basePath, actions }: { classes: Awaited<ReturnType<typeof listTeacherClasses>>; basePath: string; actions: { create: ClassAction } })` và `ClassDetail({ detail, basePath, actions }: { detail: Awaited<ReturnType<typeof getTeacherClass>>; basePath: string; actions: { rename: ClassAction; remove: ClassAction; addMember: ClassAction; removeMember: ClassAction } })` là client component. Truyền `basePath` và `actions` từ page (Server Action truyền xuống client component được) để Task 8 dùng lại cho Admin mà không nhân đôi component. `ClassAction` là kiểu `(previousState: ActionState, formData: FormData) => Promise<ActionState>`.
- Produces (E2E): `seedClassFixture(): Promise<{ teacherUsername: string; studentInUsername: string; studentOutUsername: string; classedExamTitle: string; questionText: string; cleanup: () => Promise<void> }>`; `loginAsTeacherUsername(page: Page, username: string): Promise<void>`.

- [x] **Step 1: Viết trang danh sách**

Server page gọi `listTeacherClasses()`, render `PageHeader title="Lớp học"`, form tạo lớp dùng `useActionState(actions.create, initialActionState)` với `<label>Tên lớp</label>`, nút "Tạo lớp", thông báo lỗi `role="alert"`, danh sách dùng `DataTable` (cột: tên liên kết `${basePath}/[id]`, số thành viên, số đề). Trạng thái rỗng: "Chưa có lớp".

- [x] **Step 2: Viết trang chi tiết**

Server page gọi `getTeacherClass(classId)`. `ClassDetail` gồm: đổi tên (`actions.rename`), danh sách đề đã gán (liên kết `/teacher/exams/[id]`), nếu có đề hiển thị "Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa." và nút xóa `disabled`; nếu không có đề, nút xóa dùng `window.confirm('Xóa lớp này?')` trong `onSubmit` của form (`actions.remove`). Nếu server vẫn trả lỗi "Lớp đang được gán đề..." (đề vừa được gán), hiển thị bằng `role="alert"`, không để lỗi 500. Form thêm thành viên: `<label>Tên đăng nhập học viên</label>`, nút "Thêm"; mỗi thành viên có nút "Bớt" gửi `studentId`. Mọi input có label thật, nút cao tối thiểu 44px theo token hiện có.

- [x] **Step 3: Thêm nav**

Thêm mục "Lớp học" vào `navItems` của `TeacherShell`; chạy test nav hiện có.

Run: `npx vitest run --project unit src/features/shared/lib/nav.test.ts`
Expected: PASS (nếu test khẳng định danh sách nav cụ thể, cập nhật kỳ vọng theo mục mới).

- [x] **Step 4: Viết fixture và E2E quản lý lớp (production build)**

Fixture dùng `pg` trực tiếp như `e2e/helpers/attempt-fixture.ts`: 1 giáo viên, 2 học viên, 1 câu hỏi 2 đáp án, 1 đề đã gán cho một lớp riêng (để thử xóa bị chặn). Cleanup theo thứ tự FK: `ExamClass`, `ExamQuestion`, `AttemptAnswer`, `AttemptQuestion`, `Attempt`, `Exam`, `QuestionOption`, `Question`, `ClassMember`, `Class`, `User`. Dùng tag ngẫu nhiên để chạy song song an toàn.

`class-management.spec.ts`: giáo viên đăng nhập, vào `/teacher/classes`, tạo lớp "Lớp E2E <tag>", mở lớp; thêm `studentInUsername` bằng bàn phím (Tab tới ô "Tên đăng nhập học viên", gõ, Enter) và thấy học viên trong danh sách; bớt học viên; đổi tên lớp; xóa lớp rỗng (chấp nhận hộp thoại xác nhận); mở lớp có đề thì nút xóa `disabled` và thấy thông báo "Lớp đang được gán đề..."; kiểm tra axe không vi phạm ở trang danh sách và trang chi tiết; trang không cuộn ngang ở 360px. Dùng `getByLabel` cho mọi input. Test chạy ở cả project chromium và pixel7.

Run: `node run-checks.cjs "DATABASE_URL=postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public" "npm run test:e2e -- class-management.spec.ts"`
Expected: `EXIT=0`, PASS cả hai project, chạy trên production build (không dev server).

- [x] **Step 5: Kiểm tra typecheck**

Run: `npm run typecheck`
Expected: PASS; route `/teacher/classes/[classId]` có `params: Promise<{ classId: string }>`.

- [x] **Step 6: Commit**

```bash
git add src/features/classes src/app/"(teacher)"/teacher/classes src/features/teacher/components/TeacherShell.tsx e2e
git commit -m "feat(classes): add class management pages"
```

- [x] **Step 7: Mutation proof** (PR #90 body: (a) bỏ `disabled={hasExams || deletePending}` -> 2 failed `EXIT=1`, restore 2 passed `EXIT=0`; (b) đổi label username -> 2 failed `EXIT=1`, restore 2 passed `EXIT=0`).

---

## Task 6 (PR 4): Gán lớp khi tạo/sửa đề (TDD, integration)

**Files:**

- Modify: `src/features/shared/validation.ts` (`examSchema`)
- Modify: `src/features/exams/actions.ts`
- Modify: `src/features/exams/queries.ts`
- Modify: `src/features/shared/domain/types.ts` (`ExamDetail.classIds?: string[]`)
- Test: `src/features/exams/class-assignment.integration.test.ts`
- Test (unit, hàm thuần): `src/features/shared/class-validation.test.ts` (thêm ca cho `classIds`)

**Interfaces:**

- Consumes: Task 1 models, Task 4 actions for class setup, Task 3 cưỡng chế học viên.
- Produces: `examSchema` nhận `classIds: string[]` (mặc định `[]`, tối đa 50, không trùng); `saveExamAction` đồng bộ `ExamClass` trong cùng transaction, **chỉ với các lớp của giáo viên đang lưu**; `listTeacherExams` trả thêm `classIds: string[]`; `getTeacherExam` trả thêm `classIds: string[]` (mọi lớp đang gán, kể cả do Admin gán) và `classes: { id: string; name: string }[]`.

- [x] **Step 1: Viết unit test đỏ cho `classIds` (bảng ca biên)**

Thêm vào `class-validation.test.ts`: `classIds` bỏ trống ra `[]`; 1 id đạt; đúng 50 id đạt; 51 id lỗi; trùng id lỗi; phần tử rỗng lỗi.

Run: `npx vitest run --project unit src/features/shared/class-validation.test.ts`
Expected: FAIL ở các ca `classIds`.

- [x] **Step 2: Viết integration test đỏ**

`class-assignment.integration.test.ts` mock session/`notFound`/cache như `src/features/exams/actions.integration.test.ts`, seed hai giáo viên và hai lớp (mỗi giáo viên một lớp). Test bắt buộc:

- `tao de voi lop cua minh ghi ExamClass`
- `de khong chon lop thi khong co ExamClass`
- `lop cua giao vien khac tra 404 va khong tao de` (kiểm tra không có `Exam` mới và không có `ExamClass` nào)
- `lop khong ton tai tra 404`
- `sua de thay danh sach lop dung`
- `giao vien sua de khong xoa lien ket lop cua nguoi khac` (seed thẳng `ExamClass` của đề này với lớp giáo viên khác, giáo viên lưu đề với `classIds` khác, liên kết kia còn nguyên)
- `listTeacherExams tra classIds`
- `getTeacherExam tra ten lop`
- `snapshot DTO listTeacherExams va getTeacherExam` (inline snapshot, id và thời gian đã chuẩn hóa)
- `doi de tu cong khai sang co lop khi hoc vien ngoai lop dang lam van lam tiep va nop duoc` (F8a: học viên ngoài lớp có lượt đang làm; giáo viên gán lớp cho đề; `startAttempt` trả lượt cũ, `saveAnswer` và nộp bài thành công; một học viên ngoài lớp khác chưa có lượt thì không thấy đề và `startAttempt` ném `NOT_FOUND`)
- `doi de tu co lop sang cong khai thi hoc vien ngoai lop thay ngay va luot cu khong doi`

- [x] **Step 3: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts`
Expected: FAIL vì `classIds` chưa được lưu.

- [x] **Step 4: Viết implementation tối thiểu**

`examInput` thêm `classIds: formData.getAll('classIds').map(String)`. Trong transaction, trước khi ghi đề: nếu `classIds.length > 0`, `transaction.class.findMany({ where: { id: { in: classIds }, ownerId: session.id }, select: { id: true } })`; số lượng khác `classIds.length` thì `notFound()`. Sau khi update/create đề: `transaction.examClass.deleteMany({ where: { examId, class: { ownerId: session.id } } })` rồi `createMany({ data: pairs, skipDuplicates: true })`. Không xóa liên kết tới lớp của người khác. Query thêm `classes: { select: { classId: true, class: { select: { name: true } } } }`.

- [x] **Step 5: Chạy test để thấy xanh**

Run: `npx vitest run --project unit src/features/shared/class-validation.test.ts` rồi `npx vitest run --project integration src/features/exams/class-assignment.integration.test.ts`
Expected: PASS cả hai; snapshot hiện có của DTO đề không đổi.

- [x] **Step 6: Commit**

```bash
git add src/features/exams/actions.ts src/features/exams/queries.ts src/features/shared/validation.ts src/features/shared/domain/types.ts src/features/exams/class-assignment.integration.test.ts src/features/shared/class-validation.test.ts
git commit -m "feat(exams): assign exams to owned classes"
```

- [x] **Step 7: Mutation proof**

Bằng chứng:
- (a) PR #94 M1 (bỏ lọc `ownerId` khi đồng bộ `ExamClass`) đỏ `EXIT=1`, restore xanh `EXIT=0` (`docs/reviews/2026-12-18-requesting-code-review.md`).
- (b) 2026-12-21 (PR #99): bỏ `ownerId: session.id` ở `class.findMany` -> test `lop cua giao vien khac tra 404 va khong tao de` FAIL `EXIT=1` (action trả ok thay vì 404), restore PASS `EXIT=0`.
- (c) 2026-12-21 (PR #99): bỏ so sánh `ownedClasses.length !== input.classIds.length` -> test `lop khong ton tai tra 404` FAIL `EXIT=1` (P2003 FK `ExamClass_classId_fkey`), restore PASS `EXIT=0`.

---

## Task 7 (PR 4): Chọn lớp trong form đề và hiển thị lớp

Theo quy tắc test: không viết component unit test; giao diện form được chứng minh bằng E2E trên production build, còn việc lưu `classIds` đã được chứng minh bằng integration ở Task 6.

**Files:**

- Modify: `src/features/teacher/components/ExamCreateForm.tsx`
- Modify: `src/app/(teacher)/teacher/exams/page.tsx`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/page.tsx`
- Create: `e2e/class-exam-form.spec.ts`
- Modify: `e2e/helpers/class-fixture.ts` (thêm câu hỏi và lớp của giáo viên cho form đề)

**Interfaces:**

- Consumes: `listTeacherClassOptions`, `getTeacherExam.classIds`, `ExamDetail.classIds`.
- Produces: `ExamCreateForm({ questions, classes, exam }: { questions: Question[]; classes: { id: string; name: string }[]; exam?: ExamFormExam & { classIds?: string[] } })`; checkbox `name="classIds"`. Form chỉ render các lớp của giáo viên (`classes`); `classIds` của lớp khác không có checkbox và được server giữ nguyên.

- [x] **Step 1: Viết E2E đỏ**

`class-exam-form.spec.ts`: giáo viên đăng nhập, mở `/teacher/exams?mode=create`, thấy phần "Lớp được gán" với hint "Để trống nếu muốn mọi học viên thấy đề."; điền thông tin đề, chọn câu hỏi, chọn lớp bằng bàn phím (Tab tới checkbox, Space), lưu và thấy "Đã lưu đề thi."; trang chi tiết hiển thị "Lớp: <tên lớp>"; mở lại form sửa thấy checkbox đã chọn; bỏ chọn hết, lưu, trang chi tiết hiển thị "Công khai"; axe không vi phạm ở form; không cuộn ngang ở 360px. Dùng `getByLabel` cho mọi input; chạy ở chromium và pixel7.

- [x] **Step 2: Chạy E2E để thấy đỏ**

Run: `node run-checks.cjs "DATABASE_URL=postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public" "npm run test:e2e -- class-exam-form.spec.ts"`
Expected: `EXIT=1`, FAIL vì form chưa có phần chọn lớp.

- [x] **Step 3: Thêm UI chọn lớp**

Trong `SectionCard` "Thông tin đề thi" (hoặc section riêng "Lớp được gán") render checkbox mỗi lớp với `defaultChecked={exam?.classIds?.includes(item.id)}`, state `chosenClasses`; submit đọc từ checkbox như `questionIds`. Detail page (non-edit) hiển thị "Lớp: A, B" (mọi lớp đang gán) hoặc "Công khai". Hai page gọi `listTeacherClassOptions()` và truyền xuống; trang sửa truyền `classIds` từ `getTeacherExam`.

- [x] **Step 4: Chạy E2E để thấy xanh, typecheck và hồi quy**

Run: `node run-checks.cjs "DATABASE_URL=postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public" "npm run test:e2e -- class-exam-form.spec.ts" "npm run typecheck"` rồi `npx vitest run --project integration src/features/exams`
Expected: `EXIT=0` cả ba; PASS cả hai project của Playwright.

- [x] **Step 5: Commit**

```bash
git add src/features/teacher/components/ExamCreateForm.tsx src/app/"(teacher)"/teacher/exams e2e
git commit -m "feat(exams): add class picker to exam form"
```

- [x] **Step 6: Mutation proof**

- (a) (xem output đầy đủ ở `docs/reviews/2026-12-25-fr27-mutation-proof.md`, mục Task 7(a)): đổi `name="classIds"` thành `name="classIdsBroken"` trong `src/features/teacher/components/ExamCreateForm.tsx`, build production, chạy `e2e/class-exam-form.spec.ts` (chromium, exam_e2e) -> FAIL `EXIT=1` (không thấy `Lớp: <tên lớp>` sau lưu vì classIds không được submit). Hoàn nguyên + build + chạy lại -> PASS `EXIT=0` (`1 passed`).

- (b) (xem output đầy đủ ở `docs/reviews/2026-12-25-fr27-mutation-proof.md`, mục Task 7(b)): bỏ `defaultChecked={exam?.classIds?.includes(item.id)}` tại `src/features/teacher/components/ExamCreateForm.tsx` (dòng chọn lớp), build production, chạy `npx playwright test e2e/class-exam-form.spec.ts --project=chromium` trên `exam_e2e` -> FAIL `EXIT=1` (`expect(locator).toBeChecked() failed`, dòng `await expect(checked).toBeChecked()` trong `e2e/class-exam-form.spec.ts`). Hoàn nguyên + build + chạy lại -> PASS `EXIT=0` (`1 passed (10.0s)`). Output đầy đủ đã ghi vào trong repo, không cần log local riêng.

---

## Task 8 (PR 5): Quyền Admin - action/query và trang `/admin/classes`

Chốt theo quyết định 1-3. Admin không lọc `ownerId`; dùng lại `class-service` (Task 4) với `scope = {}`.

**Files:**

- Create: `src/features/classes/admin-queries.ts`
- Create: `src/features/classes/admin-actions.ts`
- Create: `src/app/(admin)/admin/classes/page.tsx` (nhóm route admin theo cấu trúc hiện có của repo)
- Create: `src/app/(admin)/admin/classes/[classId]/page.tsx`
- Modify: `src/features/classes/components/ClassList.tsx`, `ClassDetail.tsx` (thêm prop tùy chọn, không nhân đôi component)
- Modify: `AdminShell` (tìm đúng đường dẫn giống `TeacherShell`) - thêm nav `{ href: '/admin/classes', label: 'Lớp học' }`
- Modify: `src/features/shared/validation.ts` (`adminClassSchema`: `name`, `ownerId`)
- Test: `src/features/classes/admin.integration.test.ts`
- Test (unit, hàm thuần): `src/features/shared/class-validation.test.ts` (thêm ca cho `adminClassSchema`)
- Create: `e2e/admin-classes.spec.ts`
- Modify: `e2e/helpers/class-fixture.ts`, `e2e/helpers/auth.ts` (thêm Admin, đề của giáo viên; dùng helper đăng nhập Admin sẵn có nếu đã có)

**Interfaces:**

- Produces (query, đều `requireRole('ADMIN')`, không lọc `ownerId`):
  - `listAllClasses(): Promise<{ id: string; name: string; ownerName: string; memberCount: number; examCount: number; updatedAt: string }[]>`
  - `getAdminClass(classId: string): Promise<{ id: string; name: string; owner: { id: string; name: string }; members: { id: string; name: string; username: string }[]; exams: { id: string; title: string; ownerName: string }[] }>` - không tồn tại thì `notFound()`
  - `listTeacherOptions(): Promise<{ id: string; name: string }[]>` - người dùng role `TEACHER`
  - `listAssignableExams(): Promise<{ id: string; title: string; ownerName: string }[]>`
- Produces (action, đều `requireRole('ADMIN')`, trả `ActionState`):
  - `adminCreateClassAction` - field `name`, `ownerId` (phải là người dùng role `TEACHER`, sai thì `fieldErrors.ownerId = ['Không tìm thấy giáo viên.']`; unique `(ownerId, name)` như Task 4)
  - `adminRenameClassAction`, `adminDeleteClassAction`, `adminAddClassMemberAction`, `adminRemoveClassMemberAction` - cùng field như Task 4, gọi `class-service` với `scope = {}`
  - `adminAssignExamAction` - field `classId`, `examId`; lớp hoặc đề không tồn tại thì `notFound()`; `createMany({ skipDuplicates: true })`
  - `adminUnassignExamAction` - field `classId`, `examId`; `deleteMany({ where: { classId, examId } })`
- `ClassList` nhận thêm `teacherOptions?: { id: string; name: string }[]` (có thì render `<select>` với `<label>Giáo viên phụ trách</label>`, name `ownerId`); `ClassDetail` nhận thêm `examOptions?` và `actions.assignExam?`/`unassignExam?` (có thì render chọn đề và nút "Gỡ đề"), cùng `owner?` để hiển thị giáo viên phụ trách. Trang Admin truyền `basePath="/admin/classes"` và `adminXxxAction`.

- [x] **Step 1: Viết integration test đỏ**

`admin.integration.test.ts` mock session như Task 4 với `ctx.current = { role: 'ADMIN', id: adminId }`; seed hai giáo viên, mỗi người một lớp, hai học viên, đề của từng giáo viên. Test bắt buộc:

- K8 Admin: `admin tao lop chon giao vien phu trach luu ownerId`, `admin tao lop voi ownerId khong phai giao vien tra loi`, `admin sua ten lop cua moi giao vien`, `admin xoa lop cua moi giao vien`, `admin them va bot hoc vien o lop cua giao vien khac`, `admin gan de cua giao vien A vao lop cua giao vien B`, `admin gan trung khong loi`, `admin go de khoi lop`, `admin xoa lop dang gan de bi chan`, `admin gan de vao lop khong ton tai tra 404`, `admin liet ke moi lop va dung ownerName`.
- K8 các vai trò khác: `giao vien goi action admin tra 404`, `hoc vien goi action admin tra 404`, `giao vien sua lop cua giao vien khac tra 404` (gọi action Task 4 với lớp của người khác), `giao vien khac khong thay lop o query giao vien`.
- Hiệu lực sau khi Admin gán: `de duoc admin gan lop ngoai chi hien voi thanh vien lop do` (dùng `studentListedExamWhere`/`startAttempt` của Task 3).
- Snapshot: `snapshot DTO listAllClasses va getAdminClass` (inline snapshot, id và thời gian đã chuẩn hóa).
- Unit (bảng ca biên cho `adminClassSchema` trong `class-validation.test.ts`): `ownerId` rỗng lỗi, `name` theo ca biên của `classNameSchema`.

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run --project integration src/features/classes/admin.integration.test.ts`
Chạy thêm `npx vitest run --project unit src/features/shared/class-validation.test.ts`.
Expected: FAIL vì module chưa tồn tại.

- [x] **Step 3: Viết query, action, validation tối thiểu**

Action Admin chỉ gọi `requireRole('ADMIN')`, validate, rồi gọi `class-service` hoặc Prisma trực tiếp (gán/gỡ đề); không có nhánh dùng `ownerId` của phiên. Mỗi action `revalidatePath('/admin/classes')` và `revalidatePath('/admin/classes/' + classId)`.

- [x] **Step 4: Mở rộng component và thêm trang, nav**

Thêm prop tùy chọn như phần Interfaces; hai page Admin gọi query Admin và truyền `basePath`, `actions`. Thêm nav vào `AdminShell`; chạy test nav hiện có và cập nhật kỳ vọng nếu test liệt kê cụ thể.

Run: `npx vitest run --project unit src/features/shared/lib/nav.test.ts`
Expected: PASS.

- [x] **Step 5: Viết và chạy E2E Admin (production build)**

`admin-classes.spec.ts`: Admin đăng nhập, mở `/admin/classes` bằng nav (bằng bàn phím), tạo lớp và chọn giáo viên phụ trách trong `<select>` có label "Giáo viên phụ trách"; mở lớp, thêm học viên; gán đề của giáo viên (từ fixture) và thấy đề trong danh sách đề của lớp, rồi "Gỡ đề"; axe không vi phạm ở hai trang; không cuộn ngang ở 360px. Thêm ca K8: giáo viên đăng nhập mở thẳng `/admin/classes` thấy trang 404, không thấy nội dung Admin. Chạy ở chromium và pixel7.

Run: `node run-checks.cjs "DATABASE_URL=postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public" "npm run test:e2e -- admin-classes.spec.ts"`
Expected: `EXIT=0`, PASS cả hai project.

- [x] **Step 6: Chạy test để thấy xanh và typecheck**

Run: `npx vitest run --project integration src/features/classes` rồi `npm run typecheck`
Expected: PASS cả hai (test Task 4 và Task 5 không hồi quy).

- [x] **Step 7: Commit**

```bash
git add src/features/classes src/features/shared/validation.ts src/features/shared/class-validation.test.ts src/app/"(admin)"/admin/classes src/features/admin e2e
git commit -m "feat(classes): add admin class management"
```

- [x] **Step 8: Mutation proof**

Chạy sau commit để `git checkout --` hoàn nguyên đúng bản đã commit. Với từng mutation: áp dụng, chạy `npx vitest run --project integration src/features/classes/admin.integration.test.ts` qua runner Node (kỳ vọng `EXIT=1` và đúng test nêu bên dưới đỏ), hoàn nguyên bằng `git checkout -- src/features/classes/admin-actions.ts`, chạy lại (kỳ vọng `EXIT=0`). Ghi output đỏ/xanh vào docs/reviews/2026-12-25-fr27-mutation-proof.md (commit chứa thay đổi, lệnh, EXIT đỏ/xanh, đường dẫn test).

- (a) bỏ `requireRole('ADMIN')` trong `adminCreateClassAction` -> `giao vien goi action admin tra 404` đỏ.
- (b) bỏ kiểm tra `ownerId` phải là người dùng role `TEACHER` -> `admin tao lop voi ownerId khong phai giao vien tra loi` đỏ.
- (c) bỏ kiểm tra tồn tại lớp/đề trong `adminAssignExamAction` -> `admin gan de vao lop khong ton tai tra 404` đỏ.
- (d) bỏ lọc `ownerId` khi đồng bộ `ExamClass` trong `saveExamAction` -> `giao vien sua de khong xoa lien ket lop cua nguoi khac` đỏ.

Đã chạy ngày 2026-12-18: cả bốn mutation đều đỏ `EXIT=1`, hoàn nguyên và xanh `EXIT=0`; output đầy đủ ở `docs/reviews/2026-12-18-requesting-code-review.md` và PR sửa khoảng trống.

---

## Task 9 (PR 6): E2E, seed demo, tài liệu và kiểm chứng cuối

**Files:**

- Modify: `e2e/helpers/class-fixture.ts` (mở rộng từ Task 5)
- Create: `e2e/class-assignment.spec.ts`
- Modify: `prisma/seed.ts` (lớp demo, không gán đề)
- Modify: `docs/SPEC.md` (quyết định D-22)
- Modify: `docs/REQUIREMENTS.md` (FR-27)
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/ERD.md`
- Modify: `docs/HANDOVER.md`
- Modify: `docs/HUONG_DAN_VAN_HANH.md`
- Modify: `AI_LOG.md`

**Interfaces:**

- Consumes: `seedClassFixture`, `loginAsTeacherUsername` (Task 5). Mở rộng fixture thêm helper dựng trạng thái trực tiếp qua `pg`: `seedExamForClass(options): Promise<{ examId: string; title: string }>` (đề công khai hoặc gán lớp) để không phải đi qua UI cho phần chuẩn bị.

- [x] **Step 1: Mở rộng fixture E2E**

Thêm `seedExamForClass` dùng `pg` trực tiếp: tạo đề từ câu hỏi của fixture, tùy chọn gán `ExamClass`; mở rộng `cleanup` thêm các bảng mới theo đúng thứ tự FK. Dùng tag ngẫu nhiên để chạy song song an toàn.

- [x] **Step 2: Viết E2E**

`class-assignment.spec.ts` (production build, chạy ở chromium và pixel7 nên phủ 360px; dùng `getByLabel` cho mọi input; bắt đầu và nộp bài bằng bàn phím; axe không vi phạm ở `/exams` và trang làm bài):

- Test 1 `hoc vien trong lop va ngoai lop`: giáo viên đăng nhập, tạo đề có câu hỏi và chọn lớp đã có `studentInUsername` (đề tạo qua UI để phủ luồng đầy đủ), kỳ vọng "Đã lưu đề thi."; đăng xuất; `studentInUsername` vào `/exams` thấy tiêu đề và bắt đầu được; đăng xuất; `studentOutUsername` vào `/exams` không thấy tiêu đề và mở thẳng URL bắt đầu thì nhận 404.
- Test 2 `hoc vien bi xoa khoi lop giua luot`: `studentInUsername` bắt đầu lượt và chọn một đáp án; giáo viên (trang riêng) bớt học viên khỏi lớp bằng UI; học viên tải lại `/exams` thấy thẻ "Làm tiếp", vào lại thấy đáp án đã chọn, nộp bài thành công và thấy kết quả theo luật hiện có; sau khi nộp, không bắt đầu được lượt mới (404).
- Test 3 `doi de cong khai sang co lop khi hoc vien ngoai lop dang lam`: đề công khai (dựng bằng `seedExamForClass`), `studentOutUsername` bắt đầu lượt; giáo viên chọn lớp cho đề qua form; học viên tải lại thấy "Làm tiếp" và nộp được; học viên ngoài lớp khác không thấy đề.

- [x] **Step 3: Chạy E2E**

Đặt `DATABASE_URL` trỏ rõ ràng tới database `exam_e2e` bằng URL lấy nguyên văn từ README mục 4 (không đọc cả file `.env.e2e` vào biến) và chạy qua runner Node:

Run: `node run-checks.cjs "DATABASE_URL=postgresql://postgres:<password>@localhost:5432/exam_e2e?schema=public" "npm run test:e2e -- class-assignment.spec.ts"`
Expected: `EXIT=0`, PASS cả hai project.

- [x] **Step 4: Cập nhật seed demo**

Thêm `seed_class_teacher` tên "Lớp mẫu" (`ownerId: 'seed_user_teacher'`) và thành viên `seed_user_student`, `seed_user_student2` bằng `upsert`; không gán đề nào để mọi đề seed vẫn công khai. Run: `npm run db:seed` với database dev; expected pass, chạy lại lần hai vẫn pass (idempotent).

- [x] **Step 5: Cập nhật tài liệu**

- `SPEC.md`: thêm D-22, chép đúng văn bản đã chốt trong spec ở Task 0 (0 lớp = công khai; có lớp = chỉ thành viên thấy và bắt đầu lượt mới, học viên đã có lượt vẫn làm tiếp; giáo viên quản lý lớp và gán đề của mình vào lớp của mình; Admin quản lý mọi lớp, tạo lớp chọn giáo viên phụ trách, gán bất kỳ đề nào vào bất kỳ lớp nào).
- `REQUIREMENTS.md`: giữ actor FR-27 là "Admin hoặc giáo viên" (dòng 73), không sửa thành chỉ giáo viên; chỉ ghi rõ đề 0 lớp công khai và phạm vi quyền theo D-22.
- `PERMISSIONS.md`: đổi dòng "Quản lý lớp học" thành `Có / Có (của mình) / Không`; thêm quy tắc lớp/đề của người khác trả 404 và đề giới hạn lớp chỉ hiện và bắt đầu lượt mới với thành viên; bỏ mục mở "Điều chưa chốt" ở dòng 78.
- `ERD.md`: đưa ba model vào sơ đồ chính, ghi unique/FK/index và `Restrict` khi xóa lớp đang gán đề; sửa số model.
- `HANDOVER.md`: đánh dấu FR-27 xong, bỏ câu hỏi "Ai được gán đề cho lớp"; bỏ rủi ro "admin chưa quản lý lớp"; ghi giới hạn: Admin không đổi giáo viên phụ trách của lớp đã tạo, thêm thành viên bằng username.
- `HUONG_DAN_VAN_HANH.md`: thêm các bước giáo viên tạo lớp, thêm học viên theo username, gán đề; các bước Admin (chọn giáo viên phụ trách, gán đề cho lớp bất kỳ); lưu ý đề để trống lớp là công khai và học viên đang làm dở vẫn làm tiếp được.
- Spec: **không** đổi trạng thái; vẫn "bản nháp" cho tới khi chủ dự án duyệt.
- `AI_LOG.md`: prepend entry đúng format, prompt nguyên văn của lượt làm việc, phần "AI sai ở đâu" nêu ví dụ cụ thể (nếu có), giới hạn như ở `HANDOVER.md`.

- [x] **Step 6: Chạy kiểm chứng đầy đủ từ trạng thái sạch**

Chạy bằng runner Node (`spawnSync` UTF-8, `NO_COLOR=1`), lưu output đầy đủ. Bước xóa `.next` dùng Node thay cho lệnh PowerShell:

```text
node -e "require('node:fs').rmSync('.next', { recursive: true, force: true })"
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
npm run test:e2e
npm run check:language
npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "dung luc"
npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "dung luc"
npx vitest run --project integration src/features/classes/actions.integration.test.ts -t "dung luc"
```

Với `npm run test:e2e`, đặt `DATABASE_URL` trỏ `exam_e2e` như Step 3.

Expected: mọi lệnh `EXIT=0`; nếu lệnh nào khác 0, sửa và chạy lại toàn bộ, không dùng kết quả cũ.

- [x] **Step 7: Commit tài liệu + E2E**

```bash
git add e2e prisma/seed.ts docs AI_LOG.md
git commit -m "test(e2e): cover class assignment flow and update docs"
```

- [x] **Step 8: Review và PR**

Theo "Quy trình chung cho mọi PR": review bằng `requesting-code-review`, lưu vào `docs/reviews/2026-12-18-requesting-code-review.md` (đợt sửa khoảng trống FR-27). Sau đó:

```bash
gh pr create --base main --head fix/fr27-class-assignment-gaps --title "fix(classes): close FR-27 gaps for admin and teacher class links" --body-file <file>
```

PR body phải chứa toàn bộ output kiểm chứng ở Step 6 với `EXIT=` và link tới spec/plan; trả link PR cho người dùng. Nhắc chủ dự án đổi trạng thái spec thành "đã duyệt" khi đồng ý.

---

## Self-Review

- Spec coverage: mục 6 -> Task 1; mục 7 quản lý lớp -> Task 4-5 (giáo viên), Task 8 (Admin); gán đề -> Task 6-7, Task 8; danh sách/bắt đầu -> Task 2-3; mục 8 tài liệu -> Task 9; mục 9 UI -> Task 5, 7, 8; mục 10 test -> Task 2, 3, 4, 6, 8, 9; mục 11 rủi ro -> Task 9 docs + integration tests.
- Review F1-F8: F1 -> Task 3 (kiểm tra sau nhánh `current`, danh sách giữ đề đã có lượt, test xóa khỏi lớp giữa lượt); F2 -> Task 2 (một helper dùng cho danh sách và `startAttempt`, gồm chặn đề ẩn, test integration); F3 -> Task 4 (bắt P2003, không đếm trước); F4 -> quyết định 1-6, Task 6 (đồng bộ chỉ lớp của mình), Task 8 (Admin, K8 hai vai trò), Task 9 (PERMISSIONS, FR-27, D-22, không tự duyệt spec); F5 -> Task 0; F6 -> chia 7 PR ở "Quy trình chung"; F7 -> Task 9 Step 3 và Step 6; F8 -> Task 6 (đổi công khai sang có lớp khi có lượt), Task 4 (học viên bị khóa), Task 3 (DTO không lộ lớp).
- Test strategy 2A: E2E production build cho mọi UI mới (Task 5, 7, 8, 9, kèm axe, bàn phím, 360px); integration trên DB thật cho invariant (Task 2, 3, 4, 6, 8), test đồng thời bằng khóa dòng, không sleep, chạy 3 lần (Task 4); unit chỉ cho schema và nav (Task 4, 6, 8); snapshot cho DTO và `ActionState` (Task 3, 4, 6, 8); không thêm `fast-check`; mutation proof cho mọi guard mới (cuối Task 2, 3, 4, 5, 6, 7, 8).
- Type consistency: `classIds` dùng thống nhất ở `examSchema`, `ExamCreateForm`, `ExamDetail`, `getTeacherExam`; field `classId`, `studentId`, `username`, `name`, `ownerId`, `examId` khớp giữa action giáo viên và Admin; `studentVisibleExamWhere`/`studentListedExamWhere` dùng ở Task 3 đúng chữ ký Task 2; `class-service` dùng ở Task 4 và Task 8 đúng chữ ký.
- Review Focus: xóa khỏi lớp giữa lượt -> Task 3; đổi công khai/giới hạn khi có lượt -> Task 6; spoof/rollback `classIds` -> Task 6; không xóa liên kết lớp người khác -> Task 6; xóa lớp bị chặn và đúng lúc gán -> Task 4, Task 8; nhiều lớp -> Task 2, 3; phân quyền -> Task 4, Task 8; K1 -> Task 3.
- Điểm cần xác nhận khi code (plan không biết chắc, cần mở file thật): vị trí nhánh `current` trong `attempt-service.ts`; tên quan hệ `attempts` trên `Exam`; field khóa tài khoản của `User`; đường dẫn `AdminShell` và nhóm route admin; tên hàm nộp bài trong `attempt-service`.
- Proportion: plan nêu chữ ký, tên test và quyết định; không chép toàn bộ thân hàm.
