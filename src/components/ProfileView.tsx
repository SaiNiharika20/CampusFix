import React, { useState } from "react";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { ACADEMIC_DEPARTMENTS, VALIDATION_LIMITS } from "../constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import { updateUserProfile } from "../services/firestoreService";

export function ProfileView() {
  const { user, profile, isAdmin, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [studentIdNumber, setStudentIdNumber] = useState(profile?.studentIdNumber ?? "");
  const [department, setDepartment] = useState(profile?.department ?? ACADEMIC_DEPARTMENTS[0]);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!user.emailVerified) {
      showToast("error", "Email verification required", "Verify your email before updating profile details.");
      return;
    }
    if (displayName.trim().length < 2) {
      showToast("error", "Invalid name", "Display name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        studentIdNumber: studentIdNumber.trim(),
        department,
        phone: phone.trim(),
      });
      await refreshProfile();
      showToast("success", "Profile saved");
    } catch (err) {
      showToast("error", "Could not save profile", extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-[#0B1F3A]">Account Profile</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Your contact details help maintenance teams coordinate follow-ups when needed.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#0B1F3A]">
            {isAdmin && <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />}
            {isAdmin ? "Administrator" : "Student"}
          </span>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address (verified)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={profile?.email ?? user?.email ?? ""}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-sid" className="block text-xs font-semibold text-slate-700 mb-1">
                Student / Staff ID
              </label>
              <input
                id="prof-sid"
                type="text"
                maxLength={VALIDATION_LIMITS.STUDENT_ID_MAX}
                value={studentIdNumber}
                onChange={(e) => setStudentIdNumber(e.target.value)}
                placeholder="e.g., CS2026-042"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-dept" className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Department
            </label>
            <select
              id="prof-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            >
              {ACADEMIC_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 flex items-center justify-between gap-4 border-t border-slate-100">
            <span className="text-xs text-slate-500 font-mono truncate">
              UID: {user?.uid}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#112D52] transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
