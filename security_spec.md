# VISARA Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only Isolation**: Every document across all 15 collections/subcollections MUST belong to an authenticated user with `request.auth.token.email_verified == true` and `ownerId == request.auth.uid`. Public registration and cross-user reads are impossible.
2. **Master Gate on Subcollections**: `/conversations/{conversationId}/messages/{messageId}` MUST verify via `get()` that the parent `/conversations/{conversationId}` document exists and has `ownerId == request.auth.uid`.
3. **Immutable Audit Logs**: `/activityLogs/{logId}` supports `create`, `get`, `list` only for the verified owner — `update` and `delete` are strictly denied.
4. **Terminal State & Action-Based Updates**: Tasks in terminal states (`completed`, `cancelled`) cannot be transitioned back by client updates unless explicitly retried from `failed`, and every `update` strictly constrains changed keys via `affectedKeys().hasOnly(...)` + full schema validation.
5. **Payment Integrity**: `paymentRecords` cannot jump from `rejected` to `verified` without an explicit owner verification update, and `paymentProfiles` strictly enforce key allowlists and non-empty bank details.
6. **Temporal & ID Integrity**: Every `create` requires `createdAt == request.time`, every `update` preserves `ownerId` and `createdAt` and requires `updatedAt == request.time`, and every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Create**: Unauthenticated client creates `/tasks/t1`.
2. **Unverified Email Spoof**: Authenticated user with `email_verified: false` reads `/workspaces/ws1`.
3. **Owner Spoofing**: User A creates `/leads/l1` with `ownerId: "user-b"`.
4. **Shadow Field Injection**: User A creates `/tasks/t2` with extra ghost field `isAdmin: true`.
5. **Owner Reassignment on Update**: User A updates `/paymentProfiles/p1` trying to change `ownerId`.
6. **Blanket List Query**: User A lists `/leads` without filtering `where('ownerId', '==', uid)` (rejected by rule `resource.data.ownerId == request.auth.uid`).
7. **ID Poisoning**: User A attempts `setDoc` on `/tasks/${'x'.repeat(200)}`.
8. **String Size Overflow**: User A creates `/knowledgeBase/kb1` with `content` > 6000 chars.
9. **Parent Hijack on Subcollection**: User A creates `/conversations/conv-owned-by-b/messages/m1` even setting `ownerId: userA`.
10. **Audit Log Tampering**: User A tries to `update` or `delete` `/activityLogs/log1`.
11. **Backdated Timestamp Forgery**: User A creates `/followups/f1` with a client-supplied `createdAt` instead of `serverTimestamp()`.
12. **Terminal Task Mutation**: User A updates a `completed` task back to `running` or modifies `createdAt`.
