# HƯỚNG DẪN VẬN HÀNH

> **Trạng thái:** Hướng dẫn dự kiến cho phiên bản MVP. Áp dụng sau khi triển khai production.
> **Dành cho:** chủ trung tâm, admin, giáo viên, học viên.
> **Ngày:** 2026-11-26

Tài liệu này hướng dẫn thao tác hằng ngày. Quy định kỹ thuật và phân quyền nằm ở [`PERMISSIONS.md`](PERMISSIONS.md); câu hỏi về phạm vi ở [`SPEC.md`](SPEC.md).

---

## 1. Đăng nhập

1. Mở địa chỉ website của trung tâm (TBD khi deploy).
2. Nhập tên đăng nhập và mật khẩu do admin cấp.
3. Bấm **Đăng nhập**.

Lưu ý:

- Tài khoản do admin tạo; không có tự đăng ký.
- Sai mật khẩu hoặc tài khoản bị khóa hiện cùng một thông báo chung.
- Quên mật khẩu: liên hệ admin để đặt lại. Không có email tự phục vụ.
- Phiên đăng nhập kéo dài 12 giờ; hết phiên thì đăng nhập lại.
- Khi bấm **Đăng xuất**, hệ thống đăng xuất trên tất cả thiết bị (C3, 2026-12-11). Nếu đang làm bài dở và còn câu chưa gửi, hệ thống sẽ thử gửi trước; nếu không gửi được (mất mạng) sẽ hỏi xác nhận trước khi bỏ các câu chưa gửi. Nếu phiên bị đăng xuất từ thiết bị khác, trang làm bài sẽ giữ các câu chưa gửi và báo "Phiên đăng nhập đã kết thúc. Đăng nhập lại để gửi đáp án đã lưu."; sau khi đăng nhập lại hệ thống sẽ tự gửi lại nếu còn trong thời gian làm bài.

---

## 2. Dành cho admin

### 2.1. Tạo tài khoản

1. Vào **Quản lý người dùng**.
2. Bấm **Tạo tài khoản**.
3. Nhập họ tên, tên đăng nhập, mật khẩu ban đầu, chọn vai trò:
   - **Giáo viên**: soạn câu hỏi, tạo đề, xem kết quả đề của mình.
   - **Học viên**: làm đề đang mở, xem điểm của mình.
   - **Admin**: quản lý tài khoản.
4. Bấm **Lưu**.
5. Gửi tên đăng nhập và mật khẩu cho người dùng qua kênh riêng. Khuyến nghị người dùng đổi mật khẩu sau lần đầu (khi tính năng đổi mật khẩu có).

Quy tắc mật khẩu: tối thiểu 8 ký tự, tối đa 72.

### 2.2. Khóa tài khoản

1. Mở **Quản lý người dùng**, tìm tài khoản.
2. Bấm **Khóa** và xác nhận.
3. Người bị khóa không đăng nhập được; phiên đang mở bị từ chối ở request kế tiếp.

Không thể khóa hoặc hạ vai trò admin đang hoạt động cuối cùng. Hệ thống sẽ báo lỗi để tránh mất quyền quản trị.

### 2.3. Đặt lại mật khẩu

1. Mở tài khoản người dùng.
2. Bấm **Đặt lại mật khẩu**, nhập mật khẩu mới.
3. Gửi mật khẩu mới cho người dùng; phiên cũ của họ bị hủy.

### 2.4. Đổi vai trò

1. Mở tài khoản, chọn vai trò mới.
2. Lưu; phiên cũ bị hủy, người dùng phải đăng nhập lại.

Admin không sửa câu hỏi hay đề. Nếu giáo viên nghỉ việc, bàn giao nội dung theo quy trình của trung tâm hoặc tạo tài khoản mới có quyền phù hợp.

### 2.5. Quản lý lớp học và gán đề

1. Vào **Lớp học**.
2. Nhập **Tên lớp**, chọn **Giáo viên phụ trách** (bắt buộc), bấm **Tạo lớp**.
3. Mở lớp để thêm/bớt học viên theo tên đăng nhập, đổi tên lớp, gán hoặc gỡ đề.
4. Chọn đề trong **Chọn đề** rồi bấm **Gán đề**; bấm **Gỡ đề** cạnh đề muốn bỏ giới hạn khỏi lớp.
5. Lớp đang gán đề không xóa được; gỡ hết đề khỏi lớp trước khi bấm **Xóa lớp** (có hộp xác nhận).

Admin quản lý được mọi lớp nhưng không đổi được giáo viên phụ trách sau khi tạo lớp và không mở/sửa nội dung câu hỏi hay đề.

---

## 3. Dành cho giáo viên

### 3.1. Tạo câu hỏi

1. Vào **Ngân hàng câu hỏi** → **Tạo câu hỏi**.
2. Nhập nội dung câu hỏi.
3. Chọn loại:
   - **Một đáp án**: đúng một đáp án đúng.
   - **Nhiều đáp án**: một hoặc nhiều đáp án đúng.
4. Nhập 2–6 đáp án, đánh dấu đáp án đúng.
5. Nhập điểm (số nguyên 1–100).
6. Gắn tag chủ đề (tối đa 5) để lọc sau này.
7. Bấm **Lưu**.

Lưu ý:

- Câu nhiều đáp án: học viên phải chọn **đúng tất cả** đáp án mới có điểm; chọn thiếu, thừa hoặc sai đều 0 điểm. Không trừ điểm.
- Không hỗ trợ câu có hình ảnh hoặc công thức trong MVP.

### 3.2. Sửa hoặc lưu trữ câu hỏi

- **Sửa**: mở câu hỏi, đổi nội dung/đáp án/điểm, lưu. Các lượt đã bắt đầu hoặc đã nộp giữ nguyên bản cũ; điểm cũ không đổi.
- **Lưu trữ**: câu biến mất khỏi ngân hàng và không thêm được vào đề mới. Đề đã tạo vẫn dùng được. Không có xóa cứng.

### 3.3. Tạo đề

1. Vào **Đề thi** → **Tạo đề**.
2. Nhập tiêu đề.
3. Chọn thời gian làm bài (phút) và số lượt tối đa.
4. Chọn khung giờ mở/đóng. Giờ đóng phải sau giờ mở.
5. Chọn câu hỏi từ ngân hàng. Chỉ thấy câu của mình; câu đã lưu trữ không hiện.
6. Chọn lớp được gán nếu muốn giới hạn đề; để trống nếu muốn mọi học viên thấy đề.
7. Kiểm tra tổng số câu và tổng điểm.
8. Bấm **Lưu đề**.

Lưu ý:

- Học viên chỉ bắt đầu được trong khung giờ mở/đóng. Lượt bắt đầu sát giờ đóng chỉ chạy tới giờ đóng đề (`expiresAt` bị chặn bởi `closesAt`); danh sách đề cảnh báo trước khi bấm làm bài.
- Sửa đề không làm đổi các lượt đã bắt đầu.
- Không có xóa đề trong MVP; muốn đóng thì đặt giờ đóng đã qua.

### 3.4. Xem kết quả

1. Vào **Đề thi**, mở đề, chọn **Kết quả**.
2. Xem từng học viên: trạng thái (`Đã nộp` / `Quá hạn` / `Đang làm`), điểm, thời điểm nộp.
3. Đề chưa có lượt hiện trạng thái rỗng.

Không có chấm lại. Nếu phát hiện câu hỏi sai, sửa câu hỏi cho các đề sau; điểm đã nộp giữ nguyên. Muốn xử lý ngoại lệ, ghi nhận thủ công theo quy trình của trung tâm.

### 3.6. Xem thống kê từng câu (FR-25 — chưa hoàn thành)

> **Trạng thái:** tính năng chưa hoàn thành trên `main` (A1-A3). Trang kết quả hiện chưa hiển thị số liệu thống kê thật và chưa có nút điều hướng "Kết quả"/"Thống kê từng câu" trong UI. Mục này mô tả hành vi dự kiến sau khi A1-A3 merge.

1. (Dự kiến) Vào **Đề thi**, mở đề, chọn **Kết quả**.
2. Xem tổng quan: số lượt đã chốt (`Đã nộp` / `Quá hạn`), số học viên đã làm.
3. Xem từng câu: nội dung câu, loại (một/nhiều đáp án), điểm, tỉ lệ trả lời đúng, số đúng/sai/bỏ trống.
4. Xem mỗi đáp án: nội dung, có phải đáp án đúng không, số lượt chọn, tỉ lệ chọn.
5. Đáp án sai bị chọn nhiều nhất được hiển thị rõ (nếu có ít nhất một lượt chọn).
6. Khi câu hỏi bị sửa sau khi có lượt làm, hệ thống tách phiên bản: mỗi phiên bản hiển thị nội dung của câu tại thời điểm chụp, với nhãn phiên bản (mới nhất trước) và số lượt.
7. Khi câu bị bỏ khỏi đề hoặc câu gốc bị xóa, thống kê vẫn giữ nguyên và gắn nhãn "câu đã xóa".

Lưu ý:

- Thống kê tính từ bản chụp câu hỏi tại thời điểm bắt đầu từng lượt (K5). Sửa câu hỏi sau đó không làm đổi thống kê của các lượt đã nộp.
- Chỉ tính lượt ở trạng thái đã kết thúc (`Đã nộp` hoặc `Quá hạn`); lượt đang làm không được tính.
- Không hiện mã hay tên học viên trong thống kê; không hiện đáp án đúng của lượt đang làm.
- Tỉ lệ được làm tròn đến hàng phần trăm (ví dụ 100%, 0%, 50%).

### 3.7. Quản lý lớp và gán đề

1. Vào **Lớp học**, nhập **Tên lớp**, bấm **Tạo lớp**.
2. Mở lớp vừa tạo, nhập **Tên đăng nhập học viên**, bấm **Thêm học viên**. Học viên phải có tài khoản vai trò học viên.
3. Muốn bớt học viên, bấm **Bớt** cạnh tên học viên.
4. Khi tạo hoặc sửa đề, chọn một hoặc nhiều **Lớp được gán**. Để trống nếu muốn mọi học viên thấy đề.
5. Lớp đang được gán đề không xóa được; sửa đề và bỏ chọn lớp trước, rồi mới xóa lớp.
6. Học viên ngoài lớp không thấy đề và không bắt đầu được; học viên đã bắt đầu trước khi bị xóa khỏi lớp vẫn lưu được đáp án tới khi hết giờ. Admin cũng quản lý lớp và gán/gỡ đề tại **Lớp học** (xem mục 2.5); admin không mở/sửa nội dung đề.

### 3.8. Import câu hỏi từ CSV

1. Vào **Ngân hàng câu hỏi** → bấm **Nhập từ CSV**.
2. Bấm **Tải file mẫu** để lấy `mau-nhap-cau-hoi.csv` (UTF-8 có BOM, mở được bằng Excel).
3. Điền câu hỏi theo cột: `noi_dung` (bắt buộc), `dap_an_1` đến `dap_an_6` (tối thiểu 2 đáp án), `dap_an_dung` (số đáp án đúng, cách nhau bằng `|`, ví dụ `1` hoặc `1|3`), `diem` (1-100, để trống = 1), `the` (tối đa 5, cách nhau bằng `|`).
4. Chọn file, bấm **Nhập CSV**. Dòng hợp lệ được lưu; dòng lỗi được báo kèm số dòng và không lưu. Dòng trùng trong file hoặc trùng câu chưa lưu trữ của chính bạn sẽ bị bỏ qua và báo trong kết quả.
5. Có thể chọn **Chỉ kiểm tra, chưa lưu** để xem báo cáo trước khi nhập thật.

Lưu ý khi soạn file:

- Lưu file dạng **CSV UTF-8**. Trong Excel: **File → Save As → CSV UTF-8 (Comma delimited)**. Nếu file không phải UTF-8, hệ thống sẽ từ chối và báo hướng dẫn lưu lại.
- Dấu phân cách có thể là dấu phẩy (`,`) hoặc dấu chấm phẩy (`;`). Giữ đúng một kiểu theo dòng tiêu đề.
- Không dùng nhãn `A.`, `B)`, `C:` trong ô đáp án; chỉ nhập nội dung đáp án.
- Không bắt đầu ô hoặc bất kỳ tag nào (sau dấu `|` trong cột `the`) bằng `=`, `+`, `-`, `@` (bị từ chối để tránh công thức nguy hiểm khi mở bằng Excel).
- Nếu có lỗi: sửa đúng các dòng báo lỗi rồi tải lại file. Các dòng đã nhập thành công trước đó sẽ được nhận diện là trùng và bị bỏ qua, nên tải lại an toàn.
- Mỗi lần nhập kiểm tra trùng với toàn bộ câu chưa lưu trữ của chính giáo viên trong một giao dịch. Với ngân hàng rất lớn, nên nhập theo nhiều file nhỏ trong giới hạn dòng/kích thước cấu hình.

---

## 4. Dành cho học viên

### 4.1. Làm bài

1. Đăng nhập, xem **Đề đang mở**.
2. Chọn đề, đọc thời lượng, số lượt còn lại và luật chấm.
3. Bấm **Làm bài** (hoặc **Làm tiếp** nếu có lượt dở).
4. Chọn đáp án. Mỗi lần chọn được lưu ngay; biểu tượng **Đã lưu** xác nhận.
5. Dùng **Câu trước** / **Câu sau** để chuyển câu.
6. Bấm **Nộp bài** khi xong; xác nhận nếu còn câu chưa trả lời.
7. Điểm hiện ngay sau khi nộp.

### 4.2. Khi mất mạng

- Giao diện hiện **Không có kết nối. Câu trả lời đang chờ được lưu.** kèm nút **Thử lại** và dòng nhắc: đáp án chưa đồng bộ sẽ không được tính nếu máy chủ nhận sau hạn.
- Đáp án đã chọn được giữ trong IndexedDB theo `attemptId`, gồm lựa chọn, `clientSeq` và vị trí câu hiện tại (`currentQuestionIndex`) (D-21).
- Khi có mạng lại, hệ thống tự đẩy hàng đợi; nếu tải lại trang khi vẫn offline, đáp án và câu đang xem được khôi phục từ IndexedDB. Nếu một lần đẩy bị lỗi mạng thoáng qua, bấm **Thử lại** để gửi lại; hàng đợi vẫn còn cho tới khi máy chủ xác nhận.
- Nếu cùng lượt được mở trên hai thiết bị/trình duyệt, máy chủ chỉ nhận đáp án có `clientSeq` mới hơn bản đã lưu (so sánh trên mọi thiết bị). Thiết bị đã mở từ trước nên tải lại trang để lấy mốc mới nhất trước khi chọn tiếp.
- Không xóa dữ liệu site trong trình duyệt khi đang có cảnh báo chưa lưu.

### 4.3. Khi hết giờ

- Đồng hồ do server quyết định; đổi giờ máy không kéo dài thời gian.
- Hết giờ, bài tự chuyển **Quá hạn** và chỉ chấm các đáp án đã lưu trước hạn.
- Đáp án gửi sau hạn bị từ chối. Nếu còn câu trong hàng đợi offline khi hết giờ, hệ thống báo **N câu chưa lưu trước khi hết giờ không được tính.**

### 4.4. Xem điểm

- Vào đề đã làm, chọn **Xem kết quả**.
- Chỉ xem được lượt của mình.
- Đáp án đúng chỉ hiện nếu đề cho phép và đề đã đóng (tính năng Should).

---

## 5. Xử lý sự cố

| Tình huống | Cách xử lý |
|---|---|
| Không đăng nhập được | Kiểm tra tên đăng nhập; liên hệ admin kiểm tra khóa/mật khẩu |
| Không thấy đề | Đề chưa mở, đã đóng, hết lượt hoặc bạn không thuộc lớp được gán |
| Không bấm được Làm bài | Đang có lượt dở → bấm **Làm tiếp**; hoặc đã hết lượt |
| Câu trả lời không lưu | Kiểm tra mạng; chờ biểu tượng **Đã lưu**; tải lại trang |
| Nộp bài báo lỗi | Có thể lượt đã hết hạn hoặc đã nộp ở tab khác; mở lại kết quả để xem điểm |
| Điểm bất thường | Kiểm tra luật chấm (đúng hết mới có điểm); liên hệ giáo viên, không tự sửa dữ liệu |
| Tài khoản bị khóa | Liên hệ admin |

---

## 6. Lưu ý an toàn

- Không chia sẻ mật khẩu; mỗi người một tài khoản.
- Không dùng tài khoản demo trên production cho việc thật.
- Không gửi đáp án đúng cho học viên trong lúc đề còn mở.
- Khi kiểm tra production, dọn dữ liệu thử ngay sau đó.
- Báo lỗ hổng theo [`SECURITY.md`](SECURITY.md), không đăng công khai.
