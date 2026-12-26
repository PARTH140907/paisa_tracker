# Forewarn Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` (including `transactions` and `subscriptions` subcollections) is strictly private to the verified owner where `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. User profiles contain PII (`email`, `displayName`) and forbid cross-user reads or collection listing.
3. No transaction or subscription can be created unless the parent `/users/{userId}` document exists and its `uid` matches `request.auth.uid`.
4. Ownership fields (`uid`, `userId`) and `createdAt` timestamps are immutable after creation.
5. All timestamps (`createdAt`, `updatedAt`) are strictly verified against `request.time`.
6. Every document ID (`userId`, `transactionId`, `subscriptionId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
7. Every numeric amount must be strictly positive (`> 0`) for transactions/subscriptions and non-negative (`>= 0`) for budget limits.
8. Strict `hasAll` / `hasOnly` allowlists prevent shadow/ghost field injection.

## 2. The "Dirty Dozen" Rejection Payloads
1. **Unauthenticated profile read**: `GET /users/alice` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-user profile read (PII leak)**: `GET /users/alice` as `bob` -> `PERMISSION_DENIED`.
3. **Unverified email write**: `CREATE /users/alice` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Shadow field injection on profile**: `CREATE /users/alice` including `{ isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Identity spoofing on transaction**: `CREATE /users/alice/transactions/tx_1` with `{ userId: "bob" }` -> `PERMISSION_DENIED`.
6. **Client-forged timestamp**: `CREATE /users/alice/transactions/tx_1` with `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.
7. **Negative amount injection**: `CREATE /users/alice/transactions/tx_1` with `{ amount: -500 }` -> `PERMISSION_DENIED`.
8. **Malformed date string**: `CREATE /users/alice/transactions/tx_1` with `{ date: "26/12/2026" }` -> `PERMISSION_DENIED`.
9. **Oversized note payload (Denial of Wallet)**: `CREATE /users/alice/transactions/tx_1` with 500-char `note` -> `PERMISSION_DENIED`.
10. **Immutable field tampering**: `UPDATE /users/alice/transactions/tx_1` changing `userId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Invalid ID poisoning**: `CREATE /users/alice/subscriptions/bad$$id!` -> `PERMISSION_DENIED`.
12. **Cross-user list scraping**: `LIST /users/alice/transactions` as `bob` -> `PERMISSION_DENIED`.
