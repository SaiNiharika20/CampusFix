import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AdminAccessPanel } from "./components/AdminAccessPanel";
import { AdminDashboard } from "./components/AdminDashboard";
import { AdminDepartmentsPanel } from "./components/AdminDepartmentsPanel";
import { AppShell } from "./components/AppShell";
import { AuthView } from "./components/AuthView";
import { ComplaintDetailView } from "./components/ComplaintDetailView";
import { ComplaintFormModal } from "./components/ComplaintFormModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LandingPage } from "./components/LandingPage";
import { ProfileView } from "./components/ProfileView";
import { StudentDashboard } from "./components/StudentDashboard";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider, useToast } from "./context/ToastContext";
import { extractFriendlyErrorMessage } from "./firebase";
import {
  listDepartments,
  subscribeAllComplaints,
  subscribeNotifications,
  subscribeStudentComplaints,
} from "./services/firestoreService";
import type { AppNotification, Complaint, Department } from "./types";

function CampusFixWorkspace() {
  const { user, profile, isAdmin, authReady, activeViewMode } = useAuth();
  const { showToast } = useToast();

  const [authScreen, setAuthScreen] = useState<null | "login" | "register" | "admin">(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [complaintsLoading, setComplaintsLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingComplaint, setEditingComplaint] = useState<Complaint | null>(null);

  const isAdminMode = isAdmin && activeViewMode === "admin";

  // Keep default tab synchronized with view mode
  useEffect(() => {
    setSelectedComplaintId(null);
    setActiveTab(isAdminMode ? "overview" : "dashboard");
  }, [isAdminMode]);

  const loadDepartments = useCallback(async () => {
    if (!user) return;
    try {
      const list = await listDepartments();
      setDepartments(list);
    } catch (err) {
      console.warn("Could not load departments:", err);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady || !user) return;
    void loadDepartments();
  }, [authReady, user, loadDepartments]);

  // Real-time complaints subscription strictly scoped by role
  useEffect(() => {
    if (!authReady || !user) {
      setComplaints([]);
      setComplaintsLoading(false);
      return;
    }

    setComplaintsLoading(true);
    const onError = (err: unknown) => {
      setComplaintsLoading(false);
      showToast("error", "Could not load complaints", extractFriendlyErrorMessage(err));
    };

    const unsubscribe = isAdminMode
      ? subscribeAllComplaints((list) => {
          setComplaints(list);
          setComplaintsLoading(false);
        }, onError)
      : subscribeStudentComplaints(
          user.uid,
          (list) => {
            setComplaints(list);
            setComplaintsLoading(false);
          },
          onError
        );

    return unsubscribe;
  }, [authReady, user, isAdminMode, showToast]);

  // Real-time notifications subscription
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      return;
    }
    const unsubscribe = subscribeNotifications(
      user.uid,
      setNotifications,
      (err) => console.warn("Notifications subscription error:", err)
    );
    return unsubscribe;
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex flex-col items-center justify-center gap-3 text-[#0B1F3A]">
        <Loader2 className="h-7 w-7 animate-spin text-[#0D9488]" />
        <p className="text-sm font-medium text-slate-600">Loading Campus Fix...</p>
      </div>
    );
  }

  if (!user || !profile) {
    if (authScreen) {
      return <AuthView initialMode={authScreen} onBack={() => setAuthScreen(null)} />;
    }
    return <LandingPage onOpenAuth={(mode) => setAuthScreen(mode)} />;
  }

  const selectedComplaint = selectedComplaintId
    ? complaints.find((c) => c.complaintId === selectedComplaintId) ?? null
    : null;

  const headerMeta = (() => {
    if (selectedComplaint) {
      return {
        title: selectedComplaint.referenceCode,
        subtitle: `${selectedComplaint.category} · ${selectedComplaint.location}`,
      };
    }
    if (isAdminMode) {
      switch (activeTab) {
        case "overview":
          return { title: "Administrator Dashboard", subtitle: "Live overview of campus facility issues" };
        case "complaints":
          return { title: "All Complaints", subtitle: "Filter, assign departments, and update status" };
        case "analytics":
          return { title: "Reports & Trends", subtitle: "Category distribution and department performance" };
        case "departments":
          return { title: "Departments", subtitle: "Manage campus maintenance offices" };
        case "admins":
          return { title: "Access Control", subtitle: "Authorized administrator allowlist and accounts" };
        case "profile":
          return { title: "Administrator Profile", subtitle: profile.email };
        default:
          return { title: "Campus Fix Admin", subtitle: "" };
      }
    }
    switch (activeTab) {
      case "dashboard":
        return { title: `Welcome back, ${profile.displayName.split(" ")[0]}`, subtitle: "Track and report campus issues" };
      case "complaints":
        return { title: "My Complaints", subtitle: "View status progress and administrator updates" };
      case "profile":
        return { title: "My Profile", subtitle: profile.email };
      default:
        return { title: "Campus Fix", subtitle: "" };
    }
  })();

  const handleOpenNewReport = () => {
    setEditingComplaint(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (complaint: Complaint) => {
    setEditingComplaint(complaint);
    setFormOpen(true);
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setSelectedComplaintId(null);
        setActiveTab(tab);
      }}
      notifications={notifications}
      onQuickReport={!isAdminMode ? handleOpenNewReport : undefined}
      onNotificationClick={(complaintId) => {
        setSelectedComplaintId(complaintId);
      }}
      headerTitle={headerMeta.title}
      headerSubtitle={headerMeta.subtitle}
    >
      {selectedComplaint ? (
        <ComplaintDetailView
          complaint={selectedComplaint}
          departments={departments}
          isAdminMode={isAdminMode}
          onBack={() => setSelectedComplaintId(null)}
          onEditStudentComplaint={handleOpenEdit}
          onDeleted={() => setSelectedComplaintId(null)}
        />
      ) : isAdminMode ? (
        activeTab === "departments" ? (
          <AdminDepartmentsPanel departments={departments} onRefresh={loadDepartments} />
        ) : activeTab === "admins" ? (
          <AdminAccessPanel />
        ) : activeTab === "profile" ? (
          <ProfileView />
        ) : (
          <AdminDashboard
            mode={
              activeTab === "complaints"
                ? "complaints"
                : activeTab === "analytics"
                  ? "analytics"
                  : "overview"
            }
            complaints={complaints}
            departments={departments}
            loading={complaintsLoading}
            onSelectComplaint={(c) => setSelectedComplaintId(c.complaintId)}
          />
        )
      ) : activeTab === "profile" ? (
        <ProfileView />
      ) : (
        <StudentDashboard
          mode={activeTab === "complaints" ? "complaints" : "dashboard"}
          complaints={complaints}
          loading={complaintsLoading}
          onReportIssue={handleOpenNewReport}
          onSelectComplaint={(c) => setSelectedComplaintId(c.complaintId)}
        />
      )}

      {formOpen && (
        <ComplaintFormModal
          open={formOpen}
          editingComplaint={editingComplaint}
          onClose={() => {
            setFormOpen(false);
            setEditingComplaint(null);
          }}
          onSaved={() => {
            // Firestore snapshot updates list automatically
          }}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <CampusFixWorkspace />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
