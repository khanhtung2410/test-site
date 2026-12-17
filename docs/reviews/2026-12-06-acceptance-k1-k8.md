> **Superseded by [`2026-12-09-acceptance-k1-k8.md`](2026-12-09-acceptance-k1-k8.md).** Bang nay giu lai de truy vet lich su; khong dung lam bang chung hien hanh. Route test khong phai bang chung K2/K4.

# K1-K8 acceptance table (2026-12-06)

- **Skill:** verification-before-completion
- **Pham vi:** Doi soat bang chung K1-K8 cho Phase 4.
- **Base:** `origin/main` tai thoi diem tao nhanh `docs/phase4-reconciliation`.
- **Head:** `1430264` (`main` sau PR #42, docs reconciliation).

## Bang K1-K8

| Ma | Tieu chi | Test / E2E | CI job | Trang thai |
|---|---|---|---|---|
| K1 | Khong lo dap an dung trong HTML/RSC/network response khi dang lam bai, het han, ket qua bi khoa | `e2e/k1-answer-leak.spec.ts`; `src/features/attempts/components/ResultTable.test.tsx`; `src/features/shared/domain/types.test.ts` | `.github/workflows/ci.yml` job `e2e` va `test` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K2 | Thoi gian do server quyet dinh (`expiresAt`, clock, expire/finalize) | `src/features/attempts/lib/attempt-time.test.ts`; `src/features/attempts/lib/attempt-service.integration.test.ts`; `src/features/attempts/attempt-schema.integration.test.ts`; `src/app/api/attempts/[attemptId]/clock/route.test.ts`; `e2e/student-attempt.spec.ts` | job `test`, `e2e` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K3 | Trang thai attempt ro rang, idempotent start/submit, mot active attempt | `src/features/attempts/lib/attempt-service.integration.test.ts`; `src/features/attempts/attempt-schema.integration.test.ts`; `src/features/attempts/lib/attempt-retry.test.ts`; `e2e/attempt-edge-cases.spec.ts` | job `test`, `e2e` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K4 | Khong mat dap an khi reload/offline; bo qua luu sau `expiresAt` | `e2e/student-attempt.spec.ts`; `e2e/attempt-edge-cases.spec.ts`; `src/features/attempts/components/AttemptView.test.tsx`; `src/features/attempts/components/AttemptQueueCleanup.test.tsx`; `src/app/api/attempts/[attemptId]/answers/route.test.ts` | job `test`, `e2e` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K5 | Snapshot cau hoi/dap an; sua de sau khi bat dau khong doi diem cu | `src/features/attempts/lib/attempt-service.integration.test.ts` (snapshot/scoring ignore later edits); `src/features/questions/queries.test.ts` | job `test` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K6 | Shuffle on dinh theo attempt seed, cham theo option ID | `src/features/attempts/lib/shuffle.test.ts` (unit); `src/features/scoring/score-attempt.test.ts` | job `test` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K7 | Cham diem all-or-nothing, khong partial credit/negative marking | `src/features/scoring/score-attempt.test.ts` | job `test` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |
| K8 | Phan quyen server-side, 404 khong phan biet, action sai role bi chan | `src/features/shared/action-authorization.integration.test.ts`; `src/features/shared/ownership.integration.test.ts`; `src/features/auth/session-revocation.integration.test.ts`; `src/features/users/actions.integration.test.ts`; `src/features/shared/permissions.test.ts`; `e2e/routes.spec.ts` | job `test`, `e2e` | Co bang chung test; CI run xanh: https://github.com/khanhtung2410/test-site/actions/runs/47646422194 (static/test/build/e2e success) cho commit `1430264` |

## Gioi han

- Bang nay gom bang chung test hien co va job CI tuong ung. Link CI run xanh theo commit/PR chua duoc dien vao file nay.
- Khong danh dau K1-K8 la "nghiem thu san pham" neu khong co link CI xanh cua commit duoc review.
- K6 hien chi co bang chung unit (`shuffle.test.ts`); chua co test DB/E2E kiem tra thu tu on dinh giua reload va giua hai attempt.