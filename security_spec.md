# Firestore Security Specification — ShieldGuard AI

## 1. Data Invariants
- `/users/{userId}` documents contain private user PII (`email`, `displayName`) and MUST ONLY be readable or writable by the authenticated owner (`request.auth.uid == userId`).
- Any authenticated write MUST verify `request.auth.token.email_verified == true` or a federated OAuth provider (`request.auth.token.firebase.sign_in_provider != 'password'`).
- Self-assigned elevated roles are strictly forbidden (`role == 'user'`).
- `uid` and `createdAt` are immutable after document creation (`incoming().uid == existing().uid` and `incoming().createdAt == existing().createdAt`).
- Server timestamps (`createdAt == request.time`, `updatedAt == request.time`) are strictly enforced.
- No collection permits unauthenticated reads, blanket signed-in list scraping, or arbitrary extra ("shadow") keys.

## 2. Adversarial Payloads Evaluated
1. Unauthenticated `get` / `list` on `/users/{userId}` -> `PERMISSION_DENIED`
2. Cross-user `get` (`uid !== userId`) -> `PERMISSION_DENIED`
3. Blanket `list` query on `/users` -> `PERMISSION_DENIED`
4. Create with mismatched `uid` (`incoming().uid != request.auth.uid`) -> `PERMISSION_DENIED`
5. Create with privileged `role: 'admin'` -> `PERMISSION_DENIED`
6. Create with shadow field (`isAdmin: true`, `tier: 'pro'`) -> `PERMISSION_DENIED`
7. Create with unverified email (`email_verified: false`) -> `PERMISSION_DENIED`
8. Create with forged client timestamp (`createdAt != request.time`) -> `PERMISSION_DENIED`
9. Create with oversized document ID (`userId.size() > 128` or invalid chars) -> `PERMISSION_DENIED`
10. Update mutating immutable `uid` or `createdAt` -> `PERMISSION_DENIED`
11. Update without updating `updatedAt == request.time` -> `PERMISSION_DENIED`
12. Delete `/users/{userId}` by non-owner or arbitrary path write `/other/{id}` -> `PERMISSION_DENIED`
