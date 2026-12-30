# Magic Bus Graduation Day — Security Specification

## 1. Data Invariants
1. **One token per person**: Each document in `tokens/{phone}` uses the student's normalized 10-digit phone number as its document ID and forbids `delete`. Once created, a second token cannot be created for the same phone number.
2. **Single-use expiry (Terminal State Locking)**: Every token starts in `status == 'active'`. It can transition ONLY once to `status == 'expired'` when scanned by staff. Once `expired`, no further updates or deletions are allowed.
3. **Immutable identity & meal fields**: On `tokens/{phone}` updates, `id`, `name`, `phone`, `meal`, and `createdAt` must remain unchanged. Only `status`, `scannedAt`, `scannedMessage`, and `scannedMethod` can change during expiration.
4. **Strict schema & size validation**: Every string, ID, phone number, meal enum, and status enum is validated for exact type, regex pattern, and maximum byte/character length. Unknown shadow fields are rejected via `hasOnly()`.
5. **Temporal integrity**: `createdAt`, `addedAt`, `attemptedAt`, `scannedAt`, and `updatedAt` must match `request.time` (server timestamps).

## 2. Adversarial Payloads ("Dirty Dozen")
1. Creating `tokens/9876543210` with `status: "expired"` on initial creation -> DENIED.
2. Creating `tokens/abc123` (non-10-digit phone document ID) -> DENIED.
3. Creating `tokens/9876543210` where `phone: "9111111111"` (ID mismatch) -> DENIED.
4. Creating `tokens/9876543210` with extra shadow field `isAdmin: true` -> DENIED.
5. Creating `tokens/9876543210` with `meal: "premium"` (invalid enum) -> DENIED.
6. Updating an already `expired` token back to `status: "active"` -> DENIED.
7. Updating an `active` token's `meal` from `"veg"` to `"non-veg"` -> DENIED.
8. Updating an `active` token's `name` or `phone` -> DENIED.
9. Updating an `active` token with a 500-char `scannedMessage` -> DENIED.
10. Deleting a `tokens/{phone}` document to bypass one-token-per-person -> DENIED.
11. Creating `settings/event` with `pin: "abc"` (non-numeric or < 4 digits) -> DENIED.
12. Creating `blockedScans/bad` with `reason: "hacked"` or spoofed client `attemptedAt` -> DENIED.
