# Campus Fix — Security Specification

## 1. Data Invariants
1. **Identity & RBAC**: Every student profile (`/users/{uid}`) is created with `role: "student"` unless the caller is verified as an admin via `psainiharika2005@gmail.com` (`email_verified == true`) or `/admins/{uid}`. Students can never self-assign or escalate `role`.
2. **Ownership Isolation**: Students may only `get`, `list`, `update`, or `delete` their own `/complaints`, `/complaint_updates`, and `/notifications` documents.
3. **Immutable Fields**: `complaintId`, `referenceCode`, `studentId`, and `createdAt` cannot be modified after creation.
4. **Pending-Only Student Editing**: Students may edit (`title`, `description`, `category`, `location`, `priority`, `imageUrl`, `imageName`) or withdraw (`delete`) a complaint **only** while its status is `Submitted`.
5. **Admin-Only Workflow Fields**: Only admins may modify `status`, `assignedDepartment`, and `adminRemarks`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
7. **PII Isolation**: User emails, phone numbers, and student ID numbers are restricted to `isOwner(uid) || isAdmin()`.
8. **Server-Side AI Proxy**: Gemini API requests run exclusively on the Express backend (`/api/ai/classify`), guarded by `firebase-admin/auth` `verifyIdToken(token)`.

## 2. Dirty Dozen Negative Test Cases
1. Student tries to create `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
2. Student tries to update own `/users/{uid}` to change `role` to `"admin"` -> `PERMISSION_DENIED`.
3. Student tries to read another student's `/complaints/{id}` -> `PERMISSION_DENIED`.
4. Student tries to list `/complaints` without `where('studentId', '==', uid)` -> `PERMISSION_DENIED`.
5. Student tries to update `status` to `"Resolved"` on own complaint -> `PERMISSION_DENIED`.
6. Student tries to update `title` on own complaint after status becomes `"Under Review"` -> `PERMISSION_DENIED`.
7. Student tries to delete own complaint after status becomes `"Assigned"` -> `PERMISSION_DENIED`.
8. Student tries to forge `authorRole: "admin"` or `type: "status_change"` in `/complaint_updates` -> `PERMISSION_DENIED`.
9. Unverified email user attempts to spoof admin email (`email_verified: false`) -> `PERMISSION_DENIED`.
10. Attacker submits a 1.5KB junk document ID or shadow field (`isVerified: true`) -> `PERMISSION_DENIED`.
11. Attacker submits a `javascript:` URI in `imageUrl` -> `PERMISSION_DENIED`.
12. Attacker supplies forged client timestamp `createdAt != request.time` -> `PERMISSION_DENIED`.
