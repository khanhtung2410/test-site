# K1-K8 acceptance table (2026-12-11)

- **Skill:** verification-before-completion
- **Pham vi:** Bang chung test cho K1-K8 sau dot sua checklist dot 3 (A1-A7, B1, B5, B6); thay cho bang 2026-12-06 khi bang nay duoc cap nhat.
- **Base:** `origin/main` tai `3659f32` (sau PR #59, #60, #61).
- **Head:** `33e7072` (commit test cuoi cua nhanh `test/b5-b6-acceptance-evidence`; tai lieu nay nam o commit tai lieu ngay sau do).
- **CI:** job `test` va `e2e` cua PR thuoc nhanh nay; PR body dan day du output kem `EXIT=`.

## Bang K1-K8

| Ma | Tieu chi | Test / E2E | Trang thai |
|---|---|---|---|
| K1 | Khong lo dap an dung trong HTML/RSC/network response khi dang lam bai, het han, ket qua bi khoa | `e2e/k1-answer-leak.spec.ts` (bang chung chinh); `src/features/attempts/components/ResultTable.test.tsx`; `src/features/shared/domain/types.test.ts` (chi kiem tra shape DTO) | Co bang chung; CI job `test` va `e2e` |
| K2 | Thoi gian do server quyet dinh (`expiresAt`, clock, expire/finalize) | `src/features/attempts/lib/attempt-time.test.ts`; `src/features/attempts/lib/attempt-service.integration.test.ts` (B1: `savedAt < expiresAt`, save bang `expiresAt`, save sau han; A4: retry Serializable doc lai clock trong transaction); `src/features/attempts/lib/attempt-schema.integration.test.ts`; `e2e/student-attempt.spec.ts` | Co bang chung; `src/app/api/attempts/[attemptId]/answers/route.test.ts` va `src/app/api/attempts/[attemptId]/clock/route.test.ts` chi la test anh xa trang thai, khong tinh la bang chung K2 |
| K3 | Trang thai attempt ro rang, idempotent start/submit, mot active attempt | `src/features/attempts/lib/attempt-service.integration.test.ts` (start idempotent, parallel starts, 2 submit song song, submit vs expire song song); `src/features/attempts/lib/attempt-schema.integration.test.ts`; `src/features/attempts/lib/attempt-retry.test.ts`; `e2e/attempt-edge-cases.spec.ts` | Co bang chung phan service/DB cho submit/expire song song; khong co test qua `submitAttemptAction` |
| K4 | Khong mat dap an khi reload/offline; bo qua luu sau `expiresAt` | `e2e/student-attempt.spec.ts`; `e2e/attempt-edge-cases.spec.ts`; `src/features/attempts/components/AttemptView.test.tsx`; `src/features/attempts/components/AttemptQueueCleanup.test.tsx`; `src/features/attempts/lib/attempt-service.integration.test.ts` (A2/A3: `clientSeq`, `clientId`); `src/app/api/attempts/[attemptId]/answers/route.test.ts` (anh xa trang thai) | Co bang chung; route test khong tinh la bang chung K4 |
| K5 | Snapshot cau hoi/dap an; sua de sau khi bat dau khong doi diem cu | `src/features/attempts/lib/attempt-service.integration.test.ts` (snapshot rows, scoring ignores later direct question edits); `src/features/exams/actions.integration.test.ts` (sua cau hoi/de qua action that sau khi start); `src/features/questions/queries.test.ts` | Co bang chung integration cho sua cau hoi/de qua action that + baseline SQL/service |
| K6 | Shuffle on dinh theo attempt seed, cham theo option ID | `src/features/attempts/lib/shuffle.test.ts`; `src/features/scoring/score-attempt.test.ts`; `src/features/attempts/lib/attempt-service.integration.test.ts` (K6 qua `startAttempt`: 2 attempt khac seed, reload giu nguyen, so sanh `shuffle()` expected) | Co bang chung unit + integration qua startAttempt |
| K7 | Cham diem all-or-nothing, khong partial credit/negative marking | `src/features/scoring/score-attempt.test.ts` (MULTI: empty, all correct, missing, extra, all wrong; SINGLE dung; SINGLE chon sai; cau khong co dap an dung; id trung; cau khong tra loi) | Co bang chung; CI job `test` |
| K8 | Phan quyen server-side, 404 khong phan biet, action sai role bi chan | `src/features/shared/action-authorization.integration.test.ts` (them doc lai DB sau `saveQuestionAction`/`archiveQuestionAction`); `src/features/shared/ownership.integration.test.ts`; `src/features/auth/session-revocation.integration.test.ts`; `src/features/users/actions.integration.test.ts`; `src/features/shared/permissions.test.ts`; `e2e/routes.spec.ts` | Co bang chung; CI job `test` va `e2e` |

## Gioi han

- Bang nay ghi dung trang thai tai commit Head: B2, B3, B4 chua co test, duoc danh dau "mot phan" thay vi danh dau dat. Cac Task 9-11 se cap nhat lai bang nay khi test tuong ung duoc merge.
- Khong sua file `docs/reviews/2026-12-06-acceptance-k1-k8.md`; file cu giu nguyen lam lich su.
- Ten file theo plan ngay 2026-12-09; bang duoc tao va cap nhat ngay 2026-12-11.
- Khong chup lai output E2E rieng cho tai lieu nay; bang chung E2E nam o job `e2e` cua PR va duoc dan trong PR body.
