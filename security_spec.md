# Security Specification & Payload-First TDD — Khushi Noor Makeup Studio & Salon

## 1. Data Invariants
1. **Default Deny**: Every unmatched Firestore path denies all reads and writes.
2. **PII Isolation**: `users/{userId}` and `bookings/{bookingId}` can only be read by the document owner (`request.auth.uid == userId` / `resource.data.userId`) or a verified admin. `inquiries/{inquiryId}` can be created publicly with strict schema checks, and read/updated/deleted ONLY by verified admins.
3. **No Self-Assigned Admin Role**: Clients creating `users/{userId}` MUST supply `role == 'client'`. Only existing admins or the verified bootstrapped studio owner (`ach271318@gmail.com` with `email_verified == true`) hold admin privileges.
4. **Verified Email Gate for Bookings**: Only signed-in users with `request.auth.token.email_verified == true` may create bookings, and `incoming().userId` must strictly equal `request.auth.uid` with initial `status == 'pending'`.
5. **Terminal State Locking**: Once a booking reaches `done` or `cancelled`, non-admin clients cannot mutate it. Non-admin clients can only transition their own `pending` booking to `cancelled` (`affectedKeys().hasOnly(['status', 'updatedAt'])`).
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation/update. Immutable fields (`createdAt`, `userId`, `uid`) cannot change after creation.
7. **Path & Size Bounds**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string/array field enforces strict `.size()` bounds.
8. **Immutable Admin Audit Log**: `admin_logs` entries can only be created by verified admins and cannot be updated or deleted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated User Profile Read**: Anonymous client attempts `GET /users/client1` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: Authenticated `clientA` attempts `GET /users/clientB` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Authenticated `clientA` attempts `CREATE /users/clientA` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
4. **Ghost/Shadow Field Injection on Inquiry**: Public caller sends inquiry with extra `{ isApproved: true, adminNote: "hacked" }` -> `PERMISSION_DENIED`.
5. **Unverified Email Booking**: Signed-in user with `email_verified: false` attempts `CREATE /bookings/b1` -> `PERMISSION_DENIED`.
6. **Booking Spoofed Owner**: Verified `clientA` attempts `CREATE /bookings/b1` with `{ userId: "clientB" }` -> `PERMISSION_DENIED`.
7. **Booking Status Shortcutting**: Verified `clientA` attempts `CREATE /bookings/b1` with `{ status: "confirmed" }` -> `PERMISSION_DENIED`.
8. **Booking State Escalation Update**: Verified `clientA` attempts `UPDATE /bookings/b1` changing `status` from `pending` to `confirmed` -> `PERMISSION_DENIED`.
9. **Terminal State Mutation**: Verified `clientA` attempts `UPDATE /bookings/b1` when existing `status` is `done` -> `PERMISSION_DENIED`.
10. **Email Spoofing Admin Bypass**: Attacker signs in with email `ach271318@gmail.com` where `email_verified: false` and attempts `GET /inquiries` -> `PERMISSION_DENIED`.
11. **Query Scraping Without Filter**: Authenticated `clientA` executes `LIST /bookings` without owner scoping -> `PERMISSION_DENIED`.
12. **Resource Poisoning / Invalid ID**: Attacker attempts `CREATE /inquiries/bad$id..` or 50KB message string -> `PERMISSION_DENIED`.
