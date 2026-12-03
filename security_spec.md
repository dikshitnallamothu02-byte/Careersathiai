# CareerSaathi AI Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document at `/users/{userId}` must have `ownerId == userId == request.auth.uid`.
2. Users must have a verified email token (`request.auth.token.email_verified == true`) to create, read, update, or delete their workspace document.
3. No unauthenticated or cross-user reads, writes, or collection listing (`allow list: if false`) are permitted.
4. `ownerId` and `createdAt` are immutable after document creation.
5. `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
6. All string fields enforce strict `.size()` bounds; `educationLevel` must belong to the allowed enum list.
7. Update operations use explicit `affectedKeys().hasOnly(...)` allowlists so shadow/ghost fields cannot be injected.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/user_1`.
2. Cross-user read by `user_2` on `/users/user_1`.
3. Collection list query on `/users` by an authenticated user.
4. Create on `/users/user_1` by `user_2` (`ownerId` spoofing).
5. Create on `/users/user_1` with `email_verified: false`.
6. Create on `/users/user_1` with an extra shadow field `isAdmin: true`.
7. Create on `/users/user_1` with client-forged `createdAt` timestamp instead of `request.time`.
8. Create on `/users/user_1` with a 1MB `displayName` string (>100 chars).
9. Create on `/users/invalid$id!` (invalid path variable failing `isValidId`).
10. Update on `/users/user_1` attempting to mutate immutable `ownerId` or `createdAt`.
11. Update on `/users/user_1` injecting an unauthorized key `verifiedStatus: "gold"`.
12. Update on `/users/user_1` with invalid `educationLevel: "PhD Astronaut"` not in allowed enum.
