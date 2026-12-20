"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge, EmptyState, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

type ActivityItem = {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  actor_id: string | null;
  occurred_at: string;
};

export default function ActivityPage() {
  const router = useRouter();
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadActivity = async () => {
      try {
        const { data: datasets, error: datasetsError } = await supabase!
          .from("platform_datasets")
          .select("id")
          .eq("owner_organization_id", orgId);
        if (datasetsError) throw datasetsError;

        const datasetIds = (datasets ?? []).map((d) => d.id);

        const { data: acts, error: actsError } = await supabase!
          .from("hub_audit_log")
          .select("*")
          .in("resource_id", datasetIds.length > 0 ? datasetIds : [""])
          .order("occurred_at", { ascending: false })
          .limit(50);

        if (actsError) {
          if (active) { setLoadError(actsError.message); setLoaded(true); }
          return;
        }

        if (!active) return;
        setActivity((acts ?? []) as ActivityItem[]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load activity.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadActivity();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (resolving || !loaded) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm space-y-4">
        <SkeletonText lines={3} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }
  if (!hasOrganization) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{loadError}</p>
      </div>
    );
  }

  const actionLabels: Record<string, string> = {
    INSERT: "Created",
    UPDATE: "Updated",
    DELETE: "Deleted",
    INSERTED: "Created",
    UPDATED: "Updated",
    DELETED: "Deleted",
  };

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader title="Activity Log" description="Recent activity across your organization&apos;s datasets." />

      {activity.length === 0 ? (
        <EmptyState
          title="No recent activity"
          description="Activity across your organization&apos;s datasets will appear here."
          action={{ label: "View datasets", variant: "outline", onClick: () => router.push("/org-dashboard/datasets") }}
        />
      ) : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>When</Th>
              <Th>Action</Th>
              <Th align="center">Resource</Th>
              <Th align="center">Type</Th>
            </Tr>
          </Thead>
          <Tbody>
            {activity.map((item) => (
              <Tr key={item.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                <Td className="font-mono tabular-nums text-[var(--color-ink)]/70 text-xs">{new Date(item.occurred_at).toLocaleString()}</Td>
                <Td className="font-medium text-[var(--color-ink)] truncate">{actionLabels[item.action] || item.action} {item.resource_type}</Td>
                <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs truncate">{item.resource_id ? `ID ${item.resource_id}` : "—"}</Td>
                <Td align="center">
                  <Badge variant="info" size="sm">{item.resource_type}</Badge>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
    </div>
  );
}
