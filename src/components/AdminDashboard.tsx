import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Database,
  Download,
  Inbox,
  Search,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  STATUS_STYLES,
} from "../constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import { clearDemoComplaints, seedDemoComplaints } from "../services/firestoreService";
import type { Complaint, Department } from "../types";
import { formatShortDate, getMonthKey, toDate } from "../utils/formatters";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { PriorityLabel, StatusLabel } from "./ui/StatusLabel";

interface AdminDashboardProps {
  mode: "overview" | "complaints" | "analytics";
  complaints: Complaint[];
  departments: Department[];
  loading: boolean;
  onSelectComplaint: (complaint: Complaint) => void;
}

const CHART_COLORS = ["#0B1F3A", "#0D9488", "#0284C7", "#D97706", "#1E40AF", "#0F766E"];

export function AdminDashboard({
  mode,
  complaints,
  departments,
  loading,
  onSelectComplaint,
}: AdminDashboardProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [seeding, setSeeding] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const hasDemo = complaints.some((c) => c.isDemo);

  const stats = useMemo(() => {
    const total = complaints.length;
    const submitted = complaints.filter((c) => c.status === "Submitted").length;
    const pending = complaints.filter(
      (c) => c.status === "Submitted" || c.status === "Under Review"
    ).length;
    const inProgress = complaints.filter(
      (c) => c.status === "Assigned" || c.status === "In Progress"
    ).length;
    const resolved = complaints.filter((c) => c.status === "Resolved").length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, submitted, pending, inProgress, resolved, resolutionRate };
  }, [complaints]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of complaints) {
      map.set(c.category, (map.get(c.category) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [complaints]);

  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; total: number; resolved: number; order: number }>();
    for (const c of complaints) {
      const d = toDate(c.createdAt) ?? new Date();
      const key = getMonthKey(c.createdAt);
      const order = d.getFullYear() * 100 + d.getMonth();
      const entry = map.get(key) ?? { month: key, total: 0, resolved: 0, order };
      entry.total += 1;
      if (c.status === "Resolved") entry.resolved += 1;
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => a.order - b.order);
  }, [complaints]);

  const deptStats = useMemo(() => {
    const map = new Map<string, { department: string; total: number; open: number; resolved: number }>();
    for (const dept of departments) {
      map.set(dept.name, { department: dept.name, total: 0, open: 0, resolved: 0 });
    }
    for (const c of complaints) {
      const name = c.assignedDepartment || "Unassigned";
      const entry = map.get(name) ?? { department: name, total: 0, open: 0, resolved: 0 };
      entry.total += 1;
      if (c.status === "Resolved") entry.resolved += 1;
      else if (c.status !== "Rejected") entry.open += 1;
      map.set(name, entry);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [complaints, departments]);

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;

    return complaints.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
      if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
      const d = toDate(c.createdAt);
      if (fromMs !== null && (!d || d.getTime() < fromMs)) return false;
      if (toMs !== null && (!d || d.getTime() > toMs)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.referenceCode.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.studentEmail.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        (c.assignedDepartment ?? "").toLowerCase().includes(q)
      );
    });
  }, [complaints, search, statusFilter, categoryFilter, priorityFilter, dateFrom, dateTo]);

  const handleSeedDemo = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const count = await seedDemoComplaints(profile);
      showToast(
        "success",
        count > 0 ? "Demo records loaded" : "Demo records already exist",
        count > 0
          ? `Added ${count} clearly labeled demo complaints for chart & workflow preview.`
          : undefined
      );
    } catch (err) {
      showToast("error", "Could not seed demo data", extractFriendlyErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemo = async () => {
    setSeeding(true);
    try {
      const removed = await clearDemoComplaints();
      showToast("success", "Demo records removed", `Deleted ${removed} demo items.`);
      setConfirmClearDemo(false);
    } catch (err) {
      showToast("error", "Could not clear demo data", extractFriendlyErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Reference Code",
      "Title",
      "Category",
      "Priority",
      "Status",
      "Location",
      "Student Name",
      "Student Email",
      "Assigned Department",
      "Created Date",
      "Demo",
    ];
    const escape = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = filteredComplaints.map((c) =>
      [
        c.referenceCode,
        c.title,
        c.category,
        c.priority,
        c.status,
        c.location,
        c.studentName,
        c.studentEmail,
        c.assignedDepartment ?? "",
        formatShortDate(c.createdAt),
        c.isDemo ? "Yes" : "No",
      ]
        .map(escape)
        .join(",")
    );
    const csv = [headers.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `campus-fix-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      {(mode === "overview" || mode === "analytics") && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {[
            { label: "Total Complaints", value: stats.total, icon: ClipboardList, tone: "text-[#0B1F3A]" },
            { label: "New Submissions", value: stats.submitted, icon: Inbox, tone: "text-slate-700" },
            { label: "Pending Review", value: stats.pending, icon: Clock, tone: "text-amber-700" },
            { label: "In Progress", value: stats.inProgress, icon: Wrench, tone: "text-[#0D9488]" },
            { label: "Resolved", value: stats.resolved, icon: CheckCircle2, tone: "text-emerald-700" },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <kpi.icon className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
              <p className={`mt-3 text-3xl font-bold font-mono tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Optional Demo Data Toolbar (transparent, admin-only) */}
      {mode === "overview" && (complaints.length === 0 || hasDemo) && (
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Database className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[#0B1F3A]">
                {hasDemo
                  ? "Clearly labeled Demo Data is currently present"
                  : "Optional sample dataset for previewing analytics"}
              </p>
              <p className="text-xs text-slate-500">
                {hasDemo
                  ? "Sample rows are marked 'Demo' and can be cleared anytime without affecting real student reports."
                  : "Load 6 labeled sample complaints into Firestore to preview charts and triage workflows."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasDemo ? (
              <button
                type="button"
                disabled={seeding}
                onClick={() => setConfirmClearDemo(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Demo Data
              </button>
            ) : (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 transition-colors"
              >
                <Database className="h-3.5 w-3.5" />
                {seeding ? "Loading..." : "Load Demo Complaints"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Charts Grid */}
      {(mode === "overview" || mode === "analytics") && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Category Distribution */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-baseline justify-between gap-2 mb-5">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">Category Distribution</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {stats.total} total records
              </span>
            </div>
            {categoryData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                No complaint data yet.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 4, right: 8, left: -20, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#475569", fontSize: 11 }}
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                      height={50}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: "#475569", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #CBD5E1",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Complaints" radius={[4, 4, 0, 0]}>
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Monthly Trend */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-baseline justify-between gap-2 mb-5">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">Monthly Complaint Trends</h2>
              <span className="text-xs font-mono text-[#0D9488] tabular-nums">
                {stats.resolutionRate}% resolved
              </span>
            </div>
            {monthlyData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                Trend data will appear as complaints arrive.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData} margin={{ top: 8, right: 12, left: -20, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#475569", fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: "#475569", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
                        border: "1px solid #CBD5E1",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      name="Submitted"
                      stroke="#0B1F3A"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Department-Wise & Status Breakdown (Analytics view) */}
      {mode === "analytics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">Department-Wise Statistics</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-6 py-3">Department</th>
                    <th className="text-right px-4 py-3">Total</th>
                    <th className="text-right px-4 py-3">Open</th>
                    <th className="text-right px-6 py-3">Resolved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptStats.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-slate-500 text-xs">
                        No department activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    deptStats.map((row) => (
                      <tr key={row.department} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3 font-medium text-[#0B1F3A]">{row.department}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {row.total}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                          {row.open}
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-emerald-700">
                          {row.resolved}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#0B1F3A]">Status Breakdown</h2>
            <div className="space-y-3">
              {COMPLAINT_STATUSES.map((st) => {
                const count = complaints.filter((c) => c.status === st).length;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={st} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{st}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: STATUS_STYLES[st].bar,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Criteria Filter Bar */}
      {mode === "complaints" && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, student, or building..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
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
            <div className="md:col-span-2">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                <option value="ALL">All Priority</option>
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>Date range:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-[#0D9488] focus:outline-none"
              />
              <span>to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-[#0D9488] focus:outline-none"
              />
              {(search ||
                statusFilter !== "ALL" ||
                categoryFilter !== "ALL" ||
                priorityFilter !== "ALL" ||
                dateFrom ||
                dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setCategoryFilter("ALL");
                    setPriorityFilter("ALL");
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="ml-2 font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Clear all
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredComplaints.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      )}

      {/* Submissions Table (Overview & Complaints views) */}
      {(mode === "overview" || mode === "complaints") && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0B1F3A]">
              {mode === "overview"
                ? "Recent Submissions"
                : `All Student Complaints (${filteredComplaints.length})`}
            </h2>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (mode === "overview" ? complaints.slice(0, 8) : filteredComplaints).length === 0 ? (
            <div className="px-6 py-12 text-center">
              <ClipboardList className="h-9 w-9 text-slate-300 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-[#0B1F3A]">No complaints found</p>
              <p className="text-xs text-slate-500 mt-1">
                {complaints.length === 0
                  ? "New student submissions will appear here in real time."
                  : "Adjust your filters or date range to view more results."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(mode === "overview" ? complaints.slice(0, 8) : filteredComplaints).map((item) => (
                <button
                  key={item.complaintId}
                  type="button"
                  onClick={() => onSelectComplaint(item)}
                  className="w-full text-left px-6 py-4 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-mono font-medium text-[#0B1F3A] tabular-nums">
                        {item.referenceCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.studentName}</span>
                      {item.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-700">Demo</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0B1F3A] truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {item.location}
                      {item.assignedDepartment ? ` · Assigned: ${item.assignedDepartment}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <PriorityLabel priority={item.priority} />
                      <StatusLabel status={item.status} />
                    </div>
                    <span className="hidden xl:inline text-xs text-slate-400 tabular-nums w-24 text-right">
                      {formatShortDate(item.createdAt)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmClearDemo}
        title="Remove all demo complaints?"
        description="This permanently deletes only records flagged as Demo Data. Real student complaints will not be affected."
        confirmLabel="Remove Demo Data"
        destructive
        loading={seeding}
        onConfirm={handleClearDemo}
        onCancel={() => setConfirmClearDemo(false)}
      />
    </div>
  );
}
