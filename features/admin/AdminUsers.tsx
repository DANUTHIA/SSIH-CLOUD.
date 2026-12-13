"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../../app/lib/admin-api";
import { supabase } from "../../app/lib/supabase";
import {
  adminKeys,
  loadAdminSession,
  loadAdminUsers,
  type AdminUser,
} from "./admin-queries";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Select, Badge, Tag } from "../../components/ui";

const roles = ["student", "professional", "reviewer", "admin", "manager", "member", "organization"];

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

  const organizationsQuery = useQuery({
    queryKey: ["admin", "organizations"],
    queryFn: async () => {
      if (!supabase) return [];
      const { data, error } = await supabase.from("organizations").select("id, canonical_name").order("canonical_name");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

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

  const banMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      adminApi(`/api/admin/users/${userId}/ban`, { method: "POST", body: JSON.stringify({ reason }) }),
    onSuccess: async () => {
      setNotice("User banned successfully.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
    onError: (error) => setNotice(error.message),
  });

  const unbanMutation = useMutation({
    mutationFn: (userId: string) =>
      adminApi(`/api/admin/users/${userId}/ban`, { method: "DELETE" }),
    onSuccess: async () => {
      setNotice("User unbanned successfully.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
    onError: (error) => setNotice(error.message),
  });

  const wipeMutation = useMutation({
    mutationFn: ({ userId, contentTypes }: { userId: string; contentTypes: string[] }) =>
      adminApi(`/api/admin/users/${userId}/content`, { method: "POST", body: JSON.stringify({ confirm: true, contentTypes }) }),
    onSuccess: async () => {
      setNotice("User content wiped successfully.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      await queryClient.invalidateQueries({ queryKey: adminKeys.overview });
    },
    onError: (error) => setNotice(error.message),
  });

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

  const handleOrganizationChange = (
    user: AdminUser,
    organizationId: string | null,
  ) => {
    const orgName = organizationId
      ? organizationsQuery.data?.find((org: { id: string; canonical_name: string }) => org.id === organizationId)?.canonical_name ?? organizationId
      : "not assigned";
    if (!window.confirm(`Set organization for this account to ${orgName}?`)) {
      return;
    }
    updateMutation.mutate({
      userId: user.user_id,
      changes: { organization_id: organizationId },
    });
  };

  const handleBan = (user: AdminUser) => {
    const isBanned = user.access_status === "revoked" || !user.is_active;
    if (isBanned) {
      if (window.confirm(`Unban ${profile?.email ?? user.user_id}? This will restore their access.`)) {
        unbanMutation.mutate(user.user_id);
      }
    } else {
      const reason = window.prompt(`Ban ${profile?.email ?? user.user_id}? Enter reason (min 10 chars):`);
      if (reason && reason.trim().length >= 10) {
        banMutation.mutate({ userId: user.user_id, reason: reason.trim() });
      } else if (reason !== null) {
        alert("Reason must be at least 10 characters.");
      }
    }
  };

  const handleWipe = (user: AdminUser) => {
    const confirm = window.confirm(`PERMANENTLY DELETE all content for ${profile?.email ?? user.user_id}? This cannot be undone.`);
    if (confirm) {
      const doubleConfirm = window.prompt(`Type "DELETE ALL CONTENT" to confirm:`);
      if (doubleConfirm === "DELETE ALL CONTENT") {
        wipeMutation.mutate({ userId: user.user_id, contentTypes: ["all"] });
      }
    }
  };

  if (usersQuery.isPending || sessionQuery.isPending || organizationsQuery.isPending) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading user authorizations…</div>;
  if (usersQuery.error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{usersQuery.error.message}</p>;
  if (sessionQuery.error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{sessionQuery.error.message}</p>;
  const result = usersQuery.data;
  const currentUserId = sessionQuery.data.userId;

  return (
    <section className="space-y-4">
      <CardHeader
        title="User authorizations"
        subtitle="Role changes and write grants are server-authorized and audited. Organization/license verification remains an operator workflow."
        badge={<Badge variant="info" size="sm">Identity & access</Badge>}
      />
      {notice && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 p-3 text-sm text-[#0D3C25]">{notice}</p>}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-[#0D3C25]/5 text-xs uppercase tracking-wide text-[#0D3C25]/50">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Upload</th>
                <th className="px-4 py-3">Publish</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Account access</th>
                <th className="px-4 py-3">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E7A55]/20">
              {result.users.map((user) => {
                const profile = registration(user);
                const isCurrentUser = user.user_id === currentUserId;
                const isBanned = user.access_status === "revoked" || !user.is_active;
                return (
                  <tr key={user.user_id} className="bg-[#F7F4EC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0D3C25]">{profile?.full_name ?? "Unknown user"}</p>
                      <p className="text-xs text-[#0D3C25]/50">{profile?.email ?? user.user_id}</p>
                      <p className="mt-1 text-xs capitalize text-[#0D3C25]/50">{profile?.portal ?? "unknown"} portal</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={user.is_active && user.access_status === "approved" ? "success" : "danger"} size="sm">
                        {user.is_active ? user.access_status : "inactive"}
                      </Badge>
                      {isBanned && <span className="ml-2 text-xs text-[#EF4444]">(Banned)</span>}
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        label=""
                        id={`role-${user.user_id}`}
                        value={user.role}
                        disabled={updateMutation.isPending || user.access_status !== "approved" || isBanned || isCurrentUser}
                        onChange={(event) => {
                          if (window.confirm(`Change this account's role to ${event.target.value}?`)) {
                            updateMutation.mutate({ userId: user.user_id, changes: { role: event.target.value } });
                          }
                        }}
                        options={roles.map((role) => ({ value: role, label: role }))}
                        className="w-36"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant={user.can_upload ? "success" : "ghost"}
                        size="sm"
                        disabled={updateMutation.isPending || user.access_status !== "approved" || isBanned}
                        onClick={() => toggleGrant(user, "can_upload")}
                      >
                        {user.can_upload ? "Enabled" : "Disabled"}
                      </Button>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant={user.can_publish ? "success" : "ghost"}
                        size="sm"
                        disabled={updateMutation.isPending || user.access_status !== "approved" || isBanned}
                        onClick={() => toggleGrant(user, "can_publish")}
                      >
                        {user.can_publish ? "Enabled" : "Disabled"}
                      </Button>
                    </td>
                    <td className="px-4 py-3">
                      {organizationsQuery.isPending ? (
                        <span className="text-xs text-[#0D3C25]/40">Loading…</span>
                      ) : user.access_status !== "approved" || !user.is_active || updateMutation.isPending || user.user_id === currentUserId ? (
                        <span className="font-mono text-xs text-[#0D3C25]/50">{user.organizations?.canonical_name ?? "Not assigned"}</span>
                      ) : (
                        <Select
                          label=""
                          id={`organization-${user.user_id}`}
                          value={user.organization_id ?? ""}
                          disabled={updateMutation.isPending}
                          onChange={(event) => {
                            const organizationId = event.target.value === "" ? null : event.target.value;
                            handleOrganizationChange(user, organizationId);
                          }}
                          options={[
                            { value: "", label: "Not assigned" },
                            ...((organizationsQuery.data ?? []).map((org: { id: string; canonical_name: string }) => ({ value: org.id, label: org.canonical_name }))),
                          ]}
                          className="w-48"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant={user.is_active ? "danger" : "success"}
                        size="sm"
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
                      >
                        {user.is_active ? "Deactivate" : "Reactivate"}
                      </Button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant={isBanned ? "success" : "danger"}
                          size="sm"
                          disabled={banMutation.isPending || unbanMutation.isPending || isCurrentUser || user.is_platform_admin}
                          onClick={() => handleBan(user)}
                        >
                          {isBanned ? "Unban" : "Ban"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={wipeMutation.isPending || isCurrentUser || user.is_platform_admin}
                          onClick={() => handleWipe(user)}
                          className="text-[#EF4444] hover:bg-[#FEF2F2]"
                          title="Permanently delete all user content"
                        >
                          Wipe Content
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {result.users.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-[#0D3C25]/60">No authorization records.</td></tr>}
            </tbody>
          </table>
        </div>
        <CardActions className="justify-between">
          <span className="text-sm text-[#0D3C25]/60">{result.total} authorizations</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <Button variant="ghost" size="sm" disabled={(page + 1) * result.pageSize >= result.total} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </CardActions>
      </Card>
    </section>
  );
}