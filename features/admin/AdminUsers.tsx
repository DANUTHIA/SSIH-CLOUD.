"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../../app/lib/admin-api";
import {
  adminKeys,
  loadAdminSession,
  loadAdminUsers,
  type AdminUser,
} from "./admin-queries";

const roles = ["student", "professional", "reviewer", "admin", "manager", "member"];

function registration(user: AdminUser) {
  return Array.isArray(user.registration_applications)
    ? user.registration_applications[0]
    : user.registration_applications;
}

export default function AdminUsers() {
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({ queryKey: adminKeys.session, queryFn: loadAdminSession });
  const usersQuery = useQuery({ queryKey: adminKeys.users(page), queryFn: () => loadAdminUsers(page) });
  const updateMutation = useMutation({
    mutationFn: ({ userId, changes }: { userId: string; changes: Record<string, unknown> }) =>
      adminApi(`/api/admin/users/${userId}`, { method: "PATCH", body: JSON.stringify(changes) }),
    onSuccess: async () => {
      setNotice("Authorization updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
    onError: (error) => setNotice(error.message),
  });

  if (usersQuery.isPending || sessionQuery.isPending) return <p className="p-6 text-sm text-slate-600">Loading user authorizations…</p>;
  if (usersQuery.error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{usersQuery.error.message}</p>;
  if (sessionQuery.error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{sessionQuery.error.message}</p>;
  const result = usersQuery.data;
  const currentUserId = sessionQuery.data.userId;

  const toggleGrant = (user: AdminUser, field: "can_upload" | "can_publish") => {
    const nextValue = !user[field];
    if (nextValue && !window.confirm(`Confirm that organization or license verification is complete before enabling ${field === "can_upload" ? "uploads" : "publishing"} for this account.`)) {
      return;
    }
    updateMutation.mutate({
      userId: user.user_id,
      changes: { [field]: nextValue, verificationConfirmed: nextValue },
    });
  };

  return (
    <section className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Identity & access</p>
        <h2 className="mt-1 text-2xl font-bold">User authorizations</h2>
        <p className="mt-2 text-sm text-slate-600">Role changes and write grants are server-authorized and audited. Organization/license verification remains an operator workflow.</p>
      </header>
      {notice && <p role="status" className="rounded border border-slate-200 bg-white p-3 text-sm text-slate-700">{notice}</p>}
      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Upload</th>
              <th className="px-4 py-3">Publish</th>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Account access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.users.map((user) => {
              const profile = registration(user);
              const isCurrentUser = user.user_id === currentUserId;
              return (
                <tr key={user.user_id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{profile?.full_name ?? "Unknown user"}</p>
                    <p className="text-xs text-slate-500">{profile?.email ?? user.user_id}</p>
                    <p className="mt-1 text-xs capitalize text-slate-500">{profile?.portal ?? "unknown"} portal</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={user.is_active && user.access_status === "approved" ? "text-emerald-800" : "text-rose-800"}>
                      {user.is_active ? user.access_status : "inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${profile?.email ?? user.user_id}`}
                      value={user.role}
                      disabled={updateMutation.isPending || user.access_status !== "approved"}
                      onChange={(event) => {
                        if (window.confirm(`Change this account's role to ${event.target.value}?`)) {
                          updateMutation.mutate({ userId: user.user_id, changes: { role: event.target.value } });
                        }
                      }}
                      className="rounded border border-slate-300 px-2 py-1"
                    >
                      {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={updateMutation.isPending || user.access_status !== "approved"}
                      onClick={() => toggleGrant(user, "can_upload")}
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      {user.can_upload ? "Enabled" : "Disabled"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={updateMutation.isPending || user.access_status !== "approved"}
                      onClick={() => toggleGrant(user, "can_publish")}
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      {user.can_publish ? "Enabled" : "Disabled"}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{user.organization_id ?? "Not assigned"}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={updateMutation.isPending || user.access_status !== "approved" || isCurrentUser}
                      onClick={() => {
                        const nextActive = !user.is_active;
                        if (window.confirm(`${nextActive ? "Reactivate" : "Deactivate"} access for ${profile?.email ?? user.user_id}?`)) {
                          updateMutation.mutate({
                            userId: user.user_id,
                            changes: { is_active: nextActive },
                          });
                        }
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      {user.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {result.users.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No authorization records.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>{result.total} authorizations</span>
        <div className="flex gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)} className="rounded border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40">Previous</button>
          <button type="button" disabled={(page + 1) * result.pageSize >= result.total} onClick={() => setPage((current) => current + 1)} className="rounded border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}
