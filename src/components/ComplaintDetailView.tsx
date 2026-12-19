import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  DEFAULT_DEPARTMENTS,
  VALIDATION_LIMITS,
  WORKFLOW_ORDER,
} from "../constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import { classifyComplaintWithAI } from "../services/apiService";
import {
  addComplaintComment,
  adminUpdateComplaint,
  deleteComplaint,
  subscribeComplaintUpdates,
} from "../services/firestoreService";
import type {
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintUpdate,
  Department,
} from "../types";
import { formatDateTime } from "../utils/formatters";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { PriorityLabel, StatusLabel } from "./ui/StatusLabel";

interface ComplaintDetailViewProps {
  complaint: Complaint;
  departments: Department[];
  isAdminMode: boolean;
  onBack: () => void;
  onEditStudentComplaint?: (complaint: Complaint) => void;
  onDeleted?: () => void;
}

export function ComplaintDetailView({
  complaint,
  departments,
  isAdminMode,
  onBack,
  onEditStudentComplaint,
  onDeleted,
}: ComplaintDetailViewProps) {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [updates, setUpdates] = useState<ComplaintUpdate[]>([]);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  // Admin control states
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [priority, setPriority] = useState<ComplaintPriority>(complaint.priority);
  const [assignedDepartment, setAssignedDepartment] = useState(complaint.assignedDepartment ?? "");
  const [adminRemarks, setAdminRemarks] = useState(complaint.adminRemarks ?? "");
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [runningAi, setRunningAi] = useState(false);

  // Confirm withdraw/delete dialog
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Fullscreen image viewer
  const [imageOpen, setImageOpen] = useState(false);

  useEffect(() => {
    setStatus(complaint.status);
    setPriority(complaint.priority);
    setAssignedDepartment(complaint.assignedDepartment ?? "");
    setAdminRemarks(complaint.adminRemarks ?? "");
  }, [complaint]);

  useEffect(() => {
    if (!profile) return;
    const unsubscribe = subscribeComplaintUpdates(
      complaint.complaintId,
      complaint.studentId,
      isAdminMode,
      setUpdates,
      (err) => {
        console.error("Timeline error:", err);
      }
    );
    return unsubscribe;
  }, [complaint.complaintId, complaint.studentId, isAdminMode, profile]);

  const deptOptions =
    departments.length > 0
      ? departments.filter((d) => d.active).map((d) => d.name)
      : DEFAULT_DEPARTMENTS.map((d) => d.name);

  const canStudentModify = !isAdminMode && complaint.status === "Submitted";

  const activeStageIdx = WORKFLOW_ORDER.indexOf(complaint.status);

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !commentText.trim()) return;
    setSendingComment(true);
    try {
      await addComplaintComment({
        complaint,
        profile,
        isAdmin: isAdminMode,
        message: commentText.trim(),
      });
      setCommentText("");
      showToast("success", "Comment posted");
    } catch (err) {
      showToast("error", "Could not post comment", extractFriendlyErrorMessage(err));
    } finally {
      setSendingComment(false);
    }
  };

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingAdmin(true);
    try {
      await adminUpdateComplaint({
        complaint,
        adminProfile: profile,
        status,
        priority,
        assignedDepartment,
        adminRemarks,
      });
      showToast("success", "Complaint updated", `${complaint.referenceCode} saved and student notified.`);
    } catch (err) {
      showToast("error", "Update failed", extractFriendlyErrorMessage(err));
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRunAdminAI = async () => {
    if (!profile) return;
    setRunningAi(true);
    try {
      const result = await classifyComplaintWithAI({
        title: complaint.title,
        description: complaint.description,
        location: complaint.location,
      });
      await adminUpdateComplaint({
        complaint,
        adminProfile: profile,
        status,
        priority,
        assignedDepartment,
        adminRemarks,
        aiSuggestedCategory: result.suggestedCategory,
        aiSuggestedPriority: result.suggestedPriority,
        aiSummary: result.summary,
      });
      showToast(
        "success",
        "AI triage complete",
        `Suggested ${result.suggestedCategory} · ${result.suggestedPriority} priority.`
      );
    } catch (err) {
      showToast("error", "AI analysis unavailable", err instanceof Error ? err.message : undefined);
    } finally {
      setRunningAi(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteComplaint(complaint.complaintId);
      showToast(
        "success",
        isAdminMode ? "Complaint deleted" : "Complaint withdrawn",
        `${complaint.referenceCode} has been removed.`
      );
      setConfirmDeleteOpen(false);
      onDeleted?.();
      onBack();
    } catch (err) {
      showToast("error", "Delete failed", extractFriendlyErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B1F3A] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to complaints
        </button>

        <div className="flex items-center gap-2">
          {canStudentModify && onEditStudentComplaint && (
            <button
              type="button"
              onClick={() => onEditStudentComplaint(complaint)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
          {(canStudentModify || isAdminMode) && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isAdminMode ? "Delete" : "Withdraw"}
            </button>
          )}
        </div>
      </div>

      {/* Main Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 mb-3">
          <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
            {complaint.referenceCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>{complaint.category}</span>
          {complaint.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-amber-700">Demo Data</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>Submitted {formatDateTime(complaint.createdAt)}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] leading-snug">
            {complaint.title}
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <PriorityLabel priority={complaint.priority} />
            <StatusLabel status={complaint.status} />
          </div>
        </div>

        {/* Progress Stepper */}
        <div className="mt-6 pt-6 border-t border-slate-100">
          {complaint.status === "Rejected" ? (
            <div className="flex items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <XCircle className="h-5 w-5 shrink-0" />
              <span>
                This complaint was marked as <strong>Rejected</strong>. See administrator remarks
                below for details.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {WORKFLOW_ORDER.map((stage, idx) => {
                const done = idx < activeStageIdx;
                const current = idx === activeStageIdx;
                return (
                  <div
                    key={stage}
                    className={`rounded-lg border px-3 py-2.5 flex items-center gap-2 text-xs font-medium transition-colors ${
                      current
                        ? "border-[#0D9488] bg-teal-50 text-[#0F766E]"
                        : done
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        current
                          ? "text-[#0D9488]"
                          : done
                            ? "text-emerald-600"
                            : "text-slate-300"
                      }`}
                    />
                    <span className="truncate">{stage}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Description, Photo, Remarks & Timeline */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-[#0B1F3A] mb-2">Issue Description</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {complaint.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Location</p>
                  <p className="font-medium text-[#0B1F3A]">{complaint.location}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Building2 className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Assigned Department</p>
                  <p className="font-medium text-[#0B1F3A]">
                    {complaint.assignedDepartment || "Pending assignment"}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Last Updated</p>
                  <p className="font-medium text-[#0B1F3A]">{formatDateTime(complaint.updatedAt)}</p>
                </div>
              </div>
            </div>

            {complaint.imageUrl && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-semibold text-[#0B1F3A] mb-2.5">Attached Photograph</h3>
                <button
                  type="button"
                  onClick={() => setImageOpen(true)}
                  className="block w-full rounded-lg border border-slate-200 overflow-hidden bg-slate-50 hover:border-[#0D9488] transition-colors"
                >
                  <img
                    src={complaint.imageUrl}
                    alt={complaint.imageName || "Issue attachment"}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full object-contain bg-slate-100"
                  />
                </button>
              </div>
            )}

            {complaint.adminRemarks && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-semibold text-[#0B1F3A] mb-2">
                  Official Administrator Remarks
                </h3>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {complaint.adminRemarks}
                </div>
              </div>
            )}
          </div>

          {/* Activity Timeline & Comments */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-5">
              <MessageSquare className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-semibold text-[#0B1F3A]">
                Resolution Timeline &amp; Comments
              </h3>
            </div>

            {updates.length === 0 ? (
              <p className="text-sm text-slate-500 pb-4">
                No updates posted yet. Comments and status changes will appear here in real time.
              </p>
            ) : (
              <ol className="space-y-4 mb-6">
                {updates.map((upd, idx) => (
                  <li key={upd.id ?? idx} className="relative pl-6 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                    <span
                      className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ${
                        upd.authorRole === "admin" ? "bg-[#0D9488]" : "bg-[#0B1F3A]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0B1F3A]">
                        {upd.authorName}{" "}
                        <span className="font-normal text-slate-500">
                          · {upd.authorRole === "admin" ? "Administrator" : "Student"}
                        </span>
                      </p>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(upd.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {upd.message}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            <form onSubmit={handleSendComment} className="flex flex-col sm:flex-row gap-2.5 pt-4 border-t border-slate-100">
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.COMMENT_MAX}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  isAdminMode
                    ? "Post a reply or update visible to the student..."
                    : "Add a follow-up comment or additional detail..."
                }
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingComment || !commentText.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#112D52] transition-colors disabled:opacity-50 shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingComment ? "Sending..." : "Post"}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Admin Controls or Student Helpful Info + AI Summary */}
        <div className="lg:col-span-5 space-y-6">
          {/* AI Summary Box (read-only hint) */}
          {(complaint.aiSummary || isAdminMode) && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1F3A]">
                  <Sparkles className="h-4 w-4 text-[#0D9488]" />
                  <span>AI Triage Summary</span>
                </div>
                {isAdminMode && (
                  <button
                    type="button"
                    onClick={handleRunAdminAI}
                    disabled={runningAi}
                    className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-teal-100 disabled:opacity-50"
                  >
                    {runningAi && <Loader2 className="h-3 w-3 animate-spin" />}
                    {complaint.aiSummary ? "Re-analyze" : "Analyze"}
                  </button>
                )}
              </div>
              {complaint.aiSummary ? (
                <div className="space-y-2 text-xs text-slate-600">
                  <p className="leading-relaxed text-slate-700">{complaint.aiSummary}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {complaint.aiSuggestedCategory && (
                      <span>
                        Suggested category: <strong className="text-[#0B1F3A]">{complaint.aiSuggestedCategory}</strong>
                      </span>
                    )}
                    {complaint.aiSuggestedPriority && (
                      <span>
                        Suggested priority: <strong className="text-[#0B1F3A]">{complaint.aiSuggestedPriority}</strong>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Advisory only — administrators retain final decision over priority and assignment.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Run optional Gemini analysis to generate a concise summary and routing suggestion.
                </p>
              )}
            </div>
          )}

          {isAdminMode ? (
            <>
              {/* Admin Management Panel */}
              <form
                onSubmit={handleAdminSave}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <h3 className="text-sm font-semibold text-[#0B1F3A]">Manage Complaint</h3>

                <div>
                  <label htmlFor="adm-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Workflow Status
                  </label>
                  <select
                    id="adm-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                  >
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-priority" className="block text-xs font-medium text-slate-700 mb-1">
                    Final Priority
                  </label>
                  <select
                    id="adm-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                  >
                    {COMPLAINT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-dept" className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Department
                  </label>
                  <select
                    id="adm-dept"
                    value={assignedDepartment}
                    onChange={(e) => setAssignedDepartment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {deptOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adm-remarks" className="block text-xs font-medium text-slate-700 mb-1">
                    Administrator Remarks
                  </label>
                  <textarea
                    id="adm-remarks"
                    rows={4}
                    maxLength={VALIDATION_LIMITS.REMARKS_MAX}
                    value={adminRemarks}
                    onChange={(e) => setAdminRemarks(e.target.value)}
                    placeholder="Record inspection findings, scheduled repair time, or resolution details..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors disabled:opacity-60"
                >
                  {savingAdmin && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savingAdmin ? "Saving Update..." : "Save Status & Remarks"}
                </button>
              </form>

              {/* Reporter Details (strictly admin-only view) */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1F3A]">
                  <UserIcon className="h-4 w-4 text-slate-400" />
                  <span>Submitted By</span>
                </div>
                <dl className="text-xs space-y-1.5 text-slate-600">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Name</dt>
                    <dd className="font-medium text-[#0B1F3A]">{complaint.studentName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-medium text-[#0B1F3A] truncate">{complaint.studentEmail}</dd>
                  </div>
                  {complaint.studentIdNumber && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Student ID</dt>
                      <dd className="font-mono font-medium text-[#0B1F3A]">{complaint.studentIdNumber}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#0B1F3A]">Editing Policy</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {canStudentModify
                  ? "This report is still in Submitted status. You can edit its details or withdraw it before an administrator begins review."
                  : `This report is now ${complaint.status} and can no longer be edited or withdrawn. You can still post follow-up comments in the timeline.`}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox for Image Attachment */}
      {imageOpen && complaint.imageUrl && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-[#071426]/85 backdrop-blur-sm"
          onClick={() => setImageOpen(false)}
        >
          <img
            src={complaint.imageUrl}
            alt={complaint.imageName || "Enlarged attachment"}
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={isAdminMode ? "Delete this complaint?" : "Withdraw this complaint?"}
        description={
          isAdminMode
            ? `Permanently remove ${complaint.referenceCode} from Campus Fix. This action cannot be undone.`
            : `Are you sure you want to withdraw ${complaint.referenceCode}? Pending complaints are permanently deleted upon withdrawal.`
        }
        confirmLabel={isAdminMode ? "Delete Complaint" : "Withdraw Complaint"}
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
