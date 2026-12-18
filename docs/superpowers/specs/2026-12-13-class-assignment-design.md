# Thiết kế: Gán lớp (FR-27)

- **Ngày:** 2026-12-13
- **Trạng thái:** đã được chủ dự án duyệt (2026-12-14); cập nhật 2026-12-18 để phản ánh phạm vi admin quản lý lớp đang có trên `main` (SPEC D-22, FR-27)
- **Nhánh:** `feat/fr27-class-assignment`
- **Liên quan:** REQUIREMENTS FR-27; ERD mục "Dữ liệu Should"; PERMISSIONS mục 3 quy tắc 3 và dòng "Quản lý lớp học"; HANDOVER mục 3.5; K8

## 1. Vấn đề

Đề hiện mở cho mọi học viên, chỉ lọc `hiddenFromStudents` (`src/features/attempts/queries.ts:18`). Giáo viên cần giới hạn một đề cho một nhóm học viên cụ thể (một lớp) do chính mình quản lý: tạo lớp, thêm học viên, rồi tạo đề cho lớp đó. Câu hỏi vẫn thuộc giáo viên tạo đề (đã cưỡng chế ở `exams/actions.ts:48-56`).

## 2. Mục tiêu

- Giáo viên tạo/sửa/xóa lớp của mình và thêm/bớt học viên.
- Admin tạo lớp chọn giáo viên phụ trách, quản lý mọi lớp và gán/gỡ mọi đề vào mọi lớp.
- Giáo viên gán đề của mình cho (các) lớp của mình; đề có lớp chỉ hiện và chỉ bắt đầu được với thành viên.
- Đề không gán lớp giữ nguyên hành vi công khai (tương thích ngược, không đụng đề cũ).
- Cưỡng chế phía server ở cả danh sách và lúc bắt đầu; sai quyền trả 404.

## 3. Không mục tiêu

- Không đăng ký tự do; học viên không tự vào lớp. Tài khoản học viên do admin tạo.
- Không import CSV thành viên.
- Không bắt một học viên chỉ thuộc một lớp.
- Không đổi luật mở/đóng theo thời gian, số lượt, chấm điểm, snapshot hay K1-K7.

## 4. Ràng buộc

- K8: mỗi query/action kiểm tra vai trò và sở hữu; lớp/đề của giáo viên khác trả 404 (không 403).
- K1: không đổi DTO của lượt làm bài, không lộ đáp án.
- Không trả Prisma object qua ranh giới server/client; map DTO tường minh.
- Migration chỉ thêm bảng/index mới, không sửa bảng cũ → tương thích ngược.
- Văn bản dùng chữ Latin (Việt + Anh) như các tài liệu khác.

## 5. Phương án đã cân nhắc

| Phương án | Cách làm | Đánh đổi |
|---|---|---|
| **A (chọn)** | `Class` + `ClassMember` + `ExamClass` (join). Đề có 0 dòng `ExamClass` = công khai; có dòng = chỉ thành viên các lớp đó. | Khớp ERD; tương thích ngược; một đề nhiều lớp, một lớp nhiều đề. Thêm 3 bảng và join ở list/start. |
| B | `Class` + `ClassMember` + `Exam.classId` nullable (một đề một lớp). | Query đơn giản hơn nhưng một đề chỉ gán được một lớp, lệch ERD. |

Chọn A: ERD đã ghi rõ `Class`, `ClassMember`, `ExamClass`, và 0 dòng = công khai giữ nguyên hành vi hiện tại.

## 6. Mô hình dữ liệu

```prisma
model Class {
  id        String   @id @default(cuid())
  ownerId   String
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  owner   User          @relation(fields: [ownerId], references: [id], onDelete: Restrict)
  members ClassMember[]
  exams   ExamClass[]

  @@unique([ownerId, name])
  @@index([ownerId])
}

model ClassMember {
  classId   String
  studentId String

  class   Class @relation(fields: [classId], references: [id], onDelete: Cascade)
  student User  @relation(fields: [studentId], references: [id], onDelete: Cascade)

  @@id([classId, studentId])
  @@index([studentId])
}

model ExamClass {
  examId  String
  classId String

  exam  Exam  @relation(fields: [examId], references: [id], onDelete: Cascade)
  class Class @relation(fields: [classId], references: [id], onDelete: Restrict)

  @@id([examId, classId])
  @@index([classId])
}
```

- `User` thêm `ownedClasses Class[]` và `classMemberships ClassMember[]`.
- `Exam` thêm `classes ExamClass[]`.
- Xóa lớp: `ClassMember` cascade; `ExamClass` dùng `Restrict` để không âm thầm mở đề thành công khai. UI chặn xóa lớp đang gán đề (yêu cầu gỡ đề trước) hoặc hiện thông báo rõ.

## 7. Hành vi

- **Quản lý lớp** (`/teacher/classes`, `/teacher/classes/[classId]`): giáo viên sở hữu tạo/sửa/xóa lớp của mình; thêm/bớt thành viên chỉ từ user role `STUDENT`.
- **Quản lý lớp (admin)** (`/admin/classes`, `/admin/classes/[classId]`): admin xem mọi lớp, tạo lớp bắt buộc chọn giáo viên phụ trách (`ownerId` role `TEACHER`), đổi tên/xóa, thêm/bớt thành viên, gán/gỡ mọi đề vào mọi lớp. Lớp của admin vẫn thuộc giáo viên phụ trách.
- **Tạo/sửa đề**: form có multi-select lớp của chính giáo viên; để trống = công khai. Khi lưu, đồng bộ `ExamClass` trong cùng transaction với `ExamQuestion`, chỉ thay các liên kết tới lớp của chính giáo viên nên liên kết lớp do admin gán được giữ nguyên.
- **Danh sách học viên** (`listStudentExams`): đề hiện khi `hiddenFromStudents = false` VÀ (`ExamClass` rỗng HOẶC học viên thuộc ít nhất một lớp được gán).
- **Bắt đầu** (`startAttempt`): sau khi load đề, nếu đề có lớp và học viên không thuộc lớp nào trong đó → `AttemptStartError('NOT_FOUND')` (không lộ sự tồn tại). Kiểm tra trong cùng transaction.
- Attempt/điểm đã có không bị ảnh hưởng.

## 8. Phân quyền

- Cập nhật `PERMISSIONS.md`: "Quản lý lớp học" chi tiết hóa: TEACHER Có (của mình), ADMIN Có, STUDENT Không; thêm quy tắc lớp của giáo viên khác trả 404, admin không đọc/sửa nội dung thi và đề giới hạn lớp chỉ hiện với thành viên.
- Chốt "Điều chưa chốt": giáo viên sở hữu đề của mình; admin quản lý lớp và gán/gỡ mọi đề vào mọi lớp nhưng không sửa nội dung đề.

## 9. Giao diện

- `/teacher/classes`: danh sách lớp + tạo mới.
- `/teacher/classes/[classId]`: chi tiết lớp, thêm/bớt học viên, danh sách đề đã gán.
- `/admin/classes`, `/admin/classes/[classId]`: cùng thành phần UI, thêm chọn giáo viên phụ trách khi tạo lớp, chọn đề để gán/gỡ.
- Exam form (`/teacher/exams?mode=create` và sửa): thêm chọn lớp.
- `/exams` (học viên): không đổi UI, chỉ query.
- Thêm link "Lớp học" vào teacher nav và admin nav dùng layout chung.

## 10. Kiểm thử

- **Unit**: predicate thuần `isExamVisibleToStudent(examClassIds, studentClassIds)`.
- **Integration** (`exam_test`):
  - Giáo viên tạo lớp, thêm thành viên; giáo viên khác nhận 404 khi sửa/xem.
  - Đề gán lớp hiện với thành viên, ẩn với học viên ngoài lớp; `startAttempt` bị chặn `NOT_FOUND`.
  - Đề không gán lớp vẫn hiện cho mọi học viên (tương thích ngược).
  - Một học viên thuộc nhiều lớp.
  - Sửa đề cập nhật đúng `ExamClass` và không xóa liên kết lớp do admin gán.
  - Admin tạo lớp chọn giáo viên phụ trách, quản lý mọi lớp, gán/gỡ đề, chặn xóa lớp đang gán đề; giáo viên/học viên gọi action/query admin nhận 404.
  - K8: gọi thẳng action sai vai trò/không sở hữu → 404.
- **E2E**: giáo viên tạo lớp, thêm học viên, tạo đề cho lớp; học viên trong lớp thấy và làm được; học viên ngoài lớp không thấy; admin tạo lớp, thêm học viên, gán/gỡ đề, xóa lớp; giáo viên mở `/admin/classes` nhận trang 404 chung.

## 11. Rủi ro

- Migration chỉ thêm bảng/index → an toàn với dữ liệu cũ.
- Đề cũ 0 `ExamClass` = công khai (không đổi hành vi).
- Thêm thành viên đồng thời: khóa chính tổ hợp `(classId, studentId)` chặn trùng; dùng `createMany({ skipDuplicates: true })` hoặc upsert.
- Xóa lớp đang gán đề: `Restrict` + thông báo UI.
- Liên kết lớp do admin gán bị xóa nhầm khi giáo viên sửa đề: chỉ xóa liên kết tới lớp thuộc giáo viên đang lưu.

## 12. Phần để người xây dựng quyết

- Bố cục chi tiết trang lớp, cách chọn học viên (tìm kiếm/phân trang), hộp xác nhận xóa.
- Thêm dữ liệu lớp mẫu vào seed demo.
- Có cần đánh số thứ tự lớp không (dùng tên là đủ trong bản này).
