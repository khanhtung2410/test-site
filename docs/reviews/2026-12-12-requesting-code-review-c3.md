# Code review - C3 Option B (global logout) (2026-12-12)

- **Skill:** requesting-code-review (dispatched to a fresh reviewer subagent through the task tool)
- **Pham vi:** toan bo nhanh `fix/c3-global-logout` doi chieu `origin/main`, gom C3 Option B (tang `User.sessionVersion` khi logout + xoa cookie), xu ly xung dot K4 x K2 cho hang doi offline, va phan hoi `401 SESSION_ENDED` cua API luu dap an.
- **Base:** `e91a17d` | **Head:** `be647d5`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-12 - C3 Option B: hoan tat nhanh fix/c3-global-logout`.

## Phuong phap

Review doc lap boi mot subagent moi (khong phai tac gia). Reviewer doc review package
(`c3-review-package.md`, toan bo diff `origin/main...HEAD`) va doc lai source that cua tung file thay doi,
tu chay lai cac test unit targeted (`LogoutButton.test.tsx`, `answers/route.test.ts`,
`AttemptView.test.tsx`, `exams-client.test.tsx`, `offline-answers.test.ts`), `eslint` tren cac file
doi, va `check:language`. Reviewer khong chay integration (can PostgreSQL `exam_test`), `build` hay
`test:e2e`; cac ket luan phu thuoc vao chung duoc danh dau la suy luan, khong phai bang chung.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important - `LogoutButton.tsx:41-46`, `QueuedAnswersCleanup.tsx:20-23`, `AttemptView.tsx:141-144` | 404 mo ho (khong ton tai, cua nguoi khac, sai vai tro) bi coi la "hang doi rac" nen bi xoa im lang. Tren may truong dung chung, dap an chua gui cua hoc sinh A co the bi xoa khi B dang nhap (vi pham K4/D-21). | **Accepted (sua trong nhanh nay)** - bo xoa khi 404; chi xoa khi `SUBMITTED`/`EXPIRED`/terminal. Test `AttemptView` doi tu "xoa khi 404" sang "giu khi 404". |
| 2 | Important - `src/app/api/auth/logout/route.ts:1-18` vs `actions.ts:83-96` | Duong logout UI that su dung la route handler, nhung test chi phu `logoutAction` (gia lap). Khong co test route. | **Accepted** - them integration test cho route `POST /api/auth/logout` (dang nhap that qua cookie jar + DB, assert sessionVersion tang va cookie bi xoa). |
| 3 | Important - `route.ts:6-16`, `actions.ts:84-94` | `getSession()` nam ngoai `try`, nen neu DB loi khi doc session thi `deleteSession()` khong chay va cookie con lai tren may dung chung. | **Accepted** - gom logic vao `revokeAllSessionsForCurrentUser()` dat `getSession()` trong `try` va `deleteSession()` trong `finally`; them test "DB down" va "update fail" (da chung minh RED khi mutation). |
| 4 | Important - `LogoutButton.test.tsx`, thieu E2E logout | Thieu test cho nhanh `session-ended`, cho truong hop logout that bai (thu tu xoa queue), va "dang nhap lai roi flush". | **Accepted mot phan** - them unit test `session-ended` (giu queue) va logout that bai (khong xoa queue, khong dieu huong). E2E offline-logout-relogin: xem "Khong danh gia". |
| 5 | Important (qua trinh) - khong co `AI_LOG.md` / review record | AGENTS.md muc 1.4 va 4 bat buoc. | **Accepted** - them file nay va muc AI_LOG trong chinh PR. |
| 6 | Minor - `QueuedAnswersCleanup.tsx` khong co test | Hanh vi moi tren hai trang, lien quan K4. | **Deferred** - ghi vao ledger; hau het da duoc bao phu gian tiep qua finding 1 (khong con xoa khi 404). |
| 7 | Minor - `answers/route.ts:27-29` thieu test 404 cho TEACHER | Co the la hoi quy 401 thay 404 ma khong bi phat hien. | **Deferred** - ghi vao ledger. |
| 8 | Minor - `AttemptView.tsx:463-467,536-547` | `submit()` ghi de thong bao SESSION_ENDED bang thong bao loi ket noi, link dang nhap lai nam canh cau sai. | **Deferred** - ghi vao ledger. |
| 9 | Minor - `LogoutButton.tsx:47-53` | Bo qua item `terminal`, lap vo han voi item `invalid` ma khong bao nguoi dung (D-21 can thong bao). | **Deferred** - ghi vao ledger. |
| 10 | Minor - `LogoutButton.tsx:91-95,131` | Neu `remaining.length === 0` thi khong lam gi ca. | **Deferred** - ghi vao ledger. |
| 11 | Minor - `LogoutButton.tsx:126` | Fallback khong co JS POST toi API va hien JSON. | **Accepted mot phan** - route gio tra `303` ve `/login` khi `Accept: text/html`; test chi tiet hoan lai deferred. |
| 12 | Minor - `route.ts:5` | Route handler khong co kiem tra origin nhu Server Action. | **Deferred** - `sameSite=lax` han che; ghi vao ledger. |
| 13 | Minor - trung lap logic revoke | Hai ban sao logic. | **Accepted** - da gop vao `src/features/auth/logout.ts` (cung fix cua finding 3). |
| 14 | Minor (a11y) - `LogoutButton.tsx:131-150` | `role="alert"` bao ca nut ben trong. | **Deferred** - ghi vao ledger. |
| 15 | Minor - `LogoutButton.tsx:88` | Nhanh `window.confirm` khong co test. | **Deferred** - ghi vao ledger. |

## Khong danh gia

- **E2E offline-logout-relogin (finding 4):** ngoai pham vi sua trong PR nay. Ly do: E2E offline
  hien co (`e2e/helpers/offline-queue.ts`, `student-attempt.spec.ts`) khong bao phu luong logout, va
  mot E2E logout tin cay can dieu khien trang thai phien cheo thiet bi - de trong follow-up co ten
  rieng. Hanh vi `session-ended` giu queue da duoc phu bang unit test.
- **Integration test chay lai boi reviewer:** reviewer khong co PostgreSQL `exam_test`, da danh dau la suy luan.
  Tac gia chay lai day du (xem Output kiem chung).

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Logout tang `sessionVersion` va van xoa cookie | `session-revocation.integration.test.ts` "logout revokes every session" (real session) + mutation `increment: 1 -> 0` -> EXIT=1 | dat/pass |
| Route logout (duong UI dung) revoke + xoa cookie | `session-revocation.integration.test.ts` "logout route revokes sessions and clears the cookie" | dat/pass |
| Cookie van bi xoa khi DB loi | `actions.integration.test.ts` "still clears cookie when reading the session throws" va "... when the sessionVersion update fails"; mutation (`getSession` ra ngoai try) -> EXIT=1 | dat/pass |
| 404 mo ho khong xoa hang doi | `AttemptView.test.tsx` "giu hang doi local khi nhan 404" | dat/pass |
| Session het han o thiet bi khac giu queue | `AttemptView.test.tsx` "giu hang doi va bao dang nhap lai khi het phien"; `LogoutButton.test.tsx` "keeps queue when the session already ended on another device" | dat/pass |
| Khong xoa queue khi logout that bai | `LogoutButton.test.tsx` "does not clear queue when the logout request fails" | dat/pass |
| Toan bo bo kiem tra | `npm run lint/typecheck/test/format:check/check:language/build` + `npm run test:e2e` | dat/pass (xem AI_LOG) |

## Output kiem chung

- `npm run lint` EXIT=0; `npm run typecheck` EXIT=0; `npm run format:check` EXIT=0; `npm run check:language` EXIT=0.
- `npm test` 62 files / 413 tests, EXIT=0.
- `npm run build` EXIT=0.
- `npm run test:e2e` 90 passed, EXIT=0.
- Mutation proofs: `increment:0` -> EXIT=1 (session revocation test); `getSession` ngoai try -> EXIT=1 (DB-down test).
- Output day du nam trong body PR cua nhanh `fix/c3-global-logout`.

## Gioi han

- Khong co E2E cho luong logout (xem "Khong danh gia").
- Cac finding Minor deferred chua duoc sua trong PR nay.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-12 - C3 Option B: hoan tat nhanh fix/c3-global-logout`.
