# Mockup ứng dụng Trắc nghiệm (Figma Design)

**File Figma:** https://www.figma.com/design/WAj9m3ZxAJY8AewIoUc535/Exam-App---Mobile-Mockup?node-id=0-1

Tài liệu này mô tả các mockup được dựng theo `docs/SPEC.md` mục 10 (wireframe mobile-first), mở rộng sang desktop, kèm trạng thái lỗi/empty và màn hình đăng nhập.

## Phạm vi

Tổng 22 frame trên page `Exam App · Mobile`:

| Nhóm | Frame | Kích thước |
|---|---|---|
| Mobile (dựng qua Figma MCP) | `01 · Danh sách đề`, `02 · Làm bài`, `03 · Kết quả`, `04 · Ngân hàng câu hỏi`, `05 · Tạo đề` | 360×800 |
| Overlay mobile | `02b · Danh sách câu`, `02c · Xác nhận nộp bài` | 360×800 |
| Desktop học viên | `D1 · Danh sách đề`, `D2 · Làm bài + danh sách câu`, `D3 · Kết quả`, `D6 · Điểm có ngay, đáp án chờ mở` | 1440×900 |
| Desktop giáo viên | `D4 · Ngân hàng câu hỏi`, `D5 · Tạo đề` | 1440×900 |
| Đăng nhập | `L1 · Đăng nhập (desktop)`, `L2 · Đăng nhập (mobile)` | 1440×900 / 360×800 |
| Trạng thái/phụ | `S1`–`S7` (trong đó `S6` là 404, `S7` là đáp án chờ mở) | 360×800 |

Wireframe ASCII trong [`SPEC.md`](SPEC.md) mục 10 là bản trình duyệt, chờ mentor duyệt. File Figma ở đây là tài liệu trực quan **tùy chọn**, không thay thế wireframe.

## Trạng thái triển khai và khác biệt với web hiện tại

Code hiện tại là mock UI click-through dùng mock data, chưa phải sản phẩm hoàn chỉnh. PR #17 thêm ba bộ trang cho học viên, giáo viên và admin. PR #19 thêm CI, smoke test và hạ tầng deploy (`ea129ea`). Nhánh `refactor/shared-layout-and-tokens` gom `AppShell`, `ui.ts` và `DataTable` dùng chung. Chưa có authentication thật, `prisma/schema.prisma`, database, Server Action, engine chấm điểm hay đồng hồ do server; các mục đó nằm ở giai đoạn 2–4 trong [`HANDOVER.md`](HANDOVER.md).

Board Figma là thiết kế đầy đủ: 22 frame, mobile-first, kèm các trạng thái `S1`–`S7`. Code mới chỉ phủ luồng smoke/mock, nên nhiều trạng thái chỉ được biểu diễn một phần bằng query param: `?state=empty` và `?state=error` trên trang danh sách, `?state=offline`, `?state=expired`, `?state=near` trên trang làm bài và `?state=locked` trên trang kết quả. `S4` (mất mạng) chỉ là banner kèm nhãn "Chưa lưu"; chưa có hàng đợi offline hay ghi đáp án lên server. `S5` (hết giờ) chỉ là dialog mock; chưa có expiry do server. `S7` (đáp án chờ mở) chỉ là cờ `locked` truyền từ query param.

Ví dụ `D1`: frame có phụ đề "Hôm nay bạn có 2 đề đang mở...", panel bên phải `Kết quả gần đây` kèm điểm, hạn "Mở đến 17:00 hôm nay" và thời điểm nộp "Nộp 09:42". Web `/exams` (`src/app/(student)/exams/page.tsx`, `src/features/shared/components/ExamCard.tsx`) chỉ hiển thị thẻ đề, nhãn số lượt và luật chấm. Các trường mock `openAt`, `closeAt` và dữ liệu kết quả gần đây chưa được đưa vào thẻ.

Ví dụ `D2`: frame đưa đồng hồ, thanh tiến độ, huy hiệu `Sắp hết giờ`, navigator 30 nút và nút `Nộp bài` vào panel phải. Web (`AttemptHeader.tsx`, `QuestionNavigator.tsx`, `AttemptView.tsx`) giữ đồng hồ và điều khiển nộp bài trên header; navigator dùng lưới 5 cột trên mobile và 6 cột trên `md`; chưa có thanh tiến độ hay huy hiệu riêng. `Timer.tsx` đã có thông báo `sr-only` ở mốc 5 phút và 1 phút, nhưng đồng hồ vẫn chạy bằng client timer, không phải server.

Kiểu chữ: mockup quy định Lexend cho heading và Source Sans 3 cho body; web đã áp dụng qua token `--font-heading`/`--font-body` và Google Fonts `@import` runtime, với fallback system stack vì repo không kèm file font. Màu: mockup có 60 shade token ở dạng cặp `-100/-800` cho trạng thái; web chỉ định nghĩa tập con biến `var(--color-*)` trong `globals.css`. File `.tsx` không được chứa hex; mọi màu đi qua biến.

Màn hình admin có code (`AdminShell`, `UsersTable`) nhưng board Figma không có frame desktop tương ứng, nên không có cơ sở đối chiếu trực quan.

Refactor hiện tại cố tình dùng chung một layout và token class cho nút/bảng giữa các vai trò. Điều này chuẩn hóa một vài chuỗi class, ví dụ padding nút chính từ `px-3` sang `px-4` ở hai nút và một liên kết; đây là gom mã có chủ đích, không phải đổi design token.

Board Figma và [`SPEC.md`](SPEC.md) mục 10 vẫn là nguồn sự thật trực quan. Web sẽ tiến gần hơn ở các giai đoạn sau; tài liệu này không tuyên bố pixel parity.

## Ảnh mockup

Ảnh export từ Figma desktop, lưu trong `docs/mockups/`. Đây là bản đối chiếu trực quan với wireframe trong [`SPEC.md`](SPEC.md) mục 10.

### Mobile

| Frame | Ảnh |
|---|---|
| `01` Danh sách đề | ![01 danh sách đề](mockups/01-Danh-sach-e.png) |
| `02` Làm bài | ![02 làm bài](mockups/02-Lam-bai.png) |
| `02b` Danh sách câu | ![02b danh sách câu](mockups/02b-Danh-sach-cau.png) |
| `02c` Xác nhận nộp bài | ![02c xác nhận nộp bài](mockups/02c-Xac-nhan-nop-bai.png) |
| `03` Kết quả | ![03 kết quả](mockups/03-Ket-qua.png) |
| `04` Ngân hàng câu hỏi | ![04 ngân hàng câu hỏi](mockups/04-Ngan-hang-cau-hoi.png) |
| `05` Tạo đề | ![05 tạo đề](mockups/05-Tao-e.png) |
| `L2` Đăng nhập mobile | ![L2 đăng nhập](mockups/L2-ang-nhap-mobile.png) |

### Desktop

| Frame | Ảnh |
|---|---|
| `D1` Danh sách đề | ![D1 danh sách đề](mockups/D1-Danh-sach-e.png) |
| `D2` Làm bài | ![D2 làm bài](mockups/D2-Lam-bai.png) |
| `D3` Kết quả | ![D3 kết quả](mockups/D3-Ket-qua.png) |
| `D4` Ngân hàng câu hỏi | ![D4 ngân hàng câu hỏi](mockups/D4-Ngan-hang-cau-hoi.png) |
| `D5` Tạo đề | ![D5 tạo đề](mockups/D5-Tao-e.png) |
| `D6` Điểm có ngay | ![D6 điểm có ngay](mockups/D6-iem-co-ngay-ap-an-cho-mo.png) |
| `L1` Đăng nhập desktop | ![L1 đăng nhập](mockups/L1-ang-nhap-desktop.png) |

### Trạng thái

| Frame | Ảnh |
|---|---|
| `S1` Danh sách trống | ![S1 trống](mockups/S1-Danh-sach-e-trong.png) |
| `S2` Ngân hàng trống | ![S2 trống](mockups/S2-Ngan-hang-trong.png) |
| `S3` Lỗi tải | ![S3 lỗi tải](mockups/S3-Loi-tai-du-lieu.png) |
| `S4` Mất mạng | ![S4 mất mạng](mockups/S4-Mat-mang.png) |
| `S5` Hết giờ | ![S5 hết giờ](mockups/S5-Het-gio-lam-bai.png) |
| `S6` 404 | ![S6 404 không tìm thấy trang](mockups/S6-404-khong-tim-thay-trang.png) |
| `S7` Đáp án chờ mở | ![S7 đáp án chờ mở, có điểm 8/10](mockups/S7-ap-an-cho-mo.png) |

A-R1 và A-R9 đã xử lý: S6 dùng chung một nội dung "Không tìm thấy trang" cho mọi trường hợp (id lạ, bản ghi người khác, sai vai trò), không tiết lộ lý do; S7 hiện `8/10`. Nút "Xem lại bài làm" khi đáp án còn khóa chỉ hiện đáp án đã chọn, không hiện đúng/sai (FR-26).

#
### Khác biệt giữa review và code thực tế

- Review cuối của đợt đổi palette kết luận web "đã dùng token, không cần sửa `.tsx`". Thực tế `ExamTable.tsx`, `ExamCreateForm.tsx` và `QuestionDetail.tsx` vẫn dùng `text-white`, và nhiều component giữ `rounded-lg`/`rounded-xl` (8/12px) trong khi frame Figma sau plugin `apply-uiux` dùng 16/24px.Đã đổi các class đó sang token `--color-surface`, `rounded-2xl` và thêm `--shadow-card` để khớp hình dạng mockup; không đổi logic.
- Review cũng ghi frame Figma "chưa kiểm chứng"; thực tế người dùng đã chạy plugin và export, ảnh đối chiếu cho thấy palette tím, đã copy vào `docs/mockups/`.

## Color palette

![Student test color palette](mockups/Student-test-Color-palette.png)

---

## Hành vi chính

- **Điều hướng nhanh giữa các câu:** trên mobile mở bottom sheet từ nút lưới trên thanh làm bài; trên desktop là sidebar phải luôn hiển thị. Grid 30 nút 44×44, 4 trạng thái: đã trả lời (xanh đặc), đang xem (viền xanh + nền xanh nhạt), chưa trả lời (xám), đánh dấu (chấm cam).
- **Nộp bài:** nút Nộp bài mở dialog xác nhận, cảnh báo "Còn 2 câu chưa trả lời (Câu 7 và Câu 12)" với hai lựa chọn "Làm tiếp" / "Nộp bài". Theo SPEC, confirmation chỉ bắt buộc khi còn câu trống.
- **Điểm và đáp án đúng:** điểm hiện ngay sau khi nộp (FR-23). `D6` / `S7` minh họa đề chưa đóng nhưng điểm đã có; chỉ **đáp án đúng** bị khóa đến khi đề đóng và bật `allowReview` (FR-26, D-11, D-19). Trạng thái hiển thị: "Đã nộp · Điểm đã có · Chờ mở đáp án".
- **Trạng thái còn lại:** danh sách đề trống, ngân hàng trống, lỗi tải + Thử lại, mất mạng (SPEC §10.2: "Mất mạng — câu 3 chưa lưu. Đáp án đã chọn vẫn được giữ."), hết giờ tự nộp, 404 cho id lạ / bản ghi người khác / sai vai trò (D-15).
- **Offline × hết giờ (D-21):** `S4` hiện "2 câu chưa lưu trước khi hết giờ sẽ không được tính"; `S5` hiện "2 câu chưa lưu trước khi hết giờ không được tính." K2 thắng K4: đáp án chọn lúc offline nhưng đẩy lên sau `expiresAt` không được tính.

## Design tokens

Bảng màu mới theo design doc [`2026-11-30-uiux-design-system-refresh-design.md`](superpowers/specs/2026-11-30-uiux-design-system-refresh-design.md) mục 6, lấy từ gợi ý UI/UX Pro Max (Claymorphism, palette tím). Web đã áp dụng qua bốn lớp `--raw-* → --primitive-* → --semantic-* → --color-*` trong `src/app/globals.css`.

| Token web hiện tại | Giá trị cũ | Giá trị mới | Ghi chú |
|---|---|---|---|
| `--color-primary` | `#2563EB` | `#7C3AED` | violet-600 từ UI/UX Pro Max |
| `--color-primary-hover` | `#1D4ED8` | `#6D28D9` | violet-700, đậm hơn khi hover |
| `--color-primary-soft` | `#EFF6FF` | `#F5F3FF` | violet-50 |
| `--color-secondary` | `#475569` | `#8B5CF6` | violet-500, chỉ dùng trên shape (xem ghi chú dưới bảng) |
| `--color-accent` | `#D97706` | `#059669` | accent xanh lá từ tool |
| `--color-success` | `#15803D` | `#047857` | tách AA: accent/fill giữ `#059669`, chữ và badge trắng trên success dùng `#047857` (5.48:1) |
| `--color-error` | `#B91C1C` | `#DC2626` | destructive từ tool |
| `--color-warning` | `#B45309` | `#B45309` | giữ để đảm bảo tương phản trên nền nhạt |
| `--color-background` / `--color-neutral-50` | `#F8FAFC` | `#FAF5FF` | nền violet-50 |
| `--color-surface` / `--color-neutral-0` | `#FFFFFF` | `#FFFFFF` | giữ |
| `--color-border` / `--color-neutral-200` | `#E2E8F0` | `#EFE7FC` | border violet-100 |
| `--color-neutral-600` | `#475569` | `#475569` | muted foreground từ tool |
| `--color-neutral-900` | `#0F172A` | `#0F172A` | foreground từ tool |

Màu phái sinh ngoài bảng: option được chọn `#DBEAFE` hoặc `#EFF6FF` → `#EDE9FE` (violet-100), chữ option `#1E40AF` → `#5B21B6` (violet-800). Hex chỉ nằm ở lớp `--raw-*` trong `globals.css` và trong mã plugin local; file `.tsx` không chứa hex.

Phán quyết với `#475569`: giữ nguyên trên node `TEXT` để đạt tương phản 4.5:1; chỉ shape lấy `#8B5CF6` làm secondary.

Web: `--color-secondary` chỉ dùng cho nền/shape, không dùng cho chữ thường (4.23:1 không đạt AA).

**Trạng thái Figma:** người dùng đã chạy plugin `apply-uiux` (`figma-plugin/apply-uiux/`) trong Figma desktop và export ảnh ngày 2026-11-30; các frame mockup giờ dùng palette mới. 22 ảnh trùng tên đã được copy sang `docs/mockups/` và đối chiếu trực quan (ví dụ `D1` có nền `#faf5ff`, nút chính `#7c3aed`). Bốn ảnh stale (`D6-Ket-qua-chua-cong-bo`, `S6-404-khong-co-quyen`, `S6-Khong-co-quyen`, `S7-Ket-qua-chua-cong-bo`) không được copy vì `MOCKUPS.md` không tham chiếu. Figma MCP vẫn hết quota Starter nhưng không còn cần cho lần đổi này.

**Hiệu ứng bóng 2 lớp Claymorphism** (design doc mục 8) chưa áp dụng: đã dời sang nhánh theo dõi `refactor/figma-claymorphism-effects` vì chưa có giá trị màu và bán kính cụ thể.

Typography theo board: Heading Lexend (Display 44/56, H1 24/32, H2 18/26, H3 16/24); Body Source Sans 3 (14/22, 13/20, 12/18, 11/16). Web tải font qua Google Fonts `@import` runtime trong `globals.css`, không thêm file font và không dùng `next/font`; nếu font không tải, token giữ fallback `system-ui`.

Ánh xạ trạng thái:

| Thành phần | Mặc định | Đang chọn / hover | Phản hồi |
|---|---|---|---|
| Đáp án | trắng, chữ neutral-900, viền neutral-500 | nền primary-100, chữ primary-800, viền primary-600 | đúng: success-100/800; sai: error-100/800; chưa trả lời: warning-100/900 |
| Nút chính | primary-600, chữ trắng | primary-700 | primary-800 khi nhấn |
| Nút phụ | secondary-50, chữ secondary-800, viền secondary-600 | secondary-100 | secondary-200 khi nhấn |
| Thanh tiến độ | track primary-100 | fill primary-600 | nhãn neutral-900 đặt ngoài thanh |
| Thông báo | — | — | hoàn tất: success-700/chữ trắng; lỗi: error-700/chữ trắng |
| Focus | viền 2 px primary-600, đệm trắng 2 px | — | — |

Giữ đáp án đã chọn màu xanh; dùng xanh lá/đỏ chỉ sau khi nộp, và luôn kèm chữ hoặc icon, không dùng màu đơn thuần.

D5 hiển thị gợi ý giới hạn trên ngay trên nhãn trường (thời gian, số lượt, số câu). Đề không được chọn nhiều câu hơn số câu đang có trong ngân hàng. Giá trị cụ thể là nguồn duy nhất tại [`REQUIREMENTS.md`](REQUIREMENTS.md) mục 5; server validate, mockup chỉ nhắc người dùng, không tự định nghĩa lại giới hạn.

17 paint styles, 14 text styles và 1 effect style được tạo trong file. Do chế độ `documentAccess: dynamic-page` của plugin, các node dùng **giá trị thuộc tính trực tiếp** (`fills`, `strokes`, `fontName`, `effects`) thay vì liên kết style; style vẫn có sẵn trong file để dùng lại.

## Khả năng tiếp cận (theo SPEC §10)

- Vùng bấm tối thiểu 44×44 px; radio/checkbox giữ ngữ nghĩa gốc.
- Không cuộn ngang ở 360 px; thao tác bằng bàn phím đầy đủ.
- Đồng hồ dùng `aria-live="polite"`, chỉ đọc khi còn 5 phút và 1 phút.
- Trạng thái "Đã lưu"/"Chưa lưu" có cả màu và chữ, không chỉ dựa vào màu.

## Tái tạo mockup

File Figma là tham khảo trực quan; người clone repo **không thể tự dựng lại** các frame từ repo vì plugin được giữ ngoài git (`.gitignore` chứa `/figma-plugin/`). Plugin này chỉ tồn tại trên máy tác giả, không phải artifact của dự án.

Nếu cần chỉnh sửa, làm trực tiếp trong file Figma được link ở đầu tài liệu. Không coi plugin local là nguồn thiết kế; nguồn để duyệt vẫn là wireframe trong `SPEC.md` mục 10.

**Lưu ý:** tài khoản Figma Starter có hạn mức 20 lượt gọi MCP/tháng và đã hết quota trong phiên làm việc; `figma-unlimited-mcp` chỉ hỗ trợ FigJam (`editorType: ["figjam"]`), không thay thế được việc dựng frame Design.
