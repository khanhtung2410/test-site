# HIỆU NĂNG VÀ TRẢI NGHIỆM

> **Trạng thái:** Mục tiêu cho Mốc 1. Đã đo `/login` trong CI; smoke production trên màn làm bài đã chạy xanh sau deploy `main` (bảng ở mục 7).
> **Ngày:** 2026-11-26 (cập nhật 2026-12-08)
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

Phiên bản Lighthouse dùng cho gate production: **13.7.0** (ghim exact `lighthouse@13.7.0` trong `scripts/smoke-perf.ts`). Job `lighthouse` của CI vẫn chạy `@lhci/cli` (Lighthouse 12.x) trên `/login` và chỉ là `warn`; phát biểu "gate dùng LH 13" chỉ đúng cho smoke production. Ngưỡng giữ nguyên như PERF-01 đến PERF-03. Lý do đổi và bằng chứng ở mục 3.6, cách tái lập ở mục 3.7.

### 3.4. Điều tra pre-check local (2026-12-07)

Nguồn số liệu: `.superpowers/sdd/2026-12-07-attempt-performance/smoke-optimized/report-*.json` và `smoke-base/report-*.json` (Lighthouse mobile simulate, 3 lần). Đây là pre-check local, không phải bằng chứng đạt.

| Bản build | Perf từng lần | LCP từng lần (s) | TBT từng lần (ms) | CLS | Accessibility | benchmarkIndex từng lần |
|---|---|---:|---:|---:|---:|---:|
| Base 14858b2 | 0,79 / 0,69 / 0,82 | 3,83 / 3,96 / 3,75 | 385 / 718 / 306 | 0,00 | 1,00 | 1391 / 1087 / 1739,5 |
| A 74fb37c | 0,67 / 0,79 / 0,67 | 4,22 / 3,83 / 4,04 | 716 / 368 / 806 | 0,00 | 1,00 | 727 / 1519 / 1420 |

Quan sát (run xấu nhất bản A, perf 0,67):
- LCP element: `h1` tiêu đề đề thi (`main > header > div > h1`), LCP khoảng 4,22 s.
- Server response time (TTFB tài liệu gốc, theo Lighthouse) khoảng 49 ms; đây không phải thời gian đến khi h1/LCP xuất hiện. Cần probe stream (`curl -w time_starttransfer/time_total`) để biết DB/render stream có trễ không.
- Main thread: Script Evaluation khoảng 1507 ms, Other khoảng 1257 ms, Style & Layout khoảng 778 ms, Parse HTML & CSS khoảng 224 ms; tổng khoảng 3918 ms.
- Bootup tổng khoảng 1549 ms; chunk `/_next/static/chunks/01t2i9pe5vz2-.js` khoảng 1085 ms scripting (transfer 72,2 KB, resource 229,3 KB), `0ii5m_tplvppr.js` khoảng 154 ms (37,4 KB / 137,6 KB), `0wj0noag-9_fs.js` khoảng 135 ms (4,0 KB / 14,3 KB). Document bootup lớn nhưng scripting riêng của document nhỏ (~56 ms); phần lớn là evaluate chunks.
- Transfer tổng (Document+CSS+JS+Font): khoảng 361 KB; JS khoảng 157,1 KB; Fonts khoảng 188,9 KB (6 file woff2); HTML+CSS khoảng 15,0 KB.
- DOM size: 75 elements (fixture 5 câu). Unused JS ước lượng khoảng 26 KB. Render-blocking resources: 0 (audit).

Hạn chế:
- Chỉ 3 lần/run trên máy cá nhân; dao động lớn (0,67-0,82), không kết luận hồi quy nhỏ. benchmarkIndex không giải thích hết dao động (ví dụ 1087 cho 0,69 nhưng 1420 cho 0,67); không lọc run theo benchmarkIndex, cần tăng số lần chạy và lấy median.
- Chưa có trace Performance panel cho long task cụ thể ngoài dữ liệu Lighthouse JSON.
- Chưa có bundle analyzer/treemap xác nhận module trong chunk lớn.
- Chưa đo production; chưa đo iOS Safari/WebKit thật.
- Fixture smoke 5 câu; đề thật có thể lớn hơn.

Kế hoạch đo tiếp:
1. 5-9 runs, báo median + LCP/TBT từng run; cố định máy/cài đặt; CI runner sạch là tham chiếu gate.
2. Lưu trace run xấu nhất (DevTools Performance, CPU 4x, Slow 4G), đọc long task gây TBT.
3. Chạy bundle analyzer/treemap; kiểm tra Zod/validation/server-only lọt client bundle; so JS gzip với ngân sách 200 KB.
4. Đo với attempt có số câu thực tế.
5. Phase 0 static-only (không client island): nếu vẫn < 0,85 thì nguyên nhân ngoài client code (font/CSS/TTFB/môi trường đo).
6. Production smoke khi có secret/DB; fixture tạm, cleanup manifest; không log secret/cookie/đáp án.

### 3.5. Probe local no-JS/no-font/stream (2026-12-07, pre-check)

Nguồn: `.smoke/probe/results.csv` và `.smoke/probe/*.json` (Lighthouse Node API, mobile simulate, 7 vòng interleaved base/nojs/nofont, 1 vòng smoke trước đó). Build production local có sẵn (`.next` BUILD_ID `c4VyqVr59ZL5QAvjNwemD`), server `localhost:3010`, DB local `exam_dev`, fixture attempt 5 câu / 120 phút. Probe không đổi code sản phẩm. Đây là pre-check local, không phải bằng chứng đạt.

| Case | Perf median (min-max) | LCP median (ms) | TBT median (ms) | CLS median | Transfer median (KB) | benchmarkIndex median |
|---|---:|---:|---:|---:|---:|---:|
| base | 0,88 (0,84-0,93) | 773 | 465 | 0,00 | 354 | 1310 |
| nojs (`*/_next/static/chunks/*.js` blocked) | 1,00 (0,92-1,00) | 804 | 89 | 0,00 | 199 | 1448 |
| nofont (`*.woff2` blocked) | 0,92 (0,84-0,99) | 1309 | 336 | 0,00 | 169 | 1272 |

Server stream (unthrottled, local, median 7 lần): TTFB 15 ms, total 63 ms, waitAfterTtfb 48 ms.

Sàn `/login` (cùng harness probe, không auth, chỉ case base, 2026-12-07):

| Case | Perf median (min-max) | LCP median (ms) | TBT median (ms) | CLS median | Transfer median (KB) | benchmarkIndex median |
|---|---:|---:|---:|---:|---:|---:|
| login base (5 lần đo) | 0,92 (0,88-0,98) | 797 | 359 | 0,00 | 337 | 1312 |
| login base smoke 1 lần (loại khỏi median 5 lần; ghi riêng vì là lượt sanity trước khi đo) | 0,81 | 863 | 828 | 0,00 | 337 | 1605 |
| login base gộp 6 lượt (minh bạch) | 0,915 (0,81-0,98) | 818 | 375 | 0,00 | 337 | 1360 |

Đối chứng `scripts/smoke-perf.ts` (cùng server/build, 2026-12-07): lúc đo thì script chưa chạy được trên Windows vì `spawnSync` gọi `npx.cmd` không có `shell:true` (exit null/EINVAL). Lỗi đó đã sửa ở PR #46 (`fec4020`); sau đó script chạy được, nhưng mới chạy tới bước Lighthouse chứ chưa có report hoàn chỉnh. Xem mục 3.6 cho quyết định phiên bản.

Quan sát:
- Blocking có tác dụng (transfer giảm: base 354 KB, nojs 199 KB, nofont 169 KB).
- No-JS giảm TBT mạnh (465 -> 89 ms) và đẩy perf median lên 1,00; đây là dấu hiệu JS/main-thread là nút thắt chính trong probe này. `nojs` chặn cả framework lẫn code app; chưa tách được phần thuộc code app.
- No-font giảm transfer nhưng LCP xấu hơn (1309 ms, tăng đều so với base trong các vòng) và perf không tốt hơn base một cách ổn định; chưa giải thích. Nghi do request bị chặn thất bại; chưa kiểm chứng. Chưa kết luận "bỏ font".
- Sàn `/login` cũng có TBT median 359 ms; chưa đủ để kết luận tách "chỉ app" hay "chỉ framework". Cần so với `/` hoặc route tối thiểu và cần bundle breakdown.
- Chênh lệch lớn chưa giải thích so với mục 3.3/3.4 (LCP mô phỏng ~3,8-4,2 s, TBT 385-806 ms ở pre-check cũ; probe này LCP mô phỏng 773 ms, TBT 465 ms cho attempt). Đã so settings từ JSON hai harness (smoke-base/report-1.json LH 12.8.2 CLI vs probe base-1.json LH 13.7.0 Node API): formFactor/throttling/screenEmulation/onlyCategories giống nhau; khác chính là `lighthouseVersion`, `channel` (cli/node), `disableStorageReset` không xuất hiện ở LH12 JSON, và benchmarkIndex (1391 vs 1500). Quan trọng hơn: `observedLargestContentfulPaint` gần nhau (730 ms ở smoke-base vs 400 ms ở probe) nhưng `largest-contentfulPaint` mô phỏng lệch mạnh (3825 ms vs 933 ms). `speedIndex` mô phỏng cũng lệch (1980 vs 1034) dù observed speedIndex gần hơn (614 vs 430). Chưa kết luận nguyên nhân gốc; giả thuyết cần kiểm chứng: khác engine LH 12 vs 13 và/hoặc khác trace capture dẫn tới mô phỏng khác. Vì vậy chưa dùng kết quả probe Node API để kết luận gate; cần đối chứng cùng harness trên Linux/CI hoặc sửa smoke-perf Windows để chạy cùng config/version.

### 3.6. Chọn Lighthouse 13 cho gate production (2026-12-08)

Bối cảnh: run `47883175549` và các report cũ của smoke dùng `lighthouse@12` (12.8.2) cho Performance 0,74-0,75 trên `/attempts/<id>`, dưới ngưỡng 0,85. Cùng trang, cùng throttling, probe dùng LH 13.7.0 cho 0,84-0,93. Nguyên nhân cần tách: trang chậm thật hay mô hình mô phỏng của LH 12 khác.

Bằng chứng (report cũ `.smoke/report-{1,2,3}.json` LH 12.8.2; probe `.smoke/probe/base-*.json` LH 13.7.0):

| Harness | Phiên bản | LCP observed (ms) | LCP mô phỏng (ms) | Performance |
|---|---|---:|---:|---|
| Smoke cũ | 12.8.2 | 643-1082 | 3907-4303 | 0,74-0,75 |
| Probe | 13.7.0 | 251-720 | 673-961 | 0,84-0,93 |

Dữ kiện quyết định:
- Request và byte gần như giống nhau giữa hai harness (~354-355 KiB, 23-24 request), cùng `throttlingMethod: simulate`, cùng form factor. Nên chênh lệch không đến từ payload.
- LCP element ở cả hai đều là `h1` tiêu đề đề thi.
- `observedLargestContentfulPaint` gần nhau (hàng trăm ms) nhưng LCP **mô phỏng** lệch 4-5 lần. Chênh lệch nằm ở mô hình mô phỏng của LH 12, không phải ở thời điểm paint thật.
- Chặn toàn bộ JS chunk (`nojs`) vẫn cho `h1` là LCP ở 180-431 ms, nên `h1` là HTML server-render, không phải client render.
- `nojs` giảm TBT từ 465 ms xuống 89 ms, nên JS/main thread vẫn là chi phí thật cần xử lý tiếp, chỉ là chưa phải nguyên nhân của 3,9 s mô phỏng.

Quyết định: gate production chạy **`lighthouse@13.7.0`** (ghim exact trong `scripts/smoke-perf.ts`), giữ nguyên ngưỡng 0,85 / 0,90 / 0,1. Không dùng `lighthouse@13` trôi nổi: minor mới có thể đổi mô hình mô phỏng và làm fail deploy mà không có thay đổi code nào, trong khi biên an toàn chỉ 0,01 (run thấp nhất 0,84).

Ghi nhận rủi ro: probe có run thấp nhất 0,84, sát ngưỡng; nếu deploy thật fail thì xử lý bằng giảm TBT/client JS (mục 3.5: nojs TBT 89 ms), không hạ ngưỡng.

### 3.7. Tái lập phép đo LH 12 so với LH 13

Số trong mục 3.6 lấy từ hai harness chạy trên cùng máy, cùng production build (`next build && next start`), cùng tài khoản và cùng URL `/attempts/<id>`. Cách tái lập phía LH 13 bằng CLI (không cần script probe):

```bash
npx --yes lighthouse@13.7.0 "http://127.0.0.1:3000/attempts/<attemptId>" \
  --output=json --output-path=.smoke/lh13.json \
  --only-categories=performance,accessibility \
  --form-factor=mobile --throttling-method=simulate --quiet \
  --extra-headers=.smoke/headers.json   # {"Cookie":"exam_session=<cookie>"}
```

Phía LH 12 dùng đúng lệnh trên với `lighthouse@12.8.2`. Report LH 12 của production nằm trong artifact `production-smoke` của run `47883175549`.

Giới hạn: số của probe (cột "Probe" ở bảng trên) được đo bằng Node API với `scripts/perf-probe.mjs`, file này **không** commit và cần cài `lighthouse`/`chrome-launcher` tạm thời, nên không tái lập được nguyên xi từ repo; lệnh CLI ở trên là đường tái lập đã ghi lại. Bảng "Kết quả đo production" vẫn là nơi duy nhất ghi số của production.

Đã có run production dùng LH 13 sau deploy `main`; số và link nằm trong bảng "Kết quả đo production" ở mục 7.

---

## 4. Ngân sách kỹ thuật

| Hạng mục | Ngân sách | Lý do |
|---|---|---|
| JavaScript của màn làm bài | ≤ 200 KB gzip | Điện thoại phổ thông, mạng trường học |
| Font | ≤ 2 họ, preload font chính | Tránh nhấp nháy và tải nặng |
| Ảnh | Không có ảnh trong MVP | Câu hỏi chỉ text |
| Thư viện UI | 0 thư viện lớn | Tailwind + HTML gốc |
| Request khi đang làm bài | Chỉ request lưu đáp án và đồng bộ giờ | Không polling, không prefetch nội dung đề khác |

Ngân sách là mục tiêu thiết kế, không phải số đo. Khi vượt, ghi lý do và cách xử lý trong PR.

Font Lexend và Source Sans 3 được self-host qua `next/font/google`, preload do Next quản lý, `display: optional` để tránh swap muộn. Build cần mạng để tải font về bundle; nếu build offline, ghi rõ lỗi thay vì đổi sang Google Fonts runtime. Fallback vẫn là system stack trong `globals.css`; không cần CSP cho `fonts.googleapis.com`/`fonts.gstatic.com`.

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
| Smoke production màn làm bài | Script + bước `deploy.yml` đã chạy xanh sau deploy `main` ngày 2026-12-08; xem bảng production bên dưới |
| Đo màn làm bài trên production | Có run xanh ngày 2026-12-08; số ở bảng production bên dưới |
| Đo 360 px | Chưa có |
| Đo bàn phím | Chưa có |
| p95 lưu đáp án | Chưa có |
| Phiên bản Lighthouse cho gate production | 13.7.0 (mục 3.6) |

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
| 2026-12-08 | 7f9059c | GitHub Actions ubuntu-latest, Lighthouse 13.7.0 mobile simulate, 3 lần, production | 0,97 | 1,00 | 0,00 | [48064279585](https://github.com/khanhtung2410/test-site/actions/runs/48064279585) |
| 2026-12-08 | 3b44c82 | GitHub Actions ubuntu-latest, Lighthouse 13.7.0 mobile simulate, 3 lần, production | 0,96 | 1,00 | 0,00 | [48065192516](https://github.com/khanhtung2410/test-site/actions/runs/48065192516) |

Hai run deploy xanh ngày 2026-12-08 đều vượt ngưỡng PERF-01 đến PERF-03. Số lấy từ log bước `Production smoke (auth + perf)` của từng run; artifact `production-smoke` lưu report 7 ngày. Run CI của `3edf36d` fail ở job `e2e` (flake) nên deploy cho commit đó bị bỏ qua và không có số production.
