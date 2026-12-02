# Kế hoạch luồng nghiệp vụ theo vai trò

- **Spec:** [role workflow design](../specs/2026-12-01-role-workflows-design.md)
- **Scope:** Một PR, thứ tự authentication → student → teacher → admin.

## Việc thực hiện

1. Thêm test cho session, role/ownership guards, validation, scoring, expiry helper và quyền review snapshot.
2. Thêm dependencies đã chọn, auth/session helpers, permission helpers và trang login/logout thật.
3. Thêm domain helpers, queries và Server Actions cho attempts: list, start/resume snapshot, save, submit/expire, result DTO.
4. Thay trang student mock bằng query Prisma và form/actions; bảo đảm payload attempt không chứa đáp án đúng.
5. Thêm question/exam queries/actions và gắn teacher pages/forms vào dữ liệu thật.
6. Thêm admin user queries/actions và gắn trang quản lý tài khoản vào dữ liệu thật.
7. Thêm focused unit và E2E coverage, gồm offline reload shell; test integration dùng database riêng nếu có thể cấu hình an toàn.
8. Cập nhật README, SPEC, REQUIREMENTS, ARCHITECTURE, PERMISSIONS, SECURITY, DEPLOY, HANDOVER, HUONG_DAN_VAN_HANH và CONTRIBUTING để phản ánh trạng thái thực tế; cập nhật AI_LOG.
9. Tự review diff, chạy clean check set theo CONTRIBUTING, tạo một PR theo template hiện có.

Ghi chú cập nhật trạng thái: Superpowers brainstorming skill không có trong runtime đã kiểm tra; design/plan được thực hiện thủ công và không tuyên bố skill đã chạy. Test E2E/offline và full checks cần được xác minh trên code cuối.

## Điều kiện dừng

- Không tạo hoặc sửa database production.
- Không chạy destructive migration/reset.
- Nếu PostgreSQL test hoặc secret/config bắt buộc chưa có, giữ lại test và ghi phần chưa kiểm chứng thay vì dùng mock để giả lập pass.
- Không đánh dấu requirement hoàn thành nếu thiếu test/evidence tương ứng.
