import React, { useState } from "react";
import { Building2, Plus, Trash2, Edit3, X } from "lucide-react";
import { COMPLAINT_CATEGORIES } from "../constants";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import {
  deleteDepartment,
  seedDefaultDepartments,
  upsertDepartment,
} from "../services/firestoreService";
import type { Department } from "../types";
import { ConfirmDialog } from "./ui/ConfirmDialog";

interface AdminDepartmentsPanelProps {
  departments: Department[];
  onRefresh: () => Promise<void>;
}

export function AdminDepartmentsPanel({ departments, onRefresh }: AdminDepartmentsPanelProps) {
  const { showToast } = useToast();

  const [editing, setEditing] = useState<Department | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [headName, setHeadName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);

  const openNew = () => {
    setEditing(null);
    setName("");
    setHeadName("");
    setContactEmail("");
    setDescription("");
    setCategories([]);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setName(dept.name);
    setHeadName(dept.headName ?? "");
    setContactEmail(dept.contactEmail ?? "");
    setDescription(dept.description ?? "");
    setCategories(dept.categories ?? []);
    setActive(dept.active);
    setModalOpen(true);
  };

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast("error", "Department name is required");
      return;
    }
    setSaving(true);
    try {
      const id = editing ? editing.id : `dept_${Date.now().toString(36)}`;
      await upsertDepartment(
        {
          id,
          name: name.trim(),
          headName: headName.trim(),
          contactEmail: contactEmail.trim(),
          description: description.trim(),
          categories,
          active,
        },
        !editing
      );
      await onRefresh();
      setModalOpen(false);
      showToast("success", editing ? "Department updated" : "Department added");
    } catch (err) {
      showToast("error", "Save failed", extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    try {
      const added = await seedDefaultDepartments();
      await onRefresh();
      showToast("success", `Initialized ${added} default departments`);
    } catch (err) {
      showToast("error", "Could not initialize departments", extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteDepartment(deleteTarget.id);
      await onRefresh();
      setDeleteTarget(null);
      showToast("success", "Department removed");
    } catch (err) {
      showToast("error", "Delete failed", extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A]">Maintenance Departments</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure the campus offices available for complaint assignment.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {departments.length === 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedDefaults}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50"
            >
              Load Default Departments
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#112D52]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Department
          </button>
        </div>
      </div>

      {departments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Building2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0B1F3A]">No departments configured yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Load the 6 standard campus maintenance departments or create custom offices.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0B1F3A]">{dept.name}</h3>
                  <span className="text-xs font-medium text-slate-500 shrink-0">
                    {dept.active ? "Active" : "Inactive"}
                  </span>
                </div>
                {dept.description && (
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{dept.description}</p>
                )}
                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  {dept.headName && <p>Lead: {dept.headName}</p>}
                  {dept.contactEmail && <p className="truncate">{dept.contactEmail}</p>}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEdit(dept)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(dept)}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#071426]/60 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-[#0B1F3A]">
                {editing ? "Edit Department" : "New Department"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Head
                  </label>
                  <input
                    type="text"
                    value={headName}
                    onChange={(e) => setHeadName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Handled Categories
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                        categories.includes(cat)
                          ? "border-[#0D9488] bg-teal-50 text-[#0F766E]"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#0D9488]"
                />
                Available for assignment
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#112D52] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete department?"
        description={`Remove "${deleteTarget?.name}" from the assignment list? Existing complaints retain their recorded department name.`}
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
