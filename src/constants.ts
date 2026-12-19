import type { ComplaintCategory, ComplaintPriority, ComplaintStatus, Department } from "./types";

export const BOOTSTRAP_ADMIN_EMAIL = "psainiharika2005@gmail.com";

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  "Electricity",
  "Water Supply",
  "Classroom",
  "Laboratory",
  "Washroom",
  "Hostel",
  "Wi-Fi / Internet",
  "Cleanliness",
  "Library",
  "Infrastructure",
  "Other",
];

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = ["Low", "Medium", "High"];

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  "Submitted",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolved",
  "Rejected",
];

export const WORKFLOW_ORDER: ComplaintStatus[] = [
  "Submitted",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolved",
];

export const CAMPUS_BUILDINGS: string[] = [
  "Academic Block A",
  "Academic Block B",
  "Engineering Wing C",
  "Science & Research Lab Complex",
  "Central Library",
  "Computer Center",
  "North Boys Hostel",
  "South Girls Hostel",
  "Main Auditorium",
  "Student Activity Center",
  "Cafeteria & Dining Hall",
  "Sports Complex",
  "Administration Building",
  "Campus Grounds & Parking",
];

export const ACADEMIC_DEPARTMENTS: string[] = [
  "Computer Science & Engineering",
  "Information Technology",
  "Electronics & Communication",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Biotechnology",
  "Business Administration",
  "Physics & Applied Sciences",
  "Architecture",
  "Campus Administration",
];

export const DEFAULT_DEPARTMENTS: Omit<Department, "createdAt">[] = [
  {
    id: "dept_electrical",
    name: "Electrical & Power Maintenance",
    headName: "R. Deshmukh",
    contactEmail: "electrical@campusfix.edu",
    description: "Handles power outages, lighting fixtures, fans, AC units, generators, and wiring safety.",
    categories: ["Electricity", "Classroom", "Infrastructure"],
    active: true,
  },
  {
    id: "dept_plumbing",
    name: "Plumbing & Water Works",
    headName: "M. Iyer",
    contactEmail: "water@campusfix.edu",
    description: "Manages drinking water dispensers, pipe leaks, washroom fixtures, tanks, and drainage.",
    categories: ["Water Supply", "Washroom", "Hostel"],
    active: true,
  },
  {
    id: "dept_it",
    name: "IT & Network Operations",
    headName: "S. Kulkarni",
    contactEmail: "network@campusfix.edu",
    description: "Supports campus Wi-Fi access points, LAN ports, classroom projectors, and lab workstations.",
    categories: ["Wi-Fi / Internet", "Laboratory", "Library"],
    active: true,
  },
  {
    id: "dept_housekeeping",
    name: "Sanitation & Housekeeping",
    headName: "A. Nair",
    contactEmail: "sanitation@campusfix.edu",
    description: "Oversees classroom cleanliness, waste collection, washroom hygiene, and hostel corridors.",
    categories: ["Cleanliness", "Washroom", "Hostel"],
    active: true,
  },
  {
    id: "dept_civil",
    name: "Civil & Infrastructure Services",
    headName: "K. Verma",
    contactEmail: "civil@campusfix.edu",
    description: "Repairs furniture, doors, windows, flooring, roof seepage, pathways, and structural wear.",
    categories: ["Infrastructure", "Classroom", "Library", "Other"],
    active: true,
  },
  {
    id: "dept_hostel",
    name: "Hostel Facilities Office",
    headName: "P. Sharma",
    contactEmail: "hostel@campusfix.edu",
    description: "Coordinates student residence maintenance, dining hall issues, and residential security lighting.",
    categories: ["Hostel", "Water Supply", "Electricity"],
    active: true,
  },
];

// Synced verbatim with firebase-blueprint.json limits
export const VALIDATION_LIMITS = {
  TITLE_MIN: 5,
  TITLE_MAX: 140,
  DESC_MIN: 15,
  DESC_MAX: 2000,
  LOCATION_MIN: 3,
  LOCATION_MAX: 180,
  NAME_MIN: 2,
  NAME_MAX: 120,
  EMAIL_MAX: 180,
  STUDENT_ID_MAX: 40,
  PHONE_MAX: 30,
  REMARKS_MAX: 1500,
  COMMENT_MIN: 1,
  COMMENT_MAX: 1200,
  IMAGE_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  IMAGE_ALLOWED_TYPES: ["image/jpeg", "image/jpg", "image/png", "image/webp"],
} as const;

export const STATUS_STYLES: Record<
  ComplaintStatus,
  { bg: string; text: string; border: string; bar: string; label: string }
> = {
  Submitted: {
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-300",
    bar: "#475569",
    label: "Submitted",
  },
  "Under Review": {
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
    bar: "#D97706",
    label: "Under Review",
  },
  Assigned: {
    bg: "bg-sky-50",
    text: "text-sky-800",
    border: "border-sky-200",
    bar: "#0284C7",
    label: "Assigned",
  },
  "In Progress": {
    bg: "bg-teal-50",
    text: "text-teal-800",
    border: "border-teal-200",
    bar: "#0D9488",
    label: "In Progress",
  },
  Resolved: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
    bar: "#059669",
    label: "Resolved",
  },
  Rejected: {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
    bar: "#DC2626",
    label: "Rejected",
  },
};

export const PRIORITY_STYLES: Record<
  ComplaintPriority,
  { text: string; bg: string; border: string; dot: string }
> = {
  Low: {
    text: "text-slate-700",
    bg: "bg-slate-100",
    border: "border-slate-200",
    dot: "#64748B",
  },
  Medium: {
    text: "text-amber-800",
    bg: "bg-amber-50",
    border: "border-amber-200",
    dot: "#D97706",
  },
  High: {
    text: "text-rose-800",
    bg: "bg-rose-50",
    border: "border-rose-200",
    dot: "#DC2626",
  },
};

export const HERO_IMAGE = "/src/assets/images/campus_hero_1797682399540.jpg";
export const LAB_IMAGE = "/src/assets/images/campus_lab_1797682400510.jpg";
export const LIBRARY_IMAGE = "/src/assets/images/campus_library_1797682400219.jpg";
