# KÜLV Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Owner Isolation (PII & Private Garden Data)**: All documents under `/users/{userId}` and its subcollections (`gardenState`, `beds`, `tasks`, `journal`, `customPlants`) are strictly readable and writable only by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No blanket `isSignedIn()` reads or list queries exist anywhere.
2. **Master Gate Parent Existence**: Subcollection writes require the parent `/users/{userId}` document to exist (or be created atomically in the same batch via `existsAfter`) and belong to `request.auth.uid`.
3. **Strict Validation Blueprints on Both Create & Update**: Every collection invokes a dedicated `isValid[Entity](incoming())` helper enforcing required keys, allowlisted keys (`hasOnly`), field types, string `.size()` bounds, regex ID validation (`^[a-zA-Z0-9_\-]+$`), immutable `ownerId` and `createdAt`, and server-enforced `request.time` timestamps.
4. **Action-Based Updates**: Every `allow update` restricts changed keys via `incoming().diff(existing()).affectedKeys().hasOnly(...)` and verifies `isValid[Entity](incoming())` first.
5. **Path Variable Hardening**: Every single-document `get`, `create`, `update`, `delete` enforces `isValidId(...)` on path parameters.
6. **Secure List Queries**: Every `allow list` validates `resource.data.ownerId == request.auth.uid` in addition to parent path ownership, never delegating filtering solely to client code.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated Read** (`GET /users/alice`): `auth = null` -> DENIED.
2. **Cross-User PII Read** (`GET /users/alice` as `bob`): `bob != alice` -> DENIED.
3. **Unverified Email Write** (`CREATE /users/alice` with `email_verified: false`): unverified token -> DENIED.
4. **Identity Spoofing on Create** (`CREATE /users/alice/tasks/t1` with `ownerId: "bob"`): `ownerId != request.auth.uid` -> DENIED.
5. **Shadow / Ghost Field Injection** (`CREATE /users/alice` with extra `isAdmin: true` or `role: "admin"`): fails `keys().hasOnly(...)` -> DENIED.
6. **ID Poisoning** (`CREATE /users/alice/beds/invalid..id$$$` or 200-char ID): fails `isValidId(bedId)` -> DENIED.
7. **Oversized String / Denial-of-Wallet Payload** (`CREATE /users/alice/tasks/t1` with 500-char `title`): fails `title.size() <= 200` -> DENIED.
8. **Forged Client Timestamp** (`CREATE /users/alice/tasks/t1` with client timestamp `createdAt != request.time`): fails temporal integrity -> DENIED.
9. **Immutable Field Tampering on Update** (`UPDATE /users/alice/tasks/t1` changing `ownerId` or `createdAt`): fails `affectedKeys().hasOnly(...)` and immutability -> DENIED.
10. **Value Poisoning on Allowed Key** (`UPDATE /users/alice/tasks/t1` setting `title: 12345` or `isCompleted: "yes"`): fails `isValidGardenTaskDoc(incoming())` -> DENIED.
11. **Orphaned Subcollection Write** (`CREATE /users/alice/beds/bed1` without existing `/users/alice` parent document): fails Master Gate `existsAfter` check -> DENIED.
12. **Blanket User Enumeration** (`LIST /users`): no `allow list` on `/users` -> DENIED.
13. **Client Monthly Quota Write / Reset** (`CREATE / UPDATE /users/alice/clinicUsage/2026-05`): `allow create, update, delete: if false;` — `clinicUsage` is read-only for the owner and updated strictly server-side alongside `aiQuotas/*`.
14. **Monthly Quota Ledger Deletion** (`DELETE /users/alice/clinicUsage/2026-05`): `allow create, update, delete: if false;` -> DENIED.
15. **Non-Singleton Subscription Document / Client Subscription Tampering** (`CREATE / UPDATE / DELETE /users/alice/subscription/*`): blocked for all clients (`allow create, update, delete: if false;`); `/users/{userId}/subscription/active` is written exclusively by the server Admin SDK (`POST /api/billing/sync-subscription` and verified payment webhooks).
16. **Server-Only Billing & AI Quota Collections** (`READ / WRITE /billingOrders/*` or `/aiQuotas/*`): `allow read, write: if false;` — accessible only via Firebase Admin SDK.

