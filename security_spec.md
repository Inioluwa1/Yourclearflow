# Security Specification — Clearflow Cash Flow Ledger

## 1. Data Invariants

1. **Strict Multi-Tenant Privacy**: Every document lives under `/users/{userId}` (or a subcollection beneath it). Only the authenticated user whose `request.auth.uid == userId` may read, list, create, update, or delete their own documents.
2. **Owner Field Integrity**: Every document contains an owner field (`uid` on `/users/{userId}`, `ownerId` on subcollections) that must strictly equal `request.auth.uid` on create and remain immutable on update.
3. **Closed Schema (Anti-Shadow-Field)**: Every create enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)`. Every update enforces `affectedKeys().hasOnly(...)` combined with the full `isValid[Entity]` helper.
4. **Path ID Hardening**: All document ID path variables (`userId`, `accountId`, `transactionId`, `snapshotId`) pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, length 1–128) on single-document operations (`get`, `create`, `update`, `delete`).
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and is immutable on update. `updatedAt` (and `balanceUpdatedAt` on balance changes) must equal `request.time`.
6. **Financial Sanity Bounds**:
   - `Transaction.amount` must be a finite number strictly greater than `0` and at most `1_000_000_000_000`.
   - `Transaction.fee` must be a finite number between `0` and `1_000_000_000`.
   - `Transaction.date` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
   - `Transaction.type` transfers require a non-empty `toAccountId` distinct from `accountId`; non-transfers require `toAccountId == ''`.
   - `BankAccount.balance` must be a finite number between `-1_000_000_000_000` and `1_000_000_000_000`.
   - `BalanceSnapshot` records are append-only (updates forbidden; only create/read/delete by owner for account cleanup).
7. **Query Enforcement**: Every `allow list` verifies `request.auth.uid == userId && resource.data.ownerId == request.auth.uid` (and `/users` top-level `allow list` is denied).
8. **Parent Existence Gate**: Creating a subcollection document checks `isOwner(userId)` and enforces valid string IDs; transactions verify `accountId` exists under the same user via `existsAfter` or `exists` (supporting atomic batch creation when an account and transaction are created together).

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-User Read**: User B attempts `get /users/userA/accounts/acct1` -> `PERMISSION_DENIED`.
2. **Cross-User List**: User B attempts `list /users/userA/transactions` -> `PERMISSION_DENIED`.
3. **Top-Level User Enumeration**: Any user attempts `list /users` -> `PERMISSION_DENIED`.
4. **Owner Spoofing on Create**: User A creates `/users/userA/transactions/tx1` with `{ ownerId: "userB", ... }` -> `PERMISSION_DENIED`.
5. **Owner Mutation on Update**: User A updates `/users/userA/accounts/acct1` changing `ownerId` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: User A creates a profile or transaction with an extra field `{ isAdmin: true }` -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User A creates a transaction with `createdAt: Timestamp(2020-01-01)` -> `PERMISSION_DENIED`.
8. **Negative or Zero Expense**: User A creates a transaction with `amount: -50` or `amount: 0` -> `PERMISSION_DENIED`.
9. **Malformed Date String**: User A creates a transaction with `date: "2026-99-99-hack"` -> `PERMISSION_DENIED`.
10. **Oversized Note / ID Poisoning**: User A creates a transaction with a 5,000-character `note` or an invalid `accountId` containing `/` -> `PERMISSION_DENIED`.
11. **Self-Transfer Loophole**: User A creates a transfer with `accountId == toAccountId` -> `PERMISSION_DENIED`.
12. **Snapshot Tampering**: User A tries to `update` an existing `/users/userA/balanceSnapshots/snap1` document -> `PERMISSION_DENIED`.

## 3. Verification Matrix

- All 12 attack vectors above are blocked by `firestore.rules`.
- Valid owner workflows (profile setup, creating/editing/deleting bank accounts, declaring account balances with snapshots, logging daily expenses/income/transfers in atomic `writeBatch`, listing own transactions with `where('ownerId', '==', uid)`) succeed.
- Static security linting is executed via `npx eslint` with `@firebase/eslint-plugin-security-rules`.
