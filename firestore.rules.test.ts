/**
 * Security Rule Verification Harness for VISARA Firestore Rules.
 * Covers the Dirty Dozen adversarial payloads from security_spec.md.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated Create on /tasks', collection: 'tasks', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Read on /workspaces', collection: 'workspaces', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Owner UID Spoofing on /leads create', collection: 'leads', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Field Injection (isAdmin: true) on /tasks', collection: 'tasks', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Owner Reassignment on /paymentProfiles update', collection: 'paymentProfiles', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unfiltered Cross-Tenant List on /leads', collection: 'leads', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Document ID Length Poisoning (>128 chars)', collection: 'tasks', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'String Payload Overflow on /knowledgeBase', collection: 'knowledgeBase', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Subcollection Master Gate Bypass on /conversations/messages', collection: 'messages', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Audit Log Deletion/Mutation on /activityLogs', collection: 'activityLogs', op: 'delete', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Client-Forged createdAt Timestamp on /followups', collection: 'followups', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Terminal Completed Task State Regression', collection: 'tasks', op: 'update', expected: 'PERMISSION_DENIED' },
] as const;
