# HIỆU NĂNG VÀ TRẢI NGHIỆM

> **Trạng thái:** Mục tiêu cho Mốc 1. Đã đo `/login` trong CI; smoke production trên màn làm bài đã có script, chờ secret Vercel/DB và run thật.
> **Ngày:** 2026-11-26 (cập nhật 2026-12-07)
> **Quy tắc:** Mọi con số hiệu năng chỉ ghi ở file này. Tài liệu khác và PR chỉ link tới đây, không chép lại.

---

## 1. Mục tiêu

| Mã | Chỉ số | Ngưỡng | Cách đo |
|---|---|---|---|
| PERF-01 | Lighthouse mobile Performance — màn làm bài | ≥ 85 | Lighthouse mobile, production, median 3 lần; CI đo `/login`, deploy smoke đo `/attempts/<id>` |
| PERF-02 | Lighthouse mobile Accessibility — màn làm bài | ≥ 90 | Lighthouse CI + axe, 0 lỗi serious/critical; deploy smoke đo `/attempts/<id>` |
| PERF-03 | Cumulative Layout Shift (CLS) — mọi màn chính | ≤ 0,1 | Lighthouse CI; deploy smoke đo `/attempts/<id>` |
| PERF-04 | p95 lưu đáp án trên 4G | ≤ 500 ms | Đo trong E2E/APM; ghi rõ môi trường |
| PERF-05 | Cuộn ngang ở 360 px | 0 màn | Playwright viewport 360 × 800 |
| PERF-06 | Làm bài bằng bàn phím | Hoàn thành 100% | E2E chỉ dùng Tab/Enter/Space |

PERF-04 là giả định A-02 trong [`SPEC.md`](SPEC.md) mục 12; PERF-01 đến PERF-03 là mục tiêu thiết kế, không phải giả định A-01, A-03 hay A-04. Nếu đổi, cập nhật tại đây trước.

---

## 2. Phạm vi đo

Năm màn chính theo [`SPEC.md`](SPEC.md) mục 10 và [`REQUIREMENTS.md`](REQUIREMENTS.md) mục 3.1:

1. `/exams` (danh sách đề của học viên)
2. `/attempts/[attemptId]` (màn làm bài)
3. `/exams/[examId]/results` (kết quả)
4. `/teacher/questions` (ngân hàng câu hỏi)
5. `/teacher/exams` (tạo đề)

Đăng nhập `/login` là màn bổ sung, không nằm trong năm màn chính; vẫn đo nếu phát sinh nghi ngờ hiệu năng. Màn làm bài là quan trọng nhất: học viên chủ yếu dùng điện thoại, mạng có thể chậm.

---

## 3. Cách đo

### 3.1. Lighthouse CI

- Chạy trên production build (`next build && next start`), không chạy dev server.
- Cấu hình mobile mặc định của Lighthouse (Moto G Power, 4G throttle).
- Mỗi URL chạy 3 lần, lấy median; lưu artifact JSON, không commit vào repo.
- Assert theo PERF-01, PERF-02 và PERF-03 trong bảng mục 1.
- Chạy trong job `lighthouse` của CI sau khi `build` xanh.

Hiện CI đo `/login` (màn bổ sung, static) vì các màn chính cần đăng nhập và seed dữ liệu. Lighthouse CI dùng `aggregationMethod: "median"` cho cả ba assertion. Riêng `categories:performance` đang ở mức `warn` trên `/login`: PERF-01 (≥ 85) là mục tiêu cho màn làm bài và chưa được đo, nên không chặn CI bằng ngưỡng của màn khác. Accessibility và CLS là `error`.

Lệnh dự kiến:

```bash
npm run build
npm run start &
npx lhci autorun --collect.url=http://127.0.0.1:3000/login
```

### 3.2. Đo thủ công khi cần điều tra

- Dùng Chrome DevTools, CPU throttle 4x, network Slow 4G.
- Ghi lại: URL, thời điểm, commit, môi trường, ảnh chụp hoặc JSON.
- Không dùng số đo trên máy cá nhân để tuyên bố đạt; chỉ dùng để tìm nguyên nhân.

### 3.3. Smoke production trên màn làm bài

`deploy.yml` chạy sau khi deploy thành công trên `main` HEAD:

- Seed tạm một giáo viên, một học viên, một đề và một lượt làm `IN_PROGRESS` trong DB production bằng `e2e/helpers/attempt-fixture.ts`.
- Đăng nhập thật qua `/login` bằng tài khoản học viên tạm (không dùng tài khoản người thật).
- Chạy Lighthouse mobile trên `/attempts/<id>` 3 lần, lấy median; assert PERF-01 đến PERF-03.
- Xoá dữ liệu tạm trong `finally` và trong bước `if: always()`; artifact `production-smoke` lưu report 7 ngày.

Script: `scripts/smoke-perf.ts`, `scripts/smoke-cleanup.ts`. Không chạy trên PR/preview. Không ghi mật khẩu, cookie hay đáp án vào log.

---

## 4. Ngân sách kỹ thuật

| Hạng mục | Ngân sách | Lý do |
|---|---|---|
| JavaScript của màn làm bài | ≤ 200 KB gzip | Điện thoại phổ thông, mạng trường học |
| Font | ≤ 2 họ, preload font chính | Tránh nhấp nháy và tải nặng; hiện chưa preload, xem ghi chú dưới bảng |
| Ảnh | Không có ảnh trong MVP | Câu hỏi chỉ text |
| Thư viện UI | 0 thư viện lớn | Tailwind + HTML gốc |
| Request khi đang làm bài | Chỉ request lưu đáp án và đồng bộ giờ | Không polling, không prefetch nội dung đề khác |

Ngân sách là mục tiêu thiết kế, không phải số đo. Khi vượt, ghi lý do và cách xử lý trong PR.

Font hiện tải qua Google Fonts `@import` runtime trong `globals.css` (Lexend + Source Sans 3, `display=swap`) và chưa preload, nên ngân sách preload chưa đạt. Lý do: repo không kèm file font, plan chọn `@import` để build/CI không phụ thuộc network. Cách xử lý: chấp nhận FOUT có kiểm soát ở giai đoạn mock UI; khi thêm CSP phải cho phép `style-src https://fonts.googleapis.com` và `font-src https://fonts.gstatic.com`; nếu cần bỏ FOUT, chuyển sang self-host hoặc `display=optional` ở PR riêng.

---

## 5. Quy tắc tránh hồi quy

- Màn làm bài không thêm client component lớn nếu không cần.
- Không dùng `useEffect` để tải dữ liệu đã có thể render ở server.
- Đồng hồ dùng một `setInterval` 1 giây, dọn dẹp khi unmount.
- Không render lại toàn bộ danh sách câu khi một đáp án đổi; tách component theo câu.
- Trạng thái lưu đáp án dùng optimistic UI, không chặn thao tác chọn.
- Không đặt `aria-live` trên đồng hồ mỗi giây.
- Không dùng layout shift do ảnh/font; đặt kích thước cố định.

---

## 6. Chính sách lưu báo cáo

- Báo cáo Lighthouse không commit vào repo.
- Chỉ lưu artifact của lần đo mới nhất trong CI; link trong PR.
- Nếu cần baseline, lưu một bộ tối thiểu trong `docs/lighthouse/` dạng `.json.gz` và ghi ngày đo.
- Số trong tài liệu này phải khớp với artifact gần nhất; nếu lệch, sửa tài liệu trước khi merge.

---

## 7. Trạng thái hiện tại

| Hạng mục | Trạng thái |
|---|---|
| Lighthouse CI | Đã cấu hình job `lighthouse`; có artifact cho `/login` (xem bảng dưới) |
| Smoke production màn làm bài | Đã có script + bước trong `deploy.yml`; chưa có run production (chờ secret Vercel/DB) |
| Đo màn làm bài | Chưa có run production |
| Đo 360 px | Chưa có |
| Đo bàn phím | Chưa có |
| p95 lưu đáp án | Chưa có |

Khi có kết quả, thêm bảng "Kết quả đo" bên dưới với ngày, commit, môi trường và median. Không ghi "đạt" nếu chưa có artifact.

### Kết quả đo `/login` (smoke)

| Ngày | Commit | Môi trường | Median Performance | Median Accessibility | Median CLS |
|---|---|---|---|---|---|
| 2026-12-07 | 5034be1 | GitHub Actions ubuntu-latest, mobile simulate, 3 lần | 0,82 | 1,00 | 0,00 |
| 2026-12-07 | 950b800 | GitHub Actions ubuntu-latest, mobile simulate, 3 lần | 0,99 | 1,00 | 0,00 |

Đây là `/login` (màn bổ sung), không phải PERF-01 đến PERF-03 cho màn làm bài; chưa kết luận đạt PERF-01 đến PERF-03. Hai lần đo cùng ngày lệch nhau (0,82 so với 0,99) cho thấy performance `/login` dao động mạnh trên runner dùng chung, nên `categories:performance` để mức `warn` thay vì chặn CI.

### Kết quả đo production (màn làm bài)

| Ngày | Commit | Môi trường | Median Performance | Median Accessibility | Median CLS | Run |
|---|---|---|---|---|---|---|
| Chưa có | - | - | - | - | - | - |

Chưa có run deploy production; không ghi "đạt" cho PERF-01 đến PERF-03. Khi có run, điền số và link run tại đây.
