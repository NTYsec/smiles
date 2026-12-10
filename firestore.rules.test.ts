// Phase 0 Security Rules Verification Spec for EIE LEARN
// Verifies that all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: 'student' | 'suspended_student' | 'unverified_admin' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Promotion on Sign-Up',
    actor: 'student',
    operation: 'create',
    path: '/users/stu_1',
    payload: { uid: 'stu_1', role: 'admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Role Escalation on Profile Update',
    actor: 'student',
    operation: 'update',
    path: '/users/stu_1',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Unsuspend',
    actor: 'suspended_student',
    operation: 'update',
    path: '/users/stu_2',
    payload: { status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Directory Scraping',
    actor: 'student',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-Student PII Read',
    actor: 'student',
    operation: 'get',
    path: '/users/stu_2',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Student Material Upload',
    actor: 'student',
    operation: 'create',
    path: '/materials/mat_1',
    payload: { title: 'Unauthorized Note', courseId: 'eee301' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Student Material Deletion',
    actor: 'student',
    operation: 'delete',
    path: '/materials/mat_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unpublished Material Leak',
    actor: 'student',
    operation: 'list',
    path: '/materials?isPublished=false',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Ghost Field Shadow Write',
    actor: 'admin',
    operation: 'create',
    path: '/courses/eee301',
    payload: { code: 'EEE 301', isFeatured: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Material Creation',
    actor: 'admin',
    operation: 'create',
    path: '/materials/mat_orphan',
    payload: { courseId: 'nonexistent_course' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    actor: 'admin',
    operation: 'create',
    path: '/announcements/ann_1',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified Email Spoof',
    actor: 'unverified_admin',
    operation: 'create',
    path: '/courses/eee999',
    payload: { code: 'EEE 999' },
    expected: 'PERMISSION_DENIED',
  },
];
