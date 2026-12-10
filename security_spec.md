# EIE LEARN Security Specification

## 1. Data Invariants
1. **Strict Role Separation**: Only verified administrators (`bossy2812@gmail.com` or UIDs registered in `/admins/{uid}`) may create, update, publish, unpublish, or delete courses, learning materials, announcements, or activity logs.
2. **Self-Registration Guard**: On `/users/{userId}` creation by a non-admin user, `userId` must equal `request.auth.uid`, `role` must strictly be `'student'`, and `status` must strictly be `'active'`.
3. **Immutable Audit Fields**: `uid`, `email`, `role`, `status`, and `createdAt` cannot be modified by students on their own `/users/{userId}` profile.
4. **Published-Only Student Visibility**: Active students (`status == 'active'`) may only read/list `/materials` where `isPublished == true`, `/announcements` where `isPublished == true`, and `/courses` where `status == 'active'`.
5. **Suspended Student Lockout**: Suspended students (`status == 'suspended'`) are denied reads on courses, materials, and announcements.
6. **PII Isolation**: `/users/{userId}` contains email and student ID; non-admins may only `get` their own document and are blocked from `list` queries on `/users`.
7. **Referential Integrity**: Every `/materials/{materialId}` must reference an existing `/courses/{courseId}` via `exists()`.
8. **Temporal Integrity & Path Hardening**: All `createdAt` and `updatedAt` timestamps must match `request.time`. Every single-doc path variable must pass `isValidId()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promotion on Sign-Up**: Student creates `/users/stu1` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Role Escalation on Profile Update**: Student updates `/users/stu1` changing `role` from `"student"` to `"admin"` -> `PERMISSION_DENIED`.
3. **Self-Unsuspend**: Suspended student updates `/users/stu1` changing `status` to `"active"` -> `PERMISSION_DENIED`.
4. **PII Directory Scraping**: Student executes `list` on `/users` -> `PERMISSION_DENIED`.
5. **Cross-Student PII Read**: Student A executes `get` on `/users/stuB` -> `PERMISSION_DENIED`.
6. **Student Material Upload**: Student attempts `create` on `/materials/mat1` -> `PERMISSION_DENIED`.
7. **Student Material Deletion**: Student attempts `delete` on `/materials/mat1` -> `PERMISSION_DENIED`.
8. **Unpublished Material Leak**: Student queries `/materials` with `isPublished == false` -> `PERMISSION_DENIED`.
9. **Ghost Field Shadow Write**: Admin or student creates `/courses/c1` with an extra undeclared field `isFeatured: true` -> `PERMISSION_DENIED`.
10. **Orphaned Material Creation**: Admin creates `/materials/mat2` with non-existent `courseId: "missing-course"` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Admin creates `/announcements/ann1` with client-supplied past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Unverified Email Spoof**: User with `email: "bossy2812@gmail.com"` and `email_verified: false` attempts admin write -> `PERMISSION_DENIED`.
