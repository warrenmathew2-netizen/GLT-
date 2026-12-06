/**
 * Security Rules Verification Specification for Global Legal Translations.
 * Documents and verifies the 12 "Dirty Dozen" adversarial payloads that must
 * return PERMISSION_DENIED under firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: "create" | "update" | "get" | "list" | "delete";
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expectedResult: "PERMISSION_DENIED";
  blockingRule: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Self-Admin Escalation on User Create",
    path: "/users/attacker1",
    operation: "create",
    actor: { uid: "attacker1", email: "attacker@example.com", email_verified: true },
    payload: { uid: "attacker1", role: "super_admin", status: "active" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "incoming().role == 'customer' && incoming().status == 'active'",
  },
  {
    id: 2,
    name: "Shadow Ghost Field Injection on User Update",
    path: "/users/u1",
    operation: "update",
    actor: { uid: "u1", email: "u1@example.com", email_verified: true },
    payload: { isVerified: true, role: "admin" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "affectedKeys().hasOnly(['name', 'country', 'currency', 'frequentLanguages', 'freeTrialWordsUsed', 'updatedAt'])",
  },
  {
    id: 3,
    name: "Cross-User PII Read on Translator Profile",
    path: "/translator_profiles/t1",
    operation: "get",
    actor: { uid: "u2", email: "u2@example.com", email_verified: true },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "isOwner(userId) || isAdmin()",
  },
  {
    id: 4,
    name: "Unverified Admin Email Spoof on Pricing Config",
    path: "/pricing_config/default",
    operation: "update",
    actor: { uid: "spoof", email: "warrenmathew2@gmail.com", email_verified: false },
    payload: { usdPerWord: 0.0001 },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "request.auth.token.email_verified == true",
  },
  {
    id: 5,
    name: "Self-Approved Translator with Fabricated Balance",
    path: "/translator_profiles/t1",
    operation: "create",
    actor: { uid: "t1", email: "t1@example.com", email_verified: true },
    payload: { verificationStatus: "APPROVED", earningsBalance: 50000 },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "incoming().verificationStatus == 'PENDING_VERIFICATION' && incoming().earningsBalance == 0",
  },
  {
    id: 6,
    name: "Pending Translator Claiming Open Job",
    path: "/jobs/job-101",
    operation: "update",
    actor: { uid: "pendingTranslator", email: "pt@example.com", email_verified: true },
    payload: { status: "assigned", assignedTranslatorId: "pendingTranslator" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "isApprovedTranslator()",
  },
  {
    id: 7,
    name: "Race Condition Double-Claim on Assigned Job",
    path: "/jobs/job-101",
    operation: "update",
    actor: { uid: "t2", email: "t2@example.com", email_verified: true },
    payload: { status: "assigned", assignedTranslatorId: "t2" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "existing().status == 'open' && existing().assignedTranslatorId == '' && incoming().version == existing().version + 1",
  },
  {
    id: 8,
    name: "Orphaned Job Referencing Non-Existent Order",
    path: "/jobs/job-orphan",
    operation: "create",
    actor: { uid: "u1", email: "u1@example.com", email_verified: true },
    payload: { orderId: "non-existent-order", customerId: "u1" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "exists(/databases/$(database)/documents/orders/$(incoming().orderId))",
  },
  {
    id: 9,
    name: "Unassigned Translator Reading Private Legal Order",
    path: "/orders/order-55",
    operation: "get",
    actor: { uid: "t2", email: "t2@example.com", email_verified: true },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "resource.data.customerId == request.auth.uid || resource.data.assignedTranslatorId == request.auth.uid || isAdmin()",
  },
  {
    id: 10,
    name: "Terminal State Modification on Completed Job",
    path: "/jobs/job-101",
    operation: "update",
    actor: { uid: "t1", email: "t1@example.com", email_verified: true },
    payload: { status: "open" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "existing().status != 'completed'",
  },
  {
    id: 11,
    name: "Audit Log Tampering / Deletion",
    path: "/audit_logs/log-1",
    operation: "delete",
    actor: { uid: "admin1", email: "warrenmathew2@gmail.com", email_verified: true },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "allow update, delete: if false",
  },
  {
    id: 12,
    name: "Document ID Poisoning with Invalid Characters",
    path: "/orders/../../../etc/passwd",
    operation: "create",
    actor: { uid: "u1", email: "u1@example.com", email_verified: true },
    payload: { title: "Bad ID" },
    expectedResult: "PERMISSION_DENIED",
    blockingRule: "isValidId(orderId)",
  },
];
