import { useEffect, useState } from "react";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { BOOTSTRAP_ADMIN_EMAIL } from "../constants";
import { useToast } from "../context/ToastContext";
import { extractFriendlyErrorMessage } from "../firebase";
import {
  grantAdminRole,
  listAdmins,
  listAllUsers,
  revokeAdminRole,
} from "../services/firestoreService";
import type { AdminMember, UserProfile } from "../types";
import { ConfirmDialog } from "./ui/ConfirmDialog";

export function AdminAccessPanel() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AdminMember | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uList, aList] = await Promise.all([listAllUsers(), listAdmins()]);
      setUsers(uList);
      setAdmins(aList);
    } catch (err) {
      showToast("error", "Could not load accounts", extractFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const adminUidSet = new Set(admins.map((a) => a.uid));

  const handleGrant = async (user: UserProfile) => {
    setBusyUid(user.uid);
    try {
      await grantAdminRole({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      });
      await loadData();
      showToast("success", "Administrator access granted", `${user.displayName} can now manage campus complaints.`);
    } catch (err) {
      showToast("error", "Failed to grant access", extractFriendlyErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusyUid(revokeTarget.uid);
    try {
      await revokeAdminRole(revokeTarget.uid);
      await loadData();
      setRevokeTarget(null);
      showToast("success", "Administrator access revoked");
    } catch (err) {
      showToast("error", "Failed to revoke access", extractFriendlyErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
          <ShieldCheck className="h-5 w-5 text-[#0D9488] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">Administrator Allowlist</h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Only verified accounts listed here or matching the primary system administrator (
              <span className="font-mono">{BOOTSTRAP_ADMIN_EMAIL}</span>) can access admin
              controls. Public self-registration for administrators is strictly disabled.
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0B1F3A]">Primary Administrator</p>
              <p className="text-xs text-slate-500 font-mono">{BOOTSTRAP_ADMIN_EMAIL}</p>
            </div>
            <span className="text-xs font-medium text-[#0F766E]">Protected</span>
          </div>

          {admins.map((admin) => (
            <div key={admin.uid} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">
                  {admin.displayName || "Campus Admin"}
                </p>
                <p className="text-xs text-slate-500 font-mono">{admin.email}</p>
              </div>
              <button
                type="button"
                disabled={busyUid === admin.uid}
                onClick={() => setRevokeTarget(admin)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Revoke
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-[#0B1F3A]">
            Registered Campus Accounts ({users.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-6 py-3">Name</th>
                  <th className="text-left px-4 py-3">Email</th>
                  <th className="text-left px-4 py-3">Student ID</th>
                  <th className="text-left px-4 py-3">Department</th>
                  <th className="text-right px-6 py-3">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isProtected = u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
                  const alreadyAdmin = isProtected || adminUidSet.has(u.uid);
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3 font-medium text-[#0B1F3A]">{u.displayName}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">{u.email}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">
                        {u.studentIdNumber || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{u.department || "—"}</td>
                      <td className="px-6 py-3 text-right">
                        {alreadyAdmin ? (
                          <span className="text-xs font-medium text-[#0F766E]">Administrator</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyUid === u.uid}
                            onClick={() => handleGrant(u)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Grant Admin
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke administrator access?"
        description={`Remove ${revokeTarget?.email} from the administrator allowlist? They will revert to standard student access.`}
        confirmLabel="Revoke Access"
        destructive
        loading={busyUid === revokeTarget?.uid}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
