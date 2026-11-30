# Design: Sửa lưới danh sách câu và nút đánh dấu cần xem lại

- **Trạng thái:** chờ duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `refactor/shared-layout-and-tokens` (PR #20)

## 1. Vấn đề và bằng chứng

Trên `/attempts/e-1` (viewport 1000×700) đo được: `aside` rộng 240px, lưới `md:grid-cols-6` tạo cột 33.3px, nhưng nút có `min-w-[44px]`. Nút 1 `right=788`, nút 2 `left=785` → chồng 3px; `grid.scrollWidth=251` > `clientWidth=240` → thanh trượt ngang. Người dùng cũng báo thiếu nút để đánh dấu câu cần xem lại trên màn hình câu hỏi.

## 2. Mục tiêu

- Lưới 30 câu không tràn ngang, không chồng nút, vùng bấm tối thiểu 44×44px.
- Có nút bật/tắt trạng thái "cần xem lại" cho câu hiện tại, hiển thị được trong danh sách câu.

## 3. Không làm

- Không đổi dữ liệu attempt, chấm điểm, timer, snapshot hay K1-K8; flag chỉ là state mock cục bộ.
- Không thêm API, localStorage hay persistence.
- Không đổi cấu trúc `ResultTable`, màn hình locked hay route khác.
- Không merge PR #20.

## 4. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | Mở `aside` lên 320px, lưới `minmax(44px, 1fr)`, thêm nút flag trong `AttemptView` | Sửa đúng nguyên nhân (thiếu chỗ cho track tối thiểu), giữ 6 cột desktop. |
| B | Giảm còn 4 cột desktop trong 240px | Hết tràn nhưng 30 câu thành 8 hàng, dài hơn; không bằng A. |
| C | Chỉ ẩn thanh trượt bằng `overflow-hidden` | Giấu triệu chứng, nút vẫn chồng nhau; loại. |

## 5. Chi tiết

### 5.1. Lưới

`src/features/attempts/components/QuestionNavigator.tsx`: thay `grid grid-cols-5 gap-2 md:grid-cols-6` bằng
`grid grid-cols-[repeat(5,minmax(44px,1fr))] gap-2 md:grid-cols-[repeat(6,minmax(44px,1fr))]`.
`src/features/attempts/components/AttemptView.tsx`: `md:w-60` → `md:w-80` (320px). Giữ `min-h-[44px] min-w-[44px]` trên nút và bỏ được phần tràn.

### 5.2. Nút flag

`AttemptView.tsx`: đổi `const flagged = [4]` thành state `useState<number[]>([4])` và hàm `toggleFlag` thêm/bỏ `index` hiện tại. Thêm nút cạnh hai nút "Câu trước"/"Câu sau":

- Nhãn: `Cần xem lại` khi chưa flag, `Đã đánh dấu` khi đã flag.
- `aria-pressed={flagged.includes(index)}`, icon `⚑` đi kèm chữ (không dùng icon đơn lẻ).
- Dùng `secondaryButton` cộng class nổi bật khi active (viền/nền `--color-warning` nhạt), vẫn `min-h-[44px]`.
- `QuestionNavigator` đã có `flag` trong `aria-label` và dấu `⚑` trên nút số; không đổi props.

## 6. Kiểm chứng

- E2E mới: với viewport 1000×700, `aside` ≥ 320px, `grid.scrollWidth <= grid.clientWidth`, hai nút đầu không chồng (`btn1.left >= btn0.right`), và mỗi nút ≥ 44px.
- E2E: bấm nút flag → `aria-pressed=true`, nhãn đổi, nút số tương ứng có `⚑`; bấm lại → trở về.
- Chạy bộ check từ sạch, full output kèm `EXIT=` trong PR body #20. Không merge.
