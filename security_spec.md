# Security Specification & Payload-First TDD

## 1. Data Invariants
1. Only authenticated, email-verified users with admin/manager registry entries (or bootstrapped owner email `hussainahmad13122@gmail.com`) can approve/reject workers, modify food packages, record payments, manage stock, or alter dashboard counters.
2. Workers registering themselves can only create a worker record with `applicationStatus == 'pending'`, `subscriptionStatus == 'inactive'`, `totalPaidAed == 0`, and `ownerUid == request.auth.uid`.
3. A worker's sensitive Emirates ID number and photo documents live exclusively in `workers/{workerId}/private/kyc`, readable only by the document owner or verified admin/manager.
4. Meal logs use deterministic IDs `{workerId}_{dateKey}_{mealType}` so Firestore atomically prevents duplicate meal claims for the same worker, day, and meal type.
5. `createdAt` and `updatedAt` timestamps must match server `request.time`.
6. Document IDs must match `^[a-zA-Z0-9_\-]+$` with length <= 128.
7. Non-admins cannot escalate `users/{uid}.role` or create `admins/{uid}` documents.
8. Non-admins cannot list all workers, payments, or meal logs—list access enforces `resource.data.ownerUid == request.auth.uid` for workers.
9. Rejected/pending/suspended workers cannot have active meal logs issued.
10. All strings and arrays have strict max size limits to prevent resource poisoning.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Approval Attack**: Worker calls `create /workers/w_1` with `{ applicationStatus: "approved", subscriptionStatus: "active" }` -> DENIED.
2. **Role Escalation**: Worker creates/updates `/users/{uid}` with `{ role: "admin" }` -> DENIED.
3. **Admin Spoof (Unverified Email)**: Caller with `email == "hussainahmad13122@gmail.com"` and `email_verified == false` attempts admin read/write -> DENIED.
4. **Shadow Field Injection**: Worker updates own profile with `{ isVerified: true, extraHack: 1 }` -> DENIED by `affectedKeys().hasOnly(...)` + `hasOnly` blueprint.
5. **PII Leak (Cross-Worker KYC Read)**: Worker B reads `/workers/workerA/private/kyc` -> DENIED.
6. **Package Tampering**: Worker tries `update /packages/pkg1` with `{ priceAed: 1 }` -> DENIED.
7. **Duplicate Meal Claim**: Distributor tries `create` on existing `/mealLogs/w_1_2026-12-27_lunch` -> DENIED (`allow update, delete: if false` / create fails if exists).
8. **Fake Payment Injection**: Worker tries `create /payments/pay_1` with `{ amountAed: 500 }` -> DENIED.
9. **ID Poisoning**: Attacker creates `/workers/<1500 char string>` -> DENIED by `isValidId()`.
10. **Blanket Worker Directory Scrape**: Worker runs `list /workers` without `where('ownerUid', '==', uid)` -> DENIED.
11. **Timestamp Forgery**: Caller writes `createdAt: "1999-01-01T00:00:00Z"` instead of `serverTimestamp()` -> DENIED by `incoming().createdAt == request.time`.
12. **Stock Tampering**: Worker tries `update /stockItems/rice` with `{ quantity: 0 }` -> DENIED.
