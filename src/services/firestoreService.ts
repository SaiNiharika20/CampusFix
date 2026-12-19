import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_DEPARTMENTS,
  VALIDATION_LIMITS,
} from "../constants";
import { auth, db, handleFirestoreError, OperationType, storage } from "../firebase";
import type {
  AdminMember,
  AppNotification,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintUpdate,
  Department,
  UserProfile,
} from "../types";

// Helper to sort documents with Firestore Timestamps descending
function getMillis(ts?: { toDate?: () => Date; seconds?: number } | null): number {
  if (!ts) return 0;
  if (typeof ts.toDate === "function") return ts.toDate().getTime();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

export function sortByCreatedDesc<T extends { createdAt?: { toDate?: () => Date; seconds?: number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
}

export function sortByCreatedAsc<T extends { createdAt?: { toDate?: () => Date; seconds?: number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
}

// ------------------------------------------------------------------
// Users & Admins
// ------------------------------------------------------------------
export async function checkIsAdminInDb(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const snap = await getDoc(doc(db, "admins", uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  emailVerified: boolean,
  extra?: { studentIdNumber?: string; department?: string; phone?: string }
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const refDoc = doc(db, "users", uid);
    const snap = await getDoc(refDoc);
    const isAdmin = await checkIsAdminInDb(uid, email, emailVerified);

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        // Keep role accurate when bootstrap admin logs in
        role: isAdmin ? "admin" : data.role,
      };
    }

    const safeName = (displayName || email.split("@")[0] || "Campus User").trim().slice(0, VALIDATION_LIMITS.NAME_MAX);
    const newProfile: Record<string, unknown> = {
      uid,
      displayName: safeName.length >= 2 ? safeName : "Campus User",
      email: email.trim().toLowerCase().slice(0, VALIDATION_LIMITS.EMAIL_MAX),
      role: isAdmin ? "admin" : "student",
      studentIdNumber: (extra?.studentIdNumber ?? "").trim().slice(0, VALIDATION_LIMITS.STUDENT_ID_MAX),
      department: (extra?.department ?? "").trim().slice(0, 100),
      phone: (extra?.phone ?? "").trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (emailVerified) {
      await setDoc(refDoc, newProfile);
      const created = await getDoc(refDoc);
      return created.data() as UserProfile;
    }

    // Unverified email user: return in-memory preview profile until verified
    return {
      uid,
      displayName: newProfile.displayName as string,
      email: newProfile.email as string,
      role: "student",
      studentIdNumber: newProfile.studentIdNumber as string,
      department: newProfile.department as string,
      phone: newProfile.phone as string,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; studentIdNumber: string; department: string; phone: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      displayName: updates.displayName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
      studentIdNumber: updates.studentIdNumber.trim().slice(0, VALIDATION_LIMITS.STUDENT_ID_MAX),
      department: updates.department.trim().slice(0, 100),
      phone: updates.phone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = "users";
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAdmins(): Promise<AdminMember[]> {
  const path = "admins";
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => d.data() as AdminMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function grantAdminRole(member: { uid: string; email: string; displayName: string }): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error("Authentication required.");
  const path = `admins/${member.uid}`;
  try {
    await setDoc(doc(db, "admins", member.uid), {
      uid: member.uid.trim(),
      email: member.email.trim().toLowerCase(),
      displayName: member.displayName.trim().slice(0, 120),
      grantedBy: actorUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function revokeAdminRole(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, "admins", uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Departments
// ------------------------------------------------------------------
export async function listDepartments(): Promise<Department[]> {
  const path = "departments";
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Department);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function seedDefaultDepartments(): Promise<number> {
  const path = "departments";
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(50)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let count = 0;

    for (const dept of DEFAULT_DEPARTMENTS) {
      if (!existingIds.has(dept.id)) {
        batch.set(doc(db, path, dept.id), {
          ...dept,
          createdAt: serverTimestamp(),
        });
        count++;
      }
    }

    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function upsertDepartment(
  dept: Omit<Department, "createdAt">,
  isNew: boolean
): Promise<void> {
  const path = `departments/${dept.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, "departments", dept.id), {
        ...dept,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, "departments", dept.id), {
        name: dept.name.trim().slice(0, 100),
        headName: (dept.headName ?? "").trim().slice(0, 120),
        contactEmail: (dept.contactEmail ?? "").trim().slice(0, 180),
        description: (dept.description ?? "").trim().slice(0, 400),
        categories: (dept.categories ?? []).slice(0, 15),
        active: dept.active,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDepartment(departmentId: string): Promise<void> {
  const path = `departments/${departmentId}`;
  try {
    await deleteDoc(doc(db, "departments", departmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Image Upload (Firebase Storage with strict type & size checks)
// ------------------------------------------------------------------
export async function uploadComplaintImage(
  uid: string,
  complaintId: string,
  file: File
): Promise<{ url: string; name: string }> {
  if (!VALIDATION_LIMITS.IMAGE_ALLOWED_TYPES.includes(file.type as (typeof VALIDATION_LIMITS.IMAGE_ALLOWED_TYPES)[number])) {
    throw new Error("Only JPEG, PNG, and WebP images are permitted.");
  }
  if (file.size <= 0 || file.size > VALIDATION_LIMITS.IMAGE_MAX_BYTES) {
    throw new Error("Image file size must be under 5 MB.");
  }

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const safeFileName = `${complaintId}_${Date.now()}.${ext}`;
  const storageRef = ref(storage, `complaints/${uid}/${safeFileName}`);

  try {
    const result = await uploadBytes(storageRef, file, {
      contentType: file.type,
    });
    const url = await getDownloadURL(result.ref);
    return { url, name: file.name.slice(0, 180) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("storage/unauthorized") || msg.includes("storage/unknown") || msg.includes("bucket")) {
      throw new Error(
        "Firebase Storage upload is not enabled or authorized yet in the Firebase Console. You can submit the complaint without an image or enable Storage in your Firebase project."
      );
    }
    throw new Error(`Image upload failed: ${msg}`);
  }
}

// ------------------------------------------------------------------
// Complaints CRUD
// ------------------------------------------------------------------
export function subscribeStudentComplaints(
  uid: string,
  onData: (complaints: Complaint[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = "complaints";
  const q = query(collection(db, path), where("studentId", "==", uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Complaint);
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      onError(error);
    }
  );
}

export function subscribeAllComplaints(
  onData: (complaints: Complaint[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = "complaints";
  const q = query(collection(db, path), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Complaint);
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      onError(error);
    }
  );
}

export async function createComplaintRecord(input: {
  complaintId: string;
  referenceCode: string;
  profile: UserProfile;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  priority: ComplaintPriority;
  imageUrl?: string;
  imageName?: string;
  aiSuggestedCategory?: string;
  aiSuggestedPriority?: string;
  aiSummary?: string;
}): Promise<void> {
  const path = `complaints/${input.complaintId}`;
  try {
    const docData: Record<string, unknown> = {
      complaintId: input.complaintId,
      referenceCode: input.referenceCode,
      studentId: input.profile.uid,
      studentName: input.profile.displayName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX),
      studentEmail: input.profile.email.trim().toLowerCase().slice(0, VALIDATION_LIMITS.EMAIL_MAX),
      studentIdNumber: (input.profile.studentIdNumber ?? "").trim().slice(0, VALIDATION_LIMITS.STUDENT_ID_MAX),
      title: input.title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX),
      description: input.description.trim().slice(0, VALIDATION_LIMITS.DESC_MAX),
      category: input.category,
      location: input.location.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX),
      priority: input.priority,
      status: "Submitted" as ComplaintStatus,
      imageUrl: input.imageUrl ?? "",
      imageName: (input.imageName ?? "").slice(0, 200),
      assignedDepartment: "",
      adminRemarks: "",
      aiSuggestedCategory: (input.aiSuggestedCategory ?? "").slice(0, 60),
      aiSuggestedPriority: (input.aiSuggestedPriority ?? "").slice(0, 20),
      aiSummary: (input.aiSummary ?? "").slice(0, 600),
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, "complaints", input.complaintId), docData);

    // Record initial timeline event
    await addDoc(collection(db, "complaint_updates"), {
      complaintId: input.complaintId,
      studentId: input.profile.uid,
      authorId: input.profile.uid,
      authorName: input.profile.displayName,
      authorRole: "student",
      type: "created",
      message: `Complaint submitted under ${input.category} (${input.location}).`,
      newStatus: "Submitted",
      createdAt: serverTimestamp(),
    });

    // Confirmation notification for student
    await addDoc(collection(db, "notifications"), {
      userId: input.profile.uid,
      complaintId: input.complaintId,
      referenceCode: input.referenceCode,
      title: `Report submitted: ${input.referenceCode}`,
      message: `Your issue "${input.title.trim().slice(0, 80)}" is now awaiting review.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateStudentComplaint(
  complaintId: string,
  updates: {
    title: string;
    description: string;
    category: ComplaintCategory;
    location: string;
    priority: ComplaintPriority;
    imageUrl?: string;
    imageName?: string;
  }
): Promise<void> {
  const path = `complaints/${complaintId}`;
  try {
    const payload: Record<string, unknown> = {
      title: updates.title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX),
      description: updates.description.trim().slice(0, VALIDATION_LIMITS.DESC_MAX),
      category: updates.category,
      location: updates.location.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX),
      priority: updates.priority,
      updatedAt: serverTimestamp(),
    };
    if (updates.imageUrl !== undefined) {
      payload.imageUrl = updates.imageUrl;
      payload.imageName = (updates.imageName ?? "").slice(0, 200);
    }
    await updateDoc(doc(db, "complaints", complaintId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteComplaint(complaintId: string): Promise<void> {
  const path = `complaints/${complaintId}`;
  try {
    await deleteDoc(doc(db, "complaints", complaintId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminUpdateComplaint(input: {
  complaint: Complaint;
  adminProfile: UserProfile;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assignedDepartment: string;
  adminRemarks: string;
  aiSuggestedCategory?: string;
  aiSuggestedPriority?: string;
  aiSummary?: string;
}): Promise<void> {
  const { complaint, adminProfile } = input;
  const path = `complaints/${complaint.complaintId}`;

  try {
    const payload: Record<string, unknown> = {
      status: input.status,
      priority: input.priority,
      assignedDepartment: input.assignedDepartment.trim().slice(0, 120),
      adminRemarks: input.adminRemarks.trim().slice(0, VALIDATION_LIMITS.REMARKS_MAX),
      updatedAt: serverTimestamp(),
    };

    if (input.aiSuggestedCategory !== undefined) {
      payload.aiSuggestedCategory = input.aiSuggestedCategory.slice(0, 60);
    }
    if (input.aiSuggestedPriority !== undefined) {
      payload.aiSuggestedPriority = input.aiSuggestedPriority.slice(0, 20);
    }
    if (input.aiSummary !== undefined) {
      payload.aiSummary = input.aiSummary.slice(0, 600);
    }

    await updateDoc(doc(db, "complaints", complaint.complaintId), payload);

    const statusChanged = input.status !== complaint.status;
    const deptChanged = input.assignedDepartment.trim() !== (complaint.assignedDepartment ?? "").trim();
    const remarksChanged = input.adminRemarks.trim() !== (complaint.adminRemarks ?? "").trim();

    if (statusChanged) {
      await addDoc(collection(db, "complaint_updates"), {
        complaintId: complaint.complaintId,
        studentId: complaint.studentId,
        authorId: adminProfile.uid,
        authorName: adminProfile.displayName,
        authorRole: "admin",
        type: "status_change",
        previousStatus: complaint.status,
        newStatus: input.status,
        message: remarksChanged && input.adminRemarks.trim()
          ? `Status updated from ${complaint.status} to ${input.status}. Note: ${input.adminRemarks.trim().slice(0, 900)}`
          : `Status updated from ${complaint.status} to ${input.status}.`,
        createdAt: serverTimestamp(),
      });
    } else if (deptChanged && input.assignedDepartment.trim()) {
      await addDoc(collection(db, "complaint_updates"), {
        complaintId: complaint.complaintId,
        studentId: complaint.studentId,
        authorId: adminProfile.uid,
        authorName: adminProfile.displayName,
        authorRole: "admin",
        type: "assignment",
        message: `Assigned to ${input.assignedDepartment.trim()}.`,
        createdAt: serverTimestamp(),
      });
    } else if (remarksChanged && input.adminRemarks.trim()) {
      await addDoc(collection(db, "complaint_updates"), {
        complaintId: complaint.complaintId,
        studentId: complaint.studentId,
        authorId: adminProfile.uid,
        authorName: adminProfile.displayName,
        authorRole: "admin",
        type: "admin_remark",
        message: input.adminRemarks.trim().slice(0, VALIDATION_LIMITS.COMMENT_MAX),
        createdAt: serverTimestamp(),
      });
    }

    // Notify student when status, assignment, or remark updates
    if (statusChanged || deptChanged || (remarksChanged && input.adminRemarks.trim())) {
      const notifTitle = statusChanged
        ? `${complaint.referenceCode} is now ${input.status}`
        : deptChanged
          ? `${complaint.referenceCode} assigned`
          : `New remark on ${complaint.referenceCode}`;

      const notifMsg = statusChanged
        ? `Administrator updated your complaint status to "${input.status}".`
        : deptChanged
          ? `Assigned to ${input.assignedDepartment.trim()}.`
          : input.adminRemarks.trim().slice(0, 220);

      await addDoc(collection(db, "notifications"), {
        userId: complaint.studentId,
        complaintId: complaint.complaintId,
        referenceCode: complaint.referenceCode,
        title: notifTitle.slice(0, 140),
        message: notifMsg.slice(0, 500),
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Complaint Timeline Updates / Comments
// ------------------------------------------------------------------
export function subscribeComplaintUpdates(
  complaintId: string,
  studentId: string,
  isAdmin: boolean,
  onData: (updates: ComplaintUpdate[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = "complaint_updates";
  // Admin can query by complaintId directly; students must include studentId filter to satisfy rules
  const q = isAdmin
    ? query(collection(db, path), where("complaintId", "==", complaintId), limit(100))
    : query(
        collection(db, path),
        where("complaintId", "==", complaintId),
        where("studentId", "==", studentId),
        limit(100)
      );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as ComplaintUpdate) }));
      onData(sortByCreatedAsc(items));
    },
    (error) => onError(error)
  );
}

export async function addComplaintComment(input: {
  complaint: Complaint;
  profile: UserProfile;
  isAdmin: boolean;
  message: string;
}): Promise<void> {
  const path = "complaint_updates";
  try {
    const clean = input.message.trim().slice(0, VALIDATION_LIMITS.COMMENT_MAX);
    if (!clean) throw new Error("Comment cannot be empty.");

    await addDoc(collection(db, path), {
      complaintId: input.complaint.complaintId,
      studentId: input.complaint.studentId,
      authorId: input.profile.uid,
      authorName: input.profile.displayName,
      authorRole: input.isAdmin ? "admin" : "student",
      type: input.isAdmin ? "admin_remark" : "comment",
      message: clean,
      createdAt: serverTimestamp(),
    });

    if (input.isAdmin && input.complaint.studentId !== input.profile.uid) {
      await addDoc(collection(db, "notifications"), {
        userId: input.complaint.studentId,
        complaintId: input.complaint.complaintId,
        referenceCode: input.complaint.referenceCode,
        title: `New admin reply on ${input.complaint.referenceCode}`,
        message: clean.slice(0, 220),
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ------------------------------------------------------------------
// Notifications
// ------------------------------------------------------------------
export function subscribeNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = "notifications";
  const q = query(collection(db, path), where("userId", "==", uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as AppNotification) }));
      onData(sortByCreatedDesc(list));
    },
    (error) => onError(error)
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, "notifications", notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(items: AppNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.read && n.id);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, "notifications", n.id!), { read: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, "notifications");
  }
}

// ------------------------------------------------------------------
// Clearly-Labeled Admin Demo Seed (Explicit Button Only, <= 10 docs)
// ------------------------------------------------------------------
export async function seedDemoComplaints(adminProfile: UserProfile): Promise<number> {
  const path = "complaints";
  const demoSamples: Array<{
    complaintId: string;
    referenceCode: string;
    title: string;
    description: string;
    category: ComplaintCategory;
    location: string;
    priority: ComplaintPriority;
    status: ComplaintStatus;
    assignedDepartment: string;
    adminRemarks: string;
  }> = [
    {
      complaintId: "demo_cmp_001",
      referenceCode: "CF-DEMO-101",
      title: "Projector flickering in Lecture Hall A-204",
      description:
        "The ceiling-mounted HDMI projector intermittently cuts out every few minutes during morning classes, disrupting slides and code demos.",
      category: "Classroom",
      location: "Academic Block A — Room 204",
      priority: "Medium",
      status: "In Progress",
      assignedDepartment: "IT & Network Operations",
      adminRemarks: "Replacement HDMI amplifier ordered; technician scheduled for afternoon slot.",
    },
    {
      complaintId: "demo_cmp_002",
      referenceCode: "CF-DEMO-102",
      title: "Water cooler leaking on second floor corridor",
      description:
        "Continuous dripping from the cold-water tap outlet is pooling across the tile walkway near the east stairwell, creating a slip hazard.",
      category: "Water Supply",
      location: "Engineering Wing C — 2nd Floor",
      priority: "High",
      status: "Assigned",
      assignedDepartment: "Plumbing & Water Works",
      adminRemarks: "Caution cone placed; valve gasket replacement assigned to team B.",
    },
    {
      complaintId: "demo_cmp_003",
      referenceCode: "CF-DEMO-103",
      title: "Weak Wi-Fi signal in Library quiet zone",
      description:
        "Students seated along the north reading tables experience frequent disconnects on EduCampus Wi-Fi throughout peak study hours.",
      category: "Wi-Fi / Internet",
      location: "Central Library — 2nd Floor Mezzanine",
      priority: "Medium",
      status: "Under Review",
      assignedDepartment: "",
      adminRemarks: "Checking AP load logs from the past 7 days.",
    },
    {
      complaintId: "demo_cmp_004",
      referenceCode: "CF-DEMO-104",
      title: "Flickering tube lights in North Hostel wing B",
      description:
        "Three corridor LED fixtures outside rooms B-112 to B-118 flicker constantly after sunset and need ballast replacement.",
      category: "Electricity",
      location: "North Boys Hostel — Wing B",
      priority: "Low",
      status: "Resolved",
      assignedDepartment: "Electrical & Power Maintenance",
      adminRemarks: "All three LED battens replaced and tested on full load.",
    },
    {
      complaintId: "demo_cmp_005",
      referenceCode: "CF-DEMO-105",
      title: "Broken latch on Lab 3 safety cabinet",
      description:
        "The metal latch on the equipment storage cabinet in Chemistry Lab 3 does not lock securely after practical sessions.",
      category: "Laboratory",
      location: "Science & Research Lab Complex — Lab 3",
      priority: "High",
      status: "Submitted",
      assignedDepartment: "",
      adminRemarks: "",
    },
    {
      complaintId: "demo_cmp_006",
      referenceCode: "CF-DEMO-106",
      title: "Overflowing recycling bins near cafeteria exit",
      description:
        "Paper and plastic recycling bins outside the east cafeteria exit remain full after lunch rush and need an additional collection cycle.",
      category: "Cleanliness",
      location: "Cafeteria & Dining Hall — East Exit",
      priority: "Low",
      status: "Resolved",
      assignedDepartment: "Sanitation & Housekeeping",
      adminRemarks: "Added 2:30 PM midday clearing shift.",
    },
  ];

  try {
    const existingIds = new Set(
      (await getDocs(query(collection(db, path), where("isDemo", "==", true), limit(20)))).docs.map(
        (d) => d.id
      )
    );
    const batch = writeBatch(db);
    let created = 0;

    for (const s of demoSamples) {
      if (existingIds.has(s.complaintId)) continue;
      batch.set(doc(db, path, s.complaintId), {
        ...s,
        studentId: adminProfile.uid,
        studentName: "Demo Student Record",
        studentEmail: adminProfile.email,
        studentIdNumber: "DEMO-2026",
        imageUrl: "",
        imageName: "",
        aiSuggestedCategory: s.category,
        aiSuggestedPriority: s.priority,
        aiSummary: `Demo sample issue in ${s.location}.`,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created++;
    }

    if (created > 0) {
      await batch.commit();
    }
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearDemoComplaints(): Promise<number> {
  const path = "complaints";
  try {
    const snap = await getDocs(query(collection(db, path), where("isDemo", "==", true), limit(50)));
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
    return snap.docs.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
