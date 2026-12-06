# Global Legal Translations — Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Identity & Privilege Isolation**: Users can only create their own `/users/{uid}` document with `role == "customer"` and `status == "active"`. Self-promotion to `translator`, `admin`, or `super_admin` is blocked.
2. **Translator Approval Gate**: A translator profile created at `/translator_profiles/{uid}` must start with `verificationStatus == "PENDING_VERIFICATION"`, `ndaAccepted == true`, `earningsBalance == 0`, and `completedJobsCount == 0`. Only an Admin can transition `verificationStatus` to `APPROVED`, `REJECTED`, or `SUSPENDED`.
3. **Order Access Isolation**: Customers can only read or list their own orders (`customerId == request.auth.uid`). Approved translators can only read or update an order when `assignedTranslatorId == request.auth.uid`.
4. **Atomic Job Locking**: A Phase 2 `/jobs/{jobId}` document must reference an existing `/orders/{orderId}` owned by the creator. Only an `APPROVED` translator can claim an `open` job, and only when `existing().status == "open"` and `incoming().version == existing().version + 1` in the same atomic transaction updating the parent order (`getAfter`).
5. **Terminal State Locking**: Completed jobs (`status == "completed"`) and delivered orders (`phase2Status == "delivered"`) cannot be modified by non-admins.
6. **Immutable Audit Trail**: `/audit_logs/{logId}` documents are append-only (`update` and `delete` always denied) and readable only by Admins.
7. **Strict Server Timestamps & Boundaries**: All `createdAt`, `updatedAt`, `ndaSignedAt`, and `timestamp` fields must equal `request.time`. All document IDs satisfy `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all strings/lists have strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Unprivileged user creates `/users/u1` with `{ "role": "super_admin", ... }`.
2. **Shadow Field Injection on User**: User updates `/users/u1` adding ghost field `{ "isVerified": true }`.
3. **PII Cross-Read**: User `u2` calls `get` on `/users/u1` or `/translator_profiles/u1`.
4. **Unverified Email Spoofing**: Token has `email: "warrenmathew2@gmail.com"` with `email_verified: false` attempting admin write to `/pricing_config/default`.
5. **Self-Approved Translator**: Applicant creates `/translator_profiles/t1` with `{ "verificationStatus": "APPROVED", "earningsBalance": 50000 }`.
6. **Unapproved Translator Claiming Job**: Translator with `PENDING_VERIFICATION` attempts to claim `/jobs/job-1`.
7. **Double-Claim Race Condition**: Translator `t2` attempts to overwrite `assignedTranslatorId` on `/jobs/job-1` already in `status: "assigned"`.
8. **Orphaned Job Creation**: Customer creates `/jobs/job-orphan` referencing non-existent `orderId: "fake-order"`.
9. **Unauthorized Order File Peek**: Approved translator attempts `get` on `/orders/order-1` where `assignedTranslatorId != request.auth.uid`.
10. **Terminal Job Re-Open**: Translator attempts to edit `/jobs/job-1` after `status == "completed"`.
11. **Backdated Audit Log / Audit Tampering**: Actor attempts to `update` or `delete` `/audit_logs/log-1` or submit a forged client timestamp.
12. **ID Poisoning & Payload Bloat**: Attacker attempts `create` on `/orders/<200-char-invalid-id!@#>` or sends a 2MB string in `title`.
