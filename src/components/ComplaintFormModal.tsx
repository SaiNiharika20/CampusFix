import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Sparkles, Trash2, X } from "lucide-react";
import {
  CAMPUS_BUILDINGS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  VALIDATION_LIMITS,
} from "../constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import { classifyComplaintWithAI, validateComplaintOnServer } from "../services/apiService";
import {
  createComplaintRecord,
  updateStudentComplaint,
  uploadComplaintImage,
} from "../services/firestoreService";
import type {
  AiClassificationResult,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
} from "../types";

interface ComplaintFormModalProps {
  open: boolean;
  editingComplaint?: Complaint | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ComplaintFormModal({
  open,
  editingComplaint,
  onClose,
  onSaved,
}: ComplaintFormModalProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isEdit = Boolean(editingComplaint);

  const parseInitialLocation = (loc: string) => {
    const match = CAMPUS_BUILDINGS.find((b) => loc.startsWith(b));
    if (match) {
      const rest = loc.slice(match.length).replace(/^\s*[—\-]\s*/, "").trim();
      return { building: match, room: rest };
    }
    return { building: CAMPUS_BUILDINGS[0], room: loc };
  };

  const initialLoc = editingComplaint
    ? parseInitialLocation(editingComplaint.location)
    : { building: CAMPUS_BUILDINGS[0], room: "" };

  const [title, setTitle] = useState(editingComplaint?.title ?? "");
  const [description, setDescription] = useState(editingComplaint?.description ?? "");
  const [category, setCategory] = useState<ComplaintCategory>(
    editingComplaint?.category ?? "Classroom"
  );
  const [priority, setPriority] = useState<ComplaintPriority>(
    editingComplaint?.priority ?? "Medium"
  );
  const [building, setBuilding] = useState(initialLoc.building);
  const [roomDetails, setRoomDetails] = useState(initialLoc.room);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(editingComplaint?.imageUrl ?? "");
  const [existingImageRemoved, setExistingImageRemoved] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AiClassificationResult | null>(null);
  const [formError, setFormError] = useState("");
  const [storageWarning, setStorageWarning] = useState("");

  if (!open) return null;

  const fullLocation = roomDetails.trim()
    ? `${building} — ${roomDetails.trim()}`
    : building;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStorageWarning("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !VALIDATION_LIMITS.IMAGE_ALLOWED_TYPES.includes(
        file.type as (typeof VALIDATION_LIMITS.IMAGE_ALLOWED_TYPES)[number]
      )
    ) {
      setFormError("Please upload a JPEG, PNG, or WebP image file.");
      return;
    }
    if (file.size > VALIDATION_LIMITS.IMAGE_MAX_BYTES) {
      setFormError("Image size must be 5 MB or smaller.");
      return;
    }

    setFormError("");
    setSelectedFile(file);
    setExistingImageRemoved(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setPreviewUrl("");
    setExistingImageRemoved(true);
    setStorageWarning("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAnalyzeWithAI = async () => {
    if (description.trim().length < 15) {
      setFormError("Write at least 15 characters in the description before running AI suggestion.");
      return;
    }
    setFormError("");
    setAnalyzing(true);
    try {
      const suggestion = await classifyComplaintWithAI({
        title: title.trim(),
        description: description.trim(),
        location: fullLocation,
      });
      setAiSuggestion(suggestion);
      showToast("info", "AI suggestion ready", "Review and optionally apply the suggested fields.");
    } catch (err) {
      showToast(
        "error",
        "AI suggestion unavailable",
        err instanceof Error ? err.message : "Select category and priority manually."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setStorageWarning("");

    if (!user || !profile) {
      setFormError("You must be signed in to submit a complaint.");
      return;
    }
    if (!user.emailVerified) {
      setFormError("Please verify your email address before submitting or editing complaints.");
      return;
    }

    if (title.trim().length < VALIDATION_LIMITS.TITLE_MIN) {
      setFormError(`Title must be at least ${VALIDATION_LIMITS.TITLE_MIN} characters.`);
      return;
    }
    if (description.trim().length < VALIDATION_LIMITS.DESC_MIN) {
      setFormError(`Description must be at least ${VALIDATION_LIMITS.DESC_MIN} characters.`);
      return;
    }
    if (fullLocation.length < VALIDATION_LIMITS.LOCATION_MIN) {
      setFormError("Please select a campus building or location.");
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit && editingComplaint) {
        let imageUrl = existingImageRemoved ? "" : editingComplaint.imageUrl ?? "";
        let imageName = existingImageRemoved ? "" : editingComplaint.imageName ?? "";

        if (selectedFile) {
          try {
            const uploaded = await uploadComplaintImage(
              user.uid,
              editingComplaint.complaintId,
              selectedFile
            );
            imageUrl = uploaded.url;
            imageName = uploaded.name;
          } catch (uploadErr) {
            const msg = uploadErr instanceof Error ? uploadErr.message : "Image upload failed.";
            setStorageWarning(msg);
            showToast("error", "Image upload skipped", msg);
            setSubmitting(false);
            return;
          }
        }

        await updateStudentComplaint(editingComplaint.complaintId, {
          title: title.trim(),
          description: description.trim(),
          category,
          location: fullLocation,
          priority,
          imageUrl,
          imageName,
        });
        showToast("success", "Complaint updated", `Changes saved to ${editingComplaint.referenceCode}.`);
      } else {
        // Server-side validation and unique reference code generation
        const validated = await validateComplaintOnServer({
          title: title.trim(),
          description: description.trim(),
          category,
          location: fullLocation,
          priority,
        });

        let imageUrl = "";
        let imageName = "";
        if (selectedFile) {
          try {
            const uploaded = await uploadComplaintImage(
              user.uid,
              validated.complaintId,
              selectedFile
            );
            imageUrl = uploaded.url;
            imageName = uploaded.name;
          } catch (uploadErr) {
            const msg = uploadErr instanceof Error ? uploadErr.message : "Image upload failed.";
            setStorageWarning(msg);
            showToast("error", "Photo could not be uploaded", "Remove the photo to submit without an attachment, or enable Firebase Storage.");
            setSubmitting(false);
            return;
          }
        }

        await createComplaintRecord({
          complaintId: validated.complaintId,
          referenceCode: validated.referenceCode,
          profile,
          title: title.trim(),
          description: description.trim(),
          category,
          location: fullLocation,
          priority,
          imageUrl,
          imageName,
          aiSuggestedCategory: aiSuggestion?.suggestedCategory ?? "",
          aiSuggestedPriority: aiSuggestion?.suggestedPriority ?? "",
          aiSummary: aiSuggestion?.summary ?? "",
        });

        showToast(
          "success",
          "Complaint submitted",
          `Reference ${validated.referenceCode} created and queued for review.`
        );
      }

      onSaved();
      onClose();
    } catch (err) {
      setFormError(extractFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#071426]/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-form-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="complaint-form-title" className="text-lg font-bold text-[#0B1F3A]">
              {isEdit ? `Edit Complaint (${editingComplaint?.referenceCode})` : "Report a Campus Issue"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEdit
                ? "You can update details while the complaint remains in Submitted status."
                : "Provide accurate location and details so the right team can act quickly."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {formError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {formError}
            </div>
          )}

          {storageWarning && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              {storageWarning}
            </div>
          )}

          {/* Title */}
          <div>
            <label htmlFor="cmp-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Issue Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="cmp-title"
              type="text"
              required
              minLength={VALIDATION_LIMITS.TITLE_MIN}
              maxLength={VALIDATION_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken ceiling fan in Room B-302"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
            />
          </div>

          {/* Description + Optional AI Classification */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label htmlFor="cmp-desc" className="block text-xs font-semibold text-slate-700">
                Description <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAnalyzeWithAI}
                disabled={analyzing || description.trim().length < 15}
                className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-teal-100 transition-colors disabled:opacity-50"
              >
                {analyzing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {analyzing ? "Analyzing..." : "AI Suggest Category & Priority"}
              </button>
            </div>
            <textarea
              id="cmp-desc"
              required
              rows={4}
              minLength={VALIDATION_LIMITS.DESC_MIN}
              maxLength={VALIDATION_LIMITS.DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what is broken, when you noticed it, and any safety concern..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none resize-y"
            />
            <p className="mt-1 text-[11px] text-slate-400 text-right tabular-nums">
              {description.length} / {VALIDATION_LIMITS.DESC_MAX}
            </p>
          </div>

          {/* Advisory AI Suggestion Card */}
          {aiSuggestion && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                  <Sparkles className="h-4 w-4" />
                  <span>Advisory AI Suggestion (Optional)</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(aiSuggestion.suggestedCategory);
                    setPriority(aiSuggestion.suggestedPriority);
                    showToast("success", "Suggestions applied", "You can still adjust any field manually.");
                  }}
                  className="rounded-md bg-[#0D9488] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0F766E]"
                >
                  Apply Suggestions
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{aiSuggestion.summary}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  Category: <strong className="text-[#0B1F3A]">{aiSuggestion.suggestedCategory}</strong>
                </span>
                <span>
                  Priority: <strong className="text-[#0B1F3A]">{aiSuggestion.suggestedPriority}</strong>
                </span>
                <span>
                  Likely Team: <strong className="text-[#0B1F3A]">{aiSuggestion.recommendedDepartment}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Category & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cmp-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="cmp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              >
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cmp-priority" className="block text-xs font-semibold text-slate-700 mb-1">
                Suggested Urgency <span className="text-rose-500">*</span>
              </label>
              <select
                id="cmp-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              >
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Building & Room */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cmp-building" className="block text-xs font-semibold text-slate-700 mb-1">
                Campus Building <span className="text-rose-500">*</span>
              </label>
              <select
                id="cmp-building"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
              >
                {CAMPUS_BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cmp-room" className="block text-xs font-semibold text-slate-700 mb-1">
                Floor / Room / Landmark
              </label>
              <input
                id="cmp-room"
                type="text"
                maxLength={100}
                value={roomDetails}
                onChange={(e) => setRoomDetails(e.target.value)}
                placeholder="e.g., 2nd Floor, Room 204"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          {/* Image Attachment */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Issue Photograph (optional · JPEG, PNG, WebP · max 5 MB)
            </span>

            {previewUrl ? (
              <div className="relative rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Complaint attachment preview"
                  className="max-h-56 w-full object-contain bg-slate-100"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-[#071426]/80 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-600 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-[#0D9488] px-4 py-6 flex flex-col items-center justify-center gap-1.5 transition-colors"
              >
                <ImagePlus className="h-6 w-6 text-slate-400" />
                <span className="text-sm font-medium text-[#0B1F3A]">Click to attach a photo</span>
                <span className="text-xs text-slate-500">Visual evidence speeds up diagnosis</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D52] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? isEdit
                  ? "Saving..."
                  : "Submitting..."
                : isEdit
                  ? "Save Changes"
                  : "Submit Complaint"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
