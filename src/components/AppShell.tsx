import React, { useState } from "react";
import {
  Bell,
  Building2,
  CheckCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
  BarChart3,
  MailWarning,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { markAllNotificationsRead, markNotificationRead } from "../services/firestoreService";
import type { AppNotification } from "../types";
import { formatRelativeTime } from "../utils/formatters";
import { CampusFixLogo } from "./ui/CampusFixLogo";

export type StudentTab = "dashboard" | "complaints" | "profile";
export type AdminTab = "overview" | "complaints" | "analytics" | "departments" | "admins" | "profile";

interface AppShellProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  notifications: AppNotification[];
  onQuickReport?: () => void;
  onNotificationClick?: (complaintId: string) => void;
  headerTitle: string;
  headerSubtitle?: string;
  children: React.ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  notifications,
  onQuickReport,
  onNotificationClick,
  headerTitle,
  headerSubtitle,
  children,
}: AppShellProps) {
  const {
    user,
    profile,
    isAdmin,
    activeViewMode,
    setActiveViewMode,
    logout,
    resendVerificationEmail,
    refreshUserState,
  } = useAuth();
  const { showToast } = useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const studentNav = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "complaints", label: "My Complaints", icon: ClipboardList },
    { id: "profile", label: "Profile", icon: UserIcon },
  ];

  const adminNav = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "complaints", label: "All Complaints", icon: ClipboardList },
    { id: "analytics", label: "Reports & Trends", icon: BarChart3 },
    { id: "departments", label: "Departments", icon: Building2 },
    { id: "admins", label: "Access Control", icon: Users },
    { id: "profile", label: "Profile", icon: UserIcon },
  ];

  const navItems = activeViewMode === "admin" && isAdmin ? adminNav : studentNav;

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(notifications);
    } catch {
      showToast("error", "Could not update notifications");
    }
  };

  const handleNotifClick = async (item: AppNotification) => {
    if (!item.read && item.id) {
      try {
        await markNotificationRead(item.id);
      } catch {
        // ignore read update failure
      }
    }
    setNotifOpen(false);
    if (item.complaintId && onNotificationClick) {
      onNotificationClick(item.complaintId);
    }
  };

  const handleSwitchMode = (mode: "admin" | "student") => {
    setActiveViewMode(mode);
    onSelectTab(mode === "admin" ? "overview" : "dashboard");
    setMobileMenuOpen(false);
  };

  const handleResendVerification = async () => {
    setVerifying(true);
    try {
      await resendVerificationEmail();
      showToast("success", "Verification email sent", "Check your inbox and click the link.");
    } catch (err) {
      showToast("error", "Could not send email", err instanceof Error ? err.message : undefined);
    } finally {
      setVerifying(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifying(true);
    try {
      await refreshUserState();
      showToast("info", "Account status refreshed");
    } catch {
      showToast("error", "Failed to refresh account status");
    } finally {
      setVerifying(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1F3A] text-white">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
        <CampusFixLogo variant="light" size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role switcher strictly visible only to verified administrators */}
      {isAdmin && (
        <div className="px-4 pt-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#071426] p-1">
            <button
              type="button"
              onClick={() => handleSwitchMode("admin")}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeViewMode === "admin"
                  ? "bg-[#0D9488] text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Admin Console
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode("student")}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeViewMode === "student"
                  ? "bg-[#0D9488] text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Student View
            </button>
          </div>
        </div>
      )}

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${
                isActive
                  ? "bg-white/12 text-white"
                  : "text-slate-300 hover:bg-white/6 hover:text-white"
              }`}
            >
              <item.icon
                className={`h-4 w-4 shrink-0 ${isActive ? "text-[#5EEAD4]" : "text-slate-400"}`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="h-9 w-9 shrink-0 rounded-lg bg-[#0D9488]/20 border border-[#14B8A6]/40 flex items-center justify-center text-sm font-semibold text-[#5EEAD4]">
            {(profile?.displayName || user?.email || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">
              {profile?.displayName || "Campus User"}
            </p>
            <p className="text-xs text-slate-400 truncate flex items-center gap-1">
              {isAdmin ? (
                <>
                  <ShieldCheck className="h-3 w-3 text-[#5EEAD4] shrink-0" />
                  <span>Administrator</span>
                </>
              ) : (
                <span>Student Account</span>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#071426]/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0B1F3A] truncate">
                {headerTitle}
              </h1>
              {headerSubtitle && (
                <p className="hidden sm:block text-xs text-slate-500 truncate">{headerSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-[#0B1F3A] transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0D9488] px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} />
                  <div className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full sm:mt-2 z-30 w-[calc(100vw-2rem)] sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <h2 className="text-sm font-semibold text-[#0B1F3A]">Notifications</h2>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAll}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-slate-500">
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleNotifClick(item)}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                              !item.read ? "bg-teal-50/40" : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`text-xs ${
                                  !item.read
                                    ? "font-semibold text-[#0B1F3A]"
                                    : "font-medium text-slate-700"
                                }`}
                              >
                                {item.title}
                              </p>
                              <span className="text-[11px] text-slate-400 shrink-0 whitespace-nowrap">
                                {formatRelativeTime(item.createdAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                              {item.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {onQuickReport && (
              <button
                type="button"
                onClick={onQuickReport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Report an Issue</span>
                <span className="sm:hidden">Report</span>
              </button>
            )}
          </div>
        </header>

        {/* Unverified Email Notice (required for strict email_verified security rules) */}
        {user && !user.emailVerified && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-3">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
              <div className="flex items-start gap-2.5">
                <MailWarning className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
                <span>
                  Please verify your email address (<strong>{user.email}</strong>) before submitting
                  or editing complaints. Check your inbox for the verification link.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={verifying}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-60"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={handleRefreshVerification}
                  disabled={verifying}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white hover:bg-amber-800 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${verifying ? "animate-spin" : ""}`} />
                  Refresh Status
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
