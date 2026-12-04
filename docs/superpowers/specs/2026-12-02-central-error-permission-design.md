# Design: Central Error Handling + Central Permission

- **Date:** 2026-12-02
- **Branch:** feature/central-error-permission
- **Status:** Approved by project owner (2026-12-02, Approach A)
- **Related:** docs/PERMISSIONS.md, docs/SPEC.md, invariants K1/K8, docs/ARCHITECTURE.md

## Intent

Tun trung hai cross-cutting concern trong server-side de giam logic lap lai:

1. **Central error handle:** mot noi duy nhat de server code chuyen loi
   thanh ActionState nguoi dung nhin thay (success / error message / field errors).
2. **Central permission:** mot ma tran quyen thuong (pure) va guard tap trung
   thay vi requireRole roi ra roi + ownership check inline.

## Why

Hien tai action lon try/catch tay, roi bo Prisma error P2002 / P2034
tra ve ActionState. Moi action lap pattern nay. Cung voi do requireRole va
cac ownership guard nam o nhieu noi.

Muc tieu: mot nguon su kien duy nhat cho error -> state va cho quyet dinh quyen.

## Goals

- src/features/shared/errors.ts: toActionState(error, fallback) mapping
  ZodError -> field errors, Prisma P2002 -> duplicate username, P2034 ->
  concurrency message, unknown -> fallback.
- src/features/shared/permissions.ts: action keys + ROLE_PERMISSIONS +
  pure can(role, action) + requirePermission(session, action) guard
  (unauthorized -> 404, theo docs/PERMISSIONS.md quy tac 5).

## Non-goals / Anti-goals

- Khong thay the requireRole ngay trong cung PR (giu backward compatible).
- Khong xay ra API error middleware cho REST route.
- Khong sua ownership rule cua teacher/student (dang kiem tra inline, se lam sau).

## Constraints

- K8: phan quyen server-side; unauthorized phai tra ve 404 (giu requireRole).
- K1: khong bao gio expose dap an dung trong error payload.
- Chi dung pure function cho phan test; guard co side effect notFound().

## Approaches considered

| Option | Verdict |
|---|---|
| **A: module dung chung thuong (pure)** (errors.ts, permissions.ts) | **Chosen** - nho, testable, khop pattern hien tai (ActionState, requireRole) |
| B: custom error class + API middleware | Tu cho phe hon, ngoai pham vi |
| C: refactor toan bo action sang shared helper ngay lap tuc | Tri ho chay - follow-up |

## Decisions

- Helper error **pure** (khong side effect) de test table-driven.
- Guard permission **thin**: nhan session, goi can(), thieu quyen -> notFound().
- RequirePermission da duoc go vi khong co call-site production; can() giu nguyen lam test oracle kiem ma tran quyen; requireRole + ownership inline la pattern duy nhat tai runtime.

## What is left to the builder

- RED: viet test errors.test.ts + permissions.test.ts.
- GREEN: implement errors.ts + permissions.ts.
- REFACTOR: gom field-error mapping chung neu can.
- Docs/AI_LOG/review/PR theo quy trinh repo.
