# Phase 3 Design — Replace Mocks With Real Data (PR 5)

## Intent

Thay cac mock o `src/features/*/mocks` bang du lieu that cho luong nghiep vu cua giao vien: danh sach va editor cua ngân hang cau hoi (PR 5), sau do danh sach/sua/chenh sua de thi (PR 6), chi tiet de thi va ket qua (PR 7), va admin users (PR 8).

## Goals

- Moi PR thay mot domain that, trong thu tu dai nhat.
- Moi PR co component tests + mot E2E cho moi vai.
- Xoa mock import khỏi route trong moi PR.
- DTO phai explicit, khong de mock-shaped type lo vao page that.

## Non-Goals

- Khong doi he thong scoring, auth, security trong phase nay.
- Khong migrate toan bo mocks trong mot PR.

## Constraints

- Khong dung `any`, `@ts-ignore`.
- Khong comment thua.
- Kiem thuc bang `npm run lint`, `typecheck`, `test`, `format:check`, `build`, `test:e2e`.
- Không `prisma migrate reset`.

## Approaches

1. Thuc hien moi PR voi domain that (da duoc chon): thay tung lop wire that trong PR nho nhat.
2. Migrat toan bo song (loai).

## Parts of the How

- PR 5: list + editor cua teacher questions gắn `questions/queries` va `questions/actions`.
- PR 6: teacher exams list/create/edit voi question picker that.
- PR 7: teacher exam detail + results voi finalize-on-read.
- PR 8: admin users page + flows.

## What Is Left to the Builder

- PR 5: xac minh list va editor da dung that; them test cho wire that can thieu.
