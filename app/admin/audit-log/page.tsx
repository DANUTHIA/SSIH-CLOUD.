"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/app/lib/admin-api";
import { Card, CardHeader, CardActions, Button, Input, Select, Badge } from "@/components/ui";

type AuditEntry = {
  id: number;
  action: string;
  resource_type: string;
  resource_id: string | null;
  old_status: string | null;
  new_status: string | null;
  occurred_at: string;
  actor_email: string | null;
  actor_name: string | null;
};

type AuditFilters = {
  resourceType: string;
  action: string;
  actorId: string;
  resourceId: string;
  fromDate: string;
  toDate: string;
};

const emptyFilters: AuditFilters = {
  resourceType: "",
  action: "",
  actorId: "",
  resourceId: "",
  fromDate: "",
  toDate: "",
};

const actionColors: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  insert: "success",
  update: "warning",
  delete: "danger",
  ban: "danger",
  unban: "success",
  content_wipe: "danger",
  approve: "success",
  reject: "danger",
  request_changes: "warning",
};

const resourceTypeColors: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  platform_datasets: "info",
  dataset_access_requests: "warning",
  user_authorizations: "default",
  registration_applications: "success",
  organizations: "info",
  documents: "default",
  data_requests: "warning",
  messages: "default",
  hub_audit_log: "default",
};

export default function AdminAuditLog() {
  const [filters, setFilters] = useState<AuditFilters>(emptyFilters);
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const queryClient = useQueryClient();

  const queryKey = ["admin", "audit-log", page, filters];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String(page * pageSize),
      });
      if (filters.resourceType) params.set("resource_type", filters.resourceType);
      if (filters.action) params.set("action", filters.action);
      if (filters.actorId) params.set("actor_id", filters.actorId);
      if (filters.resourceId) params.set("resource_id", filters.resourceId);
      if (filters.fromDate) params.set("from_date", filters.fromDate);
      if (filters.toDate) params.set("to_date", filters.toDate);

      const response = await adminApi(`/api/admin/audit-log?${params.toString()}`);
      return response as { entries: AuditEntry[]; total: number; limit: number; offset: number };
    },
  });

  if (query.isPending) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Loading audit log…</div>;
  if (query.error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{query.error.message}</p>;

  const data = query.data;
  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;

  const uniqueResourceTypes = [...new Set(entries.map((e) => e.resource_type))].sort();
  const uniqueActions = [...new Set(entries.map((e) => e.action))].sort();

  return (
    <div className="space-y-6">
      <CardHeader
        title="Audit log"
        subtitle="All administrative and system actions are recorded here. Filter by resource, action, actor, or date range."
        badge={<Badge variant="info" size="sm">Security & compliance</Badge>}
      />

      <Card className="border-[var(--color-pin)]/20 bg-[var(--color-cream)]">
        <div className="p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Resource type"
              value={filters.resourceType}
              onChange={(e) => setFilters((f) => ({ ...f, resourceType: e.target.value }))}
              options={[{ value: "", label: "All resource types" }, ...uniqueResourceTypes.map((t) => ({ value: t, label: t }))]}
            />
            <Select
              label="Action"
              value={filters.action}
              onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
              options={[{ value: "", label: "All actions" }, ...uniqueActions.map((a) => ({ value: a, label: a }))]}
            />
            <Input
              label="Actor ID"
              value={filters.actorId}
              onChange={(e) => setFilters((f) => ({ ...f, actorId: e.target.value }))}
              placeholder="User UUID"
            />
            <Input
              label="Resource ID"
              value={filters.resourceId}
              onChange={(e) => setFilters((f) => ({ ...f, resourceId: e.target.value }))}
              placeholder="Resource UUID"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              type="date"
              label="From date"
              value={filters.fromDate}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
            />
            <Input
              type="date"
              label="To date"
              value={filters.toDate}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
            />
            <div className="sm:col-span-2 flex items-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)} className="min-h-[44px] h-10">Clear filters</Button>
              <Button variant="primary" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })} className="min-h-[44px] h-10">Refresh</Button>
            </div>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden bg-[var(--color-surface)]">
        <div className="overflow-x-auto" role="region" aria-label="Audit log entries table" tabIndex={0}>
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-[var(--color-ink)]/5 text-xs uppercase tracking-wide text-[var(--color-ink)]/50">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource type</th>
                <th className="px-4 py-3">Resource ID</th>
                <th className="px-4 py-3">Status change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {entries.map((entry) => (
                <tr key={entry.id} className="bg-[var(--color-cream)]">
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-[var(--color-ink)]/70">
                    {new Intl.DateTimeFormat("en-KE", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Africa/Nairobi",
                    }).format(new Date(entry.occurred_at))}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col">
                      <span className="font-medium text-[var(--color-ink)]">{entry.actor_name ?? "System"}</span>
                      <span className="text-xs text-[var(--color-ink)]/50 font-mono">{entry.actor_email ?? "—"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={actionColors[entry.action] ?? "default"} size="sm">
                      {entry.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={resourceTypeColors[entry.resource_type] ?? "default"} size="sm">
                      {entry.resource_type}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-xs text-[var(--color-ink)]/50">{entry.resource_id ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 text-xs">
                      {entry.old_status && (
                        <span className="px-2 py-0.5 rounded bg-[var(--color-danger-bg)] text-[var(--color-danger)]">
                          {entry.old_status}
                        </span>
                      )}
                      {entry.old_status && entry.new_status && <span className="text-[var(--color-ink)]/40">→</span>}
                      {entry.new_status && (
                        <span className="px-2 py-0.5 rounded bg-[var(--color-success-bg)] text-[var(--color-success)]">
                          {entry.new_status}
                        </span>
                      )}
                      {entry.old_status === null && entry.new_status === null && (
                        <span className="text-[var(--color-ink)]/40">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-ink)]/60">No audit entries match the current filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <CardActions className="justify-between">
          <span className="text-sm text-[var(--color-ink)]/60">{total} entries</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="min-h-[44px] h-10">Previous</Button>
            <Button variant="ghost" size="sm" disabled={(page + 1) * pageSize >= total} onClick={() => setPage((p) => p + 1)} className="min-h-[44px] h-10">Next</Button>
          </div>
        </CardActions>
      </Card>
    </div>
  );
}