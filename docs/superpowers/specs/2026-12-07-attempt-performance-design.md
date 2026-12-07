# Tối ưu LCP màn làm bài để đạt ngưỡng smoke

- **Ngày:** 2026-12-07
- **Trạng thái:** chờ duyệt thiết kế
- **Người quyết định:** chủ dự án chọn hướng "trim bundle + isolate LCP"
- **Liên quan:** `docs/PERFORMANCE.md` (nguồn số đo duy nhất), `docs/SPEC.md` mục A-04, `AGENTS.md` K1–K8
- **Điều kiện đạt:** production smoke trong deploy workflow là bằng chứng cuối cùng. Local smoke chỉ là pre-check; không được ghi "đạt/pass" từ local (xem `docs/PERFORMANCE.md` mục 3.2).

## 1. Mục tiêu

Sau khi self-host font, màn `/attempts/:id` vẫn chưa đạt ngưỡng smoke production (số đo và ngưỡng nằm trong `docs/PERFORMANCE.md`). Mục tiêu của thay đổi này là giảm chi phí hydrate và tách phần tiêu đề khỏi cây client để LCP của màn làm bài được vẽ sớm hơn, đủ đạt ngưỡng mà không đổi hành vi làm bài.

## 2. Vì sao

- `AttemptView` là một client component lớn, render toàn bộ màn: header, tiêu đề đề, câu hỏi, navigator, dialog, timer.
- Baseline trong `docs/PERFORMANCE.md` ghi LCP element là `<h1>` tiêu đề đề; trace cho thấy nó được vẽ sớm, còn Lighthouse simulate phóng đại do scale task hydrate. Vì vậy tách `<h1>` khỏi cây client là đòn đúng để thử trước.
- Lighthouse báo một phần JS không dùng và JS legacy trong chunk chính. Dialog chỉ xuất hiện khi mở nhưng vẫn nằm trong bundle/hydrate ban đầu.
- Font đã self-host; không đổi font, không đổi giao diện.

## 3. Phạm vi

### Mục tiêu

- Tách `<h1>` tiêu đề đề khỏi cây client của `AttemptView` bằng một server component nhỏ, truyền vào như một React node.
- Chuyển `SubmitDialog` và `ModalDialog` sang lazy-load; chỉ tải khi thực sự mở.
- Thêm `browserslist` hiện đại đúng cam kết A-04 để giảm JS legacy, nếu build chứng minh có tác dụng.
- Giữ nguyên hành vi lưu đáp án, đồng hồ, nộp bài, offline, điều hướng và a11y.
- Đo lại smoke production; chỉ coi là đạt khi median đạt ngưỡng trong `docs/PERFORMANCE.md`.

### Không làm trong phạm vi này

- Không hạ ngưỡng smoke.
- Không đổi font, không chuyển sang system font cho màn làm bài.
- Không refactor toàn bộ màn thành static shell + nhiều island (đó là phương án 2, chỉ làm nếu phương án này không đủ).
- Không đổi API, DTO, scoring, clock, offline queue hay quyền.
- Không thêm dependency mới.

### Anti-goals

- Làm xanh smoke bằng cách đo ở chế độ khác hoặc bỏ bớt kiểm tra.
- Biến màn làm bài thành client-only hoặc mất nội dung khi JS chưa tải.
- Tăng CLS hoặc làm navigator/dialog không còn truy cập được bằng bàn phím.

## 4. Hiện trạng

- `src/app/(student)/attempts/[attemptId]/page.tsx` là server component, gọi `getStudentAttempt` rồi render `AttemptView`.
- `AttemptView` (`'use client'`) giữ state `index`, `answers`, `savedByQuestion`, `serverNow`, `navOpen`, `submitOpen`, `terminalMessage`; render `AttemptHeader`, câu hỏi, `QuestionNavigator`, `SubmitDialog`, `ModalDialog`, timer.
- `AttemptHeader` nhận `examTitle: string` và render `<h1>{title}</h1>`.
- `SubmitDialog` import tĩnh `ModalDialog`; `ModalDialog` cũng được dùng trực tiếp cho trạng thái hết giờ.
- `package.json` chưa có `browserslist`; Next dùng mặc định và Lighthouse còn báo JS legacy.

## 5. Phương án

| Phương án | Cách làm | Đánh đổi |
|---|---|---|
| A. Trim bundle + isolate LCP (chọn) | Tách h1 thành server node; lazy-load dialog; thêm browserslist hiện đại | Vừa phải, ít rủi ro hành vi; có thể chưa đủ nếu chi phí hydrate ở chỗ khác còn lớn |
| B. Static shell + island | Server render header và câu hỏi hiện tại; chỉ hydrate phần điều khiển | Tiềm năng giảm LCP mạnh nhất nhưng refactor state `index`/`answers`, rủi ro K2/K4 cao |
| C. Chỉ đổi LCP | Đưa h1 ra ngoài cây client, dùng system font cho header | Ít code nhưng lệch thiết kế chữ và có thể chỉ cải thiện một phần |

Chọn A. B và C bị loại khỏi phạm vi lần này vì A cân bằng giữa hiệu quả và rủi ro; nếu A không đủ, mở PR/branch riêng cho B.

## 6. Thiết kế chi tiết

### 6.1. Tách tiêu đề khỏi cây client

- Thêm server component `src/features/attempts/components/AttemptTitle.tsx` (không có `'use client'`):
  - Nhận `title: string`.
  - Render đúng `<h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>` như hiện tại.
- `AttemptPage` render:
  - `const title = <AttemptTitle title={attempt.examTitle} />;`
  - `<AttemptView attempt={attempt} questions={questions} title={title} />`
- `AttemptView` nhận thêm prop `title: ReactNode`, bỏ việc tự lấy `attempt.examTitle` cho header.
- `AttemptHeader` nhận `title: ReactNode` thay cho `examTitle: string`; render `{title}`.
- Không đổi class, thứ tự DOM hay semantic; E2E `getByText(examTitle)` và computed font vẫn phải pass.

### 6.2. Lazy-load dialog

- Trong `AttemptView`, dùng `next/dynamic` cho `SubmitDialog`:
  `dynamic(() => import('./SubmitDialog').then((m) => m.SubmitDialog), { ssr: false, loading: () => null })`.
- Giữ `ModalDialog` eager cho nhánh `terminalMessage`. Đây là nơi duy nhất hiển thị thông báo D-21 "hết giờ / N câu chưa lưu không được tính" và nút "Xem kết quả"; lazy-load nó có thể làm mất thông báo và chặn điều hướng khi chunk chậm hoặc lỗi. `SubmitDialog` vẫn import `ModalDialog` tĩnh, nên `ModalDialog` tiếp tục nằm trong bundle ban đầu; phần tách ra chỉ là code riêng của `SubmitDialog`.
- Giữ `QuestionNavigator` eager vì nó hiển thị ngay trên desktop và cần cho điều hướng bàn phím/a11y; lazy-load nó sẽ tạo khoảng trống/CLS.
- Khi chunk `SubmitDialog` đang tải, không render gì; sau khi tải xong, dialog mở. Không thêm spinner để tránh thay đổi giao diện; nếu độ trễ gây khó chịu, có thể prefetch bằng `import()` khi người dùng focus/pointer-enter nút "Nộp bài" ở một PR sau.
- Không đổi focus trap, `aria-modal`, `aria-labelledby`, `Escape` hay hành vi nộp bài.

### 6.3. Browserslist

- Thêm vào `package.json` danh sách theo đúng A-04, không dùng mốc 111 của tài liệu Next:
  ```json
  "browserslist": [
    "last 2 Chrome versions",
    "last 2 Edge versions",
    "last 2 Firefox versions",
    "last 2 Safari versions",
    "ios_saf 16"
  ]
  ```
- Lý do: A-04 cam kết 2 phiên bản mới nhất của Chrome/Edge/Firefox/Safari và iOS Safari 16+; `ios_saf 16` bao gồm 16.0–16.3, không chỉ 16.4.
- Sau khi build, kiểm tra audit `legacy-javascript`/`unused-javascript`. Nếu không giảm hoặc build lỗi, bỏ thay đổi này và ghi lại trong PR; không giữ cấu hình không có tác dụng.

### 6.4. Không đổi

- K1: DTO/không lộ đáp án đúng; không thêm dữ liệu vào RSC.
- K2: clock vẫn do server quyết định; không dùng đồng hồ client.
- K3: trạng thái attempt, idempotency, transaction giữ nguyên.
- K4: lưu từng lựa chọn, `upsert`, hàng đợi IndexedDB giữ nguyên.
- K5–K8: snapshot, shuffle, scoring, authorization giữ nguyên.
- A11y: heading, nav, dialog, focus, keyboard giữ nguyên.

## 7. Kiểm chứng

- Unit/component:
  - Cập nhật `src/features/attempts/components/AttemptView.test.tsx` để truyền `title` node và xác nhận tiêu đề vẫn hiển thị.
  - Các test hiện có về chọn đáp án, nộp bài, hết giờ, offline phải pass.
- E2E:
  - `e2e/shared-layout.spec.ts` (computed font family) pass.
  - Các spec attempt hiện có (keyboard, offline, a11y) pass; chạy `npm run test:e2e`.
- Build/check:
  - `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`.
  - `npm test` song song có thể còn lỗi isolation pre-existing; ghi rõ và chạy serial nếu cần, không che giấu.
- Hiệu năng:
  - Trước khi sửa: ghi baseline (median, LCP element) vào `docs/PERFORMANCE.md` nếu chưa có; không ghi số ở tài liệu khác.
  - Build production, chạy smoke local 3 lần như **pre-check**; ghi số vào `docs/PERFORMANCE.md` và nói rõ đây chưa phải bằng chứng đạt.
  - Điều kiện đạt cuối cùng: production smoke trong deploy workflow xanh, số liệu và run link trong `docs/PERFORMANCE.md`.
  - Nếu pre-check chưa đạt, không tuyên bố thành công; ghi lại và quyết định mở hướng B trước khi deploy.

## 8. Rủi ro và giảm thiểu

| Rủi ro | Giảm thiểu |
|---|---|
| Dialog xuất hiện trễ sau khi bấm | Chỉ lazy-load `SubmitDialog`; `ModalDialog` của thông báo hết giờ vẫn eager; test E2E vẫn chờ dialog |
| Server node truyền qua client boundary bị lỗi serialize | Dùng đúng pattern RSC `children`/prop; test build và E2E |
| Browserslist làm mất hỗ trợ trình duyệt cũ | Encode đúng A-04; ghi rõ trong PR; nếu audit không giảm thì bỏ |
| LCP element thực tế không phải `<h1>` sau khi đo lại | Ghi baseline trước/sau; nếu LCP là phần khác trong cây client, dừng và chuyển phương án B |
| Không đủ ngưỡng | Đo lại; nếu thiếu, dừng và chuyển phương án B, không hạ ngưỡng |

## 9. Việc để builder quyết

- Có prefetch dialog khi hover/focus ngay trong PR này hay để sau.
- Có thêm test riêng cho việc `AttemptTitle` là server component (kiểm tra không có `'use client'`) hay chỉ dựa vào build/E2E.
- Cách chia commit/PR nếu thay đổi này đi cùng PR smoke hiện tại.
