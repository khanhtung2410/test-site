# ERD — SITE THI TRẮC NGHIỆM ONLINE

> **Trạng thái:** Thiết kế dữ liệu cho Mốc 1 và FR-27. Schema Prisma đã có trong `prisma/schema.prisma`; migration `20261201034417_init`, `20261201171154_attempt_review_snapshot`, `20261203154823_attempt_clock_hard_close`, `20261209110000_attempt_answer_client_id`, `20261210103000_exam_hidden_from_students` và `20261214090000_class_assignment` (thêm `Class`, `ClassMember`, `ExamClass`) đã áp cho `exam_dev`, `exam_test` và `exam_e2e`.
> **Ngày:** 2026-12-14 (cập nhật 2026-12-14)
> **Nguồn quyết định:** [`SPEC.md`](SPEC.md) mục 3 và 7.

Sơ đồ dưới đây là mô hình logic cho MVP và FR-27. Import CSV vẫn là Should chưa có trong ERD.

```mermaid
erDiagram
    USER {
        String id PK
        String username UK
        String name
        String passwordHash
        Role role "ADMIN | TEACHER | STUDENT"
        Boolean locked
        Int sessionVersion
        Boolean mustChangePassword "Should - bat buoc doi mat khau lan dau"
        DateTime createdAt
        DateTime updatedAt
    }

    LOGIN_ATTEMPT {
        String id PK
        String username
        String ip
        Boolean success
        DateTime createdAt
    }

    TAG {
        String id PK
        String name UK
    }

    QUESTION {
        String id PK
        String authorId FK
        String text
        QuestionType type "SINGLE | MULTI"
        Int points
        DateTime archivedAt "nullable"
        DateTime createdAt
        DateTime updatedAt
    }

    QUESTION_OPTION {
        String id PK
        String questionId FK
        String text
        Boolean isCorrect
        Int sortOrder
    }

    QUESTION_TAG {
        String questionId PK
        String tagId PK
    }

    EXAM {
        String id PK
        String authorId FK
        String title
        Int durationMinutes
        Int maxAttempts
        DateTime opensAt
        DateTime closesAt
        Boolean allowReview
        Boolean hiddenFromStudents "mac dinh false, dung an fixture smoke khoi hoc vien"
        DateTime createdAt
        DateTime updatedAt
    }

    EXAM_QUESTION {
        String examId PK
        String questionId PK
        Int sortOrder
    }

    CLASS {
        String id PK
        String ownerId FK
        String name
        DateTime createdAt
        DateTime updatedAt
    }

    CLASS_MEMBER {
        String classId PK
        String studentId PK
        DateTime createdAt
    }

    EXAM_CLASS {
        String examId PK
        String classId PK
    }

    ATTEMPT {
        String id PK
        String examId FK
        String studentId FK
        Int attemptNumber
        AttemptStatus status "IN_PROGRESS | SUBMITTED | EXPIRED"
        String seed
        DateTime startedAt
        DateTime expiresAt
        DateTime windowClosesAt "HARD_CLOSE: expiresAt <= windowClosesAt"
        Int durationSeconds
        Int extraSeconds "default 0"
        DateTime submittedAt "nullable"
        Int score "nullable"
        Int maxScore
        Boolean allowReview
        DateTime createdAt
        DateTime updatedAt
    }

    ATTEMPT_QUESTION {
        String id PK
        String attemptId FK
        String sourceQuestionId FK "nullable"
        String text
        QuestionType type
        Int points
        Int sortOrder
        Int awardedPoints "nullable"
        Boolean isCorrect "nullable"
    }

    ATTEMPT_OPTION {
        String id PK
        String attemptQuestionId FK
        String sourceOptionId "nullable, no FK"
        String text
        Boolean isCorrect
        Int sortOrder
    }

    ATTEMPT_ANSWER {
        String id PK
        String attemptId FK
        String attemptQuestionId FK
        String selectedOptionIds "String[]"
        Int clientSeq "default 0, chan ban ghi cu den muon"
        String clientId "id ngau nhien moi trinh duyet, default rong"
        DateTime savedAt
    }

    USER ||--o{ QUESTION : "authors"
    USER ||--o{ EXAM : "authors"
    USER ||--o{ CLASS : "owns"
    USER ||--o{ CLASS_MEMBER : "joins"
    USER ||--o{ ATTEMPT : "takes"
    CLASS ||--o{ CLASS_MEMBER : "has"
    CLASS ||--o{ EXAM_CLASS : "assigned"
    EXAM ||--o{ EXAM_CLASS : "restricted to"
    QUESTION ||--o{ QUESTION_OPTION : "has"
    QUESTION ||--o{ QUESTION_TAG : "tagged"
    TAG ||--o{ QUESTION_TAG : "labels"
    QUESTION ||--o{ EXAM_QUESTION : "included in"
    EXAM ||--o{ EXAM_QUESTION : "contains"
    EXAM ||--o{ ATTEMPT : "has"
    ATTEMPT ||--o{ ATTEMPT_QUESTION : "snapshots"
    QUESTION o|--o{ ATTEMPT_QUESTION : "source of"
    ATTEMPT_QUESTION ||--o{ ATTEMPT_OPTION : "has"
    ATTEMPT_QUESTION ||--o| ATTEMPT_ANSWER : "answered by"
    ATTEMPT ||--o{ ATTEMPT_ANSWER : "contains"
```

## Ghi chú thiết kế

### Khóa và ràng buộc

| Ràng buộc | Mục đích |
|---|---|
| `User.username` unique | Không trùng tên đăng nhập |
| `Tag.name` unique | Một tag chỉ có một tên chuẩn hóa |
| `QuestionTag` PK `(questionId, tagId)` | Không gắn trùng tag |
| `ExamQuestion` PK `(examId, questionId)` | Không đưa trùng câu vào đề |
| `ExamQuestion` unique `(examId, sortOrder)` | Thứ tự câu trong đề xác định |
| `Class` unique `(ownerId, name)` | Một giáo viên không có hai lớp cùng tên |
| `ClassMember` PK `(classId, studentId)` | Mỗi học viên chỉ thuộc một lớp một lần |
| `ExamClass` PK `(examId, classId)` | Đề không gán trùng một lớp |
| `Attempt` unique `(examId, studentId, attemptNumber)` | Chốt chặn race khi bắt đầu; không vượt số lượt |
| `AttemptQuestion` unique `(attemptId, sortOrder)` | Thứ tự câu trong lượt xác định |
| `AttemptOption` unique `(attemptQuestionId, sortOrder)` | Thứ tự đáp án trong câu xác định |
| `AttemptAnswer` unique `(attemptId, attemptQuestionId)` | Mỗi câu chỉ có một bản ghi đáp án, upsert ghi đè |
| `Exam` check `closesAt > opensAt` (`exam_window_chk`) | Khung giờ hợp lệ ở tầng DB |
| `Exam` check `durationMinutes BETWEEN 1 AND 480` (`exam_duration_chk`) | Khớp VR-06 |
| `Attempt` check `expiresAt > startedAt` (`attempt_expiry_chk`) | Lượt luôn có thời gian dương |
| `Attempt` check `extraSeconds >= 0` (`attempt_extra_seconds_chk`) | Không giảm thời gian bằng số âm |
| `Attempt` check `durationSeconds > 0` (`attempt_duration_seconds_chk`) | Thời lượng snapshot hợp lệ |
| `Attempt` check `expiresAt <= windowClosesAt` (`attempt_window_close_chk`) | HARD_CLOSE (D-07) được DB bảo đảm |

### Index

| Index | Dùng cho |
|---|---|
| `Question(authorId)` | Ngân hàng câu hỏi của giáo viên |
| `Exam(authorId)` | Danh sách đề của giáo viên |
| `Exam(opensAt, closesAt)` | Lọc đề đang mở |
| `ClassMember(studentId)` | Lấy nhanh lớp của học viên khi lọc đề |
| `ExamClass(classId)` | Kiểm tra lớp đang gán đề trước khi xóa |
| `Attempt(studentId, examId)` | Đếm lượt, làm tiếp |
| `Attempt(status, expiresAt)` | Quét lượt quá hạn |
| `AttemptQuestion(sourceQuestionId)` | Thống kê theo câu gốc |
| `LoginAttempt(username, createdAt)` | Rate limit theo tên đăng nhập |
| `LoginAttempt(ip, createdAt)` | Rate limit theo IP |

### Xóa và lưu trữ

- `Question` **không xóa cứng** khi đã từng nằm trong đề. `archivedAt` đánh dấu lưu trữ; câu lưu trữ không hiện trong ngân hàng và không thêm được vào đề mới.
- `QuestionOption` xóa theo `Question` (`onDelete: Cascade`) chỉ khi câu bị xóa cứng ngoài luồng nghiệp vụ; bình thường dùng lưu trữ.
- `ExamQuestion.questionId` dùng `onDelete: Restrict` để không mất câu khỏi đề ngoài ý muốn.
- `Class.ownerId` dùng `onDelete: Restrict`: không xóa giáo viên còn lớp. `ClassMember` xóa theo `Class` (`Cascade`) khi lớp bị xóa. `ExamClass.classId` dùng `onDelete: Restrict`: lớp đang gán đề phải gỡ đề trước khi xóa. `ExamClass.examId` xóa theo `Exam` (`Cascade`).
- `Attempt` không có thao tác xóa. `AttemptQuestion`, `AttemptOption`, `AttemptAnswer` xóa theo `Attempt` (`Cascade`) nếu sau này có luồng dọn dữ liệu đặc biệt.
- `AttemptQuestion.sourceQuestionId` dùng `onDelete: SetNull`: nếu câu gốc bị xóa cứng, bản chụp vẫn còn.
- `AttemptOption.sourceOptionId` là chuỗi **không có FK**, chỉ để đối chiếu thống kê; bản chụp không phụ thuộc đáp án gốc.
- `User` không xóa; chỉ khóa. `Question.authorId`, `Exam.authorId`, `Attempt.studentId` dùng `onDelete: Restrict`.

### Lớp và giới hạn đề

- `Class` thuộc một giáo viên (`ownerId`); `ClassMember` nối lớp với học viên.
- `ExamClass` là danh sách lớp được gán cho đề. Đề không có dòng `ExamClass` nào là công khai; có ít nhất một dòng thì chỉ thành viên của các lớp đó thấy và bắt đầu được (SPEC D-22).
- Gỡ thành viên hoặc gỡ đề khỏi lớp không đổi `Attempt` đã bắt đầu; bản chụp câu/đáp án và điểm vẫn giữ nguyên.

### Bản chụp (snapshot)

`ATTEMPT_QUESTION` và `ATTEMPT_OPTION` là bản sao nội dung tại thời điểm bắt đầu:

- `ATTEMPT_QUESTION.text`, `type`, `points`, `sortOrder` lấy từ câu gốc.
- `ATTEMPT_OPTION.text`, `isCorrect`, `sortOrder` lấy từ đáp án gốc.
- `ATTEMPT_OPTION.isCorrect` chỉ dùng ở server để chấm; DTO gửi client bỏ trường này.
- `ATTEMPT_QUESTION.awardedPoints` và `isCorrect` được ghi một lần khi nộp/hết hạn, phục vụ thống kê.

### Thời gian và điểm

- Tất cả `DateTime` lưu UTC.
- `Attempt.startedAt`, `expiresAt`, `windowClosesAt`, `submittedAt` do server đặt.
- `expiresAt = LEAST(startedAt + durationSeconds, windowClosesAt)`; `durationSeconds = durationMinutes * 60` được chụp khi bắt đầu (D-07).
- `Attempt.score` là số nguyên, `null` khi chưa chấm.
- `Attempt.maxScore` là tổng điểm snapshot tại thời điểm bắt đầu, không đổi nếu đề bị sửa sau đó.
- `Attempt.attemptNumber` bắt đầu từ 1, tăng theo số lượt đã dùng.

### Dữ liệu Should (chưa có trong MVP)

- Bảng theo dõi import CSV nếu cần báo lỗi theo dòng.
- `Class`, `ClassMember`, `ExamClass` đã có từ FR-27; không thêm bảng khác cho tới khi làm import CSV.

### Vị trí schema

- `prisma/schema.prisma` — schema chung, 15 model và 3 enum; generator `prisma-client` sinh vào `src/generated/prisma` (gitignore).
- `prisma/migrations/` — migration PostgreSQL; migration đầu là `20261201034417_init`.
- `prisma.config.ts` — khai báo schema, thư mục migration, lệnh seed và `DATABASE_URL` cho Prisma CLI.
- `prisma/seed.ts` — dữ liệu demo local/test, idempotent, chặn khi `NODE_ENV=production` và chỉ cho phép database `exam_dev`, `exam_test`, `exam_e2e` trên `localhost` hoặc `127.0.0.1`.
- `prisma/seed-production.ts` — không đưa vào pipeline tự động; nếu cần dữ liệu để smoke test, tạo bằng script được review và dọn ngay sau khi kiểm tra. Không tạo tài khoản demo có mật khẩu yếu trên production.
