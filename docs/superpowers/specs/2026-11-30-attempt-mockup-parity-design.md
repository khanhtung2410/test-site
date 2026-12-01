# Design: Khớp trang làm bài với mockup D2/D3 và E2E đa viewport

- **Trạng thái:** chờ duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `refactor/shared-layout-and-tokens` (PR #20)
- **Bằng chứng:** ảnh `docs/mockups/D2-Lam-bai.png`, `D3-Ket-qua.png` (1440×900) so với ảnh chụp web thực tế cùng kích thước và Pixel 7 (412×839 theo `devices['Pixel 7']`).

## 1. Khác biệt đã quan sát

Desktop 1440×900:
- Mockup có thẻ "THỜI GIAN CÒN LẠI" trong sidebar kèm `00:42:13`, nhãn "Sắp hết giờ", `3/30 đã trả lời` và thanh tiến độ; web hiện chỉ có timer nhỏ trên header.
- Mockup có nút "Nộp bài" màu primary ở cuối sidebar; web chỉ có nút này trên header. Người dùng yêu cầu **bỏ nút "Lưu & thoát"** trên header web (giữ nút Quay lại và Nộp bài).
- Nút số câu trong mockup bo góc nhỏ (~8px); web hiện bo `rounded-2xl` (24px) theo đợt chỉnh hình dạng trước đó.
- Mockup có dòng phụ "Nhấn số để chuyển nhanh giữa các câu" và bộ đếm `3/30` trong đầu sidebar; web chỉ có tiêu đề "Danh sách câu".
- Font mockup là Lexend/Source Sans 3; web dùng system stack (giữ nguyên, không đổi ở đợt này).

Mobile Pixel 7: web mở danh sách câu bằng nút "Câu" trên header (bottom sheet); mockup mobile cũng dùng bottom sheet — giữ nguyên cơ chế này.

## 2. Mục tiêu

- Sidebar desktop có timer card, tiến độ, bộ đếm đã trả lời, dòng hướng dẫn và nút "Nộp bài".
- Nút số câu bo ~8px nhưng vẫn giữ lưới `minmax(44px, 1fr)` nên không tràn/chồng.
- E2E chạy ở 2 viewport: desktop 1440×900 và Pixel 7 412×839 (theo `devices['Pixel 7']`).

## 3. Không làm

- Không đổi font (không có file font trong repo).
- Không đổi logic chấm điểm, timer, expiry, snapshot hay K1-K8; timer card chỉ hiển thị dữ liệu mock hiện có.
- Không merge PR #20.

## 4. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | Thêm `TimerCard` trong sidebar, giữ `Timer` trên header, thêm nút Nộp bài sidebar, đổi radius nút câu, thêm 2 project E2E | Khớp mockup, không đụng logic. |
| B | Dời timer từ header vào sidebar | Gần mockup hơn nhưng sửa `AttemptHeader` và có thể ảnh hưởng test cũ. |
| C | Chỉ thêm project E2E | Không giải quyết khác biệt thị giác. |

Chọn A: thêm thay vì dời để giữ nguyên hành vi đã kiểm chứng.

## 5. Chi tiết

### 5.1. Sidebar

Trong `AttemptView.tsx`, trước `QuestionNavigator` trong `<aside>`:
- Thẻ timer: tiêu đề "THỜI GIAN CÒN LẠI", dùng `Timer` hiện có, nhãn "Sắp hết giờ" khi `view === 'near'`, dòng `${answered.length}/${questions.length} đã trả lời`, thanh tiến độ `width: (answered.length / questions.length) * 100%` với `--color-primary`.
- Tiêu đề danh sách câu kèm bộ đếm `answered.length/questions.length` và dòng "Nhấn số để chuyển nhanh giữa các câu".
- Sau lưới, nút "Nộp bài" dùng `primaryButton` gọi cùng handler `onSubmit` với nút trên header.

### 5.2. Bo góc nút câu

`QuestionNavigator.tsx`: đổi `rounded-2xl` trên các nút số thành `rounded-lg` (8px). Giữ `min-h/min-w-[44px]`, `border-2` trạng thái đang làm, màu cờ warning, và lưới `minmax(44px, 1fr)`.

### 5.3. E2E

`playwright.config.ts`: thêm project `pixel7` dùng `devices['Pixel 7']` và đổi project `chromium` thành viewport `1440×900` (hoặc thêm project `desktop`). Mọi test hiện có sẽ chạy ở cả hai viewport; nếu test nào giả định desktop, dùng `test.skip` có điều kiện kèm lý do thay vì bỏ project.

## 6. Kiểm chứng

- E2E desktop: sidebar có timer card, nút Nộp bài, bộ đếm; nút câu `borderRadius = 8px`; lưới vẫn không tràn.
- E2E Pixel 7: trang làm bài không tràn ngang, nút "Câu" mở/đóng bottom sheet, danh sách 30 câu hiện đủ.
- Bộ check từ sạch với full output + `EXIT=`; không merge.
