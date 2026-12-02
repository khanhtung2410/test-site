# Code review — tiếp tục export bộ test (2026-12-02)

- **Skill:** superpowers (self-review; skill plugin không khả dụng trong runtime)
- **Phạm vi:** Task 5–Task 8 trong kế hoạch test suite
- **Base:** `4d94fe8` | **Head:** `18e7cd8`
- **Prompt nguyên văn:** xem mục `2026-12-02 — Tiếp tục export OpenCode cho bộ test đầy đủ` trong `AI_LOG.md`

## Phương pháp

Tự review diff và đọc lại source thật cho module teacher, result stats, cấu hình Vitest và test setup. Xác nhận `npm test` bằng Node `spawnSync` với UTF-8.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Minor · `src/features/teacher/components/ExamCreateForm.tsx` | Kiểm tra submit không chọn câu: helper `validateExamDraft` đã trả lỗi, JSX phải có vùng alert liên kết. | **Accepted (đã sửa trong commit 20708a0)** |
| 2 | Minor · `src/features/attempts/components/ResultSummary.tsx` | Kiểm tra a-2/a-3 không được dùng lại thống kê a-1. | **Accepted (đã sửa trong commit 2f5c4a1)** |

## Không đánh giá

- Component test và integration chưa nằm trong head này; E2E/workflow và K2/K4/K8 là phần còn lại theo kế hoạch.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Helper teacher hoạt động | `npm test` | 27 file, 124 test, `EXIT=0` |
| Jsdom setup chạy | `npm test` | Timer.test.tsx chạy trong jsdom |
| Ngôn ngữ test sạch | `scripts/check-language.test.ts` | `EXIT=0` trong `npm test` |

## Output kiểm chứng

Chạy `npm test` qua Node `spawnSync` UTF-8:

```
27 test files passed
124 tests passed
EXIT=0
```

## Giới hạn

- Chưa chạy clean full check set; chưa chạy PostgreSQL integration thật; chưa chạy build/E2E.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-02 — Tiếp tục export OpenCode cho bộ test đầy đủ`.
