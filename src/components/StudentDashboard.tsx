import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Search,
  Wrench,
  ChevronRight,
} from "lucide-react";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from "../constants";
import type { Complaint } from "../types";
import { formatShortDate } from "../utils/formatters";
import { PriorityLabel, StatusLabel } from "./ui/StatusLabel";

interface StudentDashboardProps {
  mode: "dashboard" | "complaints";
  complaints: Complaint[];
  loading: boolean;
  onReportIssue: () => void;
  onSelectComplaint: (complaint: Complaint) => void;
}

export function StudentDashboard({
  mode,
  complaints,
  loading,
  onReportIssue,
  onSelectComplaint,
}: StudentDashboardProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(
      (c) => c.status === "Submitted" || c.status === "Under Review"
    ).length;
    const inProgress = complaints.filter(
      (c) => c.status === "Assigned" || c.status === "In Progress"
    ).length;
    const resolved = complaints.filter((c) => c.status === "Resolved").length;
    return { total, pending, inProgress, resolved };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.referenceCode.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [complaints, search, statusFilter, categoryFilter]);

  const displayList = mode === "dashboard" ? complaints.slice(0, 6) : filteredComplaints;

  return (
    <div className="space-y-6">
      {mode === "dashboard" && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Complaints", value: stats.total, icon: ClipboardList, tone: "text-[#0B1F3A]" },
              { label: "Pending Review", value: stats.pending, icon: Clock, tone: "text-amber-700" },
              { label: "In Progress", value: stats.inProgress, icon: Wrench, tone: "text-[#0D9488]" },
              { label: "Resolved", value: stats.resolved, icon: CheckCircle2, tone: "text-emerald-700" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                  <kpi.icon className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                </div>
                <p className={`mt-3 text-3xl font-bold font-mono tabular-nums ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Quick Action Banner */}
          <div className="bg-[#0B1F3A] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Spot an issue on campus?</h2>
              <p className="mt-1 text-sm text-slate-300">
                Submit a maintenance report with location details and an optional photo for fast resolution.
              </p>
            </div>
            <button
              type="button"
              onClick={onReportIssue}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors shrink-0 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Report an Issue
            </button>
          </div>
        </>
      )}

      {/* Filter Bar (All Complaints mode) */}
      {mode === "complaints" && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, reference ID, or building..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Complaints List / Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-[#0B1F3A]">
            {mode === "dashboard" ? "Recent Complaints" : `My Complaints (${filteredComplaints.length})`}
          </h2>
          {mode === "complaints" && (statusFilter !== "ALL" || categoryFilter !== "ALL" || search) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
                setCategoryFilter("ALL");
              }}
              className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
            >
              Reset filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ClipboardList className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              {complaints.length === 0 ? "No complaints submitted yet" : "No matching complaints"}
            </h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              {complaints.length === 0
                ? "When you report an issue in a classroom, hostel, lab, or washroom, you can track every update here."
                : "Try adjusting your search or filter selections."}
            </p>
            {complaints.length === 0 && (
              <button
                type="button"
                onClick={onReportIssue}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#112D52] transition-colors"
              >
                <Plus className="h-4 w-4" />
                Submit First Complaint
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayList.map((item) => (
              <button
                key={item.complaintId}
                type="button"
                onClick={() => onSelectComplaint(item)}
                className="w-full text-left px-6 py-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono font-medium text-[#0B1F3A] tabular-nums">
                      {item.referenceCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.location}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#0B1F3A] truncate">{item.title}</p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <PriorityLabel priority={item.priority} />
                    <StatusLabel status={item.status} />
                  </div>
                  <span className="hidden md:inline text-xs text-slate-400 tabular-nums w-24 text-right">
                    {formatShortDate(item.createdAt)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
