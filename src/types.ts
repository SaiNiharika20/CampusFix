export type UserRole = "student" | "admin";

export type ComplaintCategory =
  | "Electricity"
  | "Water Supply"
  | "Classroom"
  | "Laboratory"
  | "Washroom"
  | "Hostel"
  | "Wi-Fi / Internet"
  | "Cleanliness"
  | "Library"
  | "Infrastructure"
  | "Other";

export type ComplaintPriority = "Low" | "Medium" | "High";

export type ComplaintStatus =
  | "Submitted"
  | "Under Review"
  | "Assigned"
  | "In Progress"
  | "Resolved"
  | "Rejected";

export type ComplaintUpdateType =
  | "created"
  | "comment"
  | "status_change"
  | "assignment"
  | "admin_remark";

export interface FirestoreTimestampLike {
  toDate?: () => Date;
  seconds?: number;
  nanoseconds?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  studentIdNumber?: string;
  department?: string;
  phone?: string;
  createdAt?: FirestoreTimestampLike | null;
  updatedAt?: FirestoreTimestampLike | null;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName?: string;
  grantedBy: string;
  createdAt?: FirestoreTimestampLike | null;
}

export interface Department {
  id: string;
  name: string;
  headName?: string;
  contactEmail?: string;
  description?: string;
  categories?: string[];
  active: boolean;
  createdAt?: FirestoreTimestampLike | null;
}

export interface Complaint {
  complaintId: string;
  referenceCode: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentIdNumber?: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  imageUrl?: string;
  imageName?: string;
  assignedDepartment?: string;
  adminRemarks?: string;
  aiSuggestedCategory?: string;
  aiSuggestedPriority?: string;
  aiSummary?: string;
  isDemo?: boolean;
  createdAt?: FirestoreTimestampLike | null;
  updatedAt?: FirestoreTimestampLike | null;
}

export interface ComplaintUpdate {
  id?: string;
  complaintId: string;
  studentId: string;
  authorId: string;
  authorName: string;
  authorRole: "student" | "admin";
  type: ComplaintUpdateType;
  message: string;
  previousStatus?: string;
  newStatus?: string;
  createdAt?: FirestoreTimestampLike | null;
}

export interface AppNotification {
  id?: string;
  userId: string;
  complaintId?: string;
  referenceCode?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt?: FirestoreTimestampLike | null;
}

export interface AiClassificationResult {
  suggestedCategory: ComplaintCategory;
  suggestedPriority: ComplaintPriority;
  summary: string;
  recommendedDepartment: string;
  rationale: string;
}

export type AppToastType = "success" | "error" | "info";

export interface AppToast {
  id: string;
  type: AppToastType;
  title: string;
  message?: string;
}
