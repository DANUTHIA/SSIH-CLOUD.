"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import QuietDatasetsNudge from "@/features/dashboard/QuietDatasetsNudge";
import { Badge, Button, EmptyState, MetadataList, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr, TableHeader } from "@/components/ui";

type OrgStats = {
  totalDatasets: number;
  pendingRequests: number;
  approvedRequests: number;
  accessGrants: number;
};

type RecentActivity = {
  id: string;
  type: "dataset_uploaded" | "access_request" | "access_approved" | "access_denied";
  title: string;
  timestamp: string;
};

const activityLabels: Record<RecentActivity["type"], string> = {
  dataset_uploaded: "Dataset uploaded",
  access_request: "Access request",
  access_approved: "Access approved",
  access_denied: "Access denied",
};

export default function OrgDashboardPage() {
  const router = useRouter();
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [stats, setStats] = useState<OrgStats | null>(null);
  const [activity, setActivity] = useState<RecentActivity[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadStats = async () => {
      try {
        const { data: { user } } = await supabase!.auth.getUser();
        if (!user || !active) return;

        const { data: datasets, count: totalDatasets, error: datasetsError } = await supabase!
          .from("platform_datasets")
          .select("id", { count: "exact" })
          .eq("owner_organization_id", orgId);
        if (datasetsError) throw datasetsError;

        const datasetIds = datasets?.map((d) => d.id) || [];

        const [requestsResult, downloadsResult] = datasetIds.length
          ? await Promise.all([
            supabase!.from("dataset_access_requests").select("id, status").in("dataset_id", datasetIds),
            supabase!.from("dataset_access_grants").select("id, payment_id, pending_owner_approval, revoked_at").in("dataset_id", datasetIds),
          ])
          : [{ data: [], error: null }, { data: [], error: null }];
        if (requestsResult.error) throw requestsResult.error;
        if (downloadsResult.error) throw downloadsResult.error;

        const accessGrants = downloadsResult.data?.length || 0;
        const pendingPaidGrants = downloadsResult.data?.filter(
          (grant) => grant.payment_id !== null && grant.pending_owner_approval === true && !grant.revoked_at,
        ).length || 0;
        const pendingRequests =
          (requestsResult.data?.filter((request) => request.status === "pending").length || 0) +
          pendingPaidGrants;
        const approvedRequests = requestsResult.data?.filter((request) => request.status === "approved").length || 0;

        if (!active) return;
        setStats({ totalDatasets: totalDatasets || 0, pendingRequests, approvedRequests, accessGrants });

        const requestIds = requestsResult.data?.map((request) => request.id) ?? [];
        const activityResults = datasetIds.length || requestIds.length
          ? await Promise.all([
            datasetIds.length
              ? supabase!.from("hub_audit_log").select("*").eq("resource_type", "platform_datasets").in("resource_id", datasetIds)
              : Promise.resolve({ data: [], error: null }),
            requestIds.length
              ? supabase!.from("hub_audit_log").select("*").eq("resource_type", "dataset_access_requests").in("resource_id", requestIds)
              : Promise.resolve({ data: [], error: null }),
          ])
          : [{ data: [], error: null }, { data: [], error: null }];
        const activityError = activityResults.find((result) => result.error)?.error;
        if (activityError) throw activityError;
        const recentActivity = activityResults.flatMap((result) => result.data ?? [])
          .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
          .slice(0, 10);

        if (!active) return;
        setActivity((recentActivity || []).map((a) => ({
          id: a.id.toString(),
          type: a.action as RecentActivity["type"],
          title: a.resource_type === "platform_datasets" ? `Dataset ${a.action}: ${a.resource_id}` : `Access request ${a.action}`,
          timestamp: a.occurred_at,
        })));
      } catch (err) {
        if (!active) return;
        setLoadError((err as { message?: string } | null | undefined)?.message ?? "Failed to load dashboard data.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadStats();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (error) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }
  if (!resolving && !hasOrganization) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (resolving || !loaded) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm space-y-4">
        <SkeletonText lines={3} />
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

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Organization Dashboard"
        description="Manage your organization&apos;s datasets, access requests, and team."
        actions={<Button asChild href="/org-dashboard/upload" variant="primary">Upload dataset</Button>}
      />

      {stats && (
        <section aria-label="Organization summary">
          <MetadataList
            layout="dl"
            items={[
              { label: "Total datasets", value: stats.totalDatasets.toLocaleString(), variant: "mono" },
              { label: "Pending access requests", value: stats.pendingRequests.toLocaleString(), variant: "mono" },
              { label: "Approved requests", value: stats.approvedRequests.toLocaleString(), variant: "mono" },
              { label: "Access grants", value: stats.accessGrants.toLocaleString(), variant: "mono" },
            ]}
          />
        </section>
      )}

      <QuietDatasetsNudge orgId={orgId} />

      <section aria-label="Recent activity">
        <TableHeader title="Recent activity" description="Activity across your organization&apos;s datasets." />
        {activity.length === 0 ? (
          <EmptyState
            title="No recent activity"
            description="Activity across your organization&apos;s datasets will appear here."
            action={{ label: "View all activity", variant: "outline", onClick: () => router.push("/org-dashboard/activity") }}
          />
        ) : (
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>Activity</Th>
                <Th align="center">Type</Th>
                <Th align="center" nowrap>When</Th>
              </Tr>
            </Thead>
            <Tbody>
              {activity.map((item) => (
                <Tr key={item.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                  <Td className="font-medium text-[var(--color-ink)] truncate">{item.title}</Td>
                  <Td align="center">
                    <Badge variant="info" size="sm">{activityLabels[item.type]}</Badge>
                  </Td>
                  <Td align="center" className="font-mono tabular-nums text-[var(--color-ink)]/70 text-xs">
                    {new Date(item.timestamp).toLocaleString()}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </section>

      <section aria-label="Quick actions">
        <TableHeader title="Quick actions" />
        <div className="grid gap-3 sm:grid-cols-4">
          <Button asChild href="/org-dashboard/upload" variant="primary" fullWidth>
            Upload dataset
          </Button>
          <Button asChild href="/org-dashboard/access-requests" variant="secondary" fullWidth>
            Review requests
          </Button>
          <Button asChild href="/org-dashboard/datasets" variant="ghost" fullWidth>
            Manage datasets
          </Button>
          <Button asChild href="/org-dashboard/analytics" variant="ghost" fullWidth>
            View analytics
          </Button>
        </div>
      </section>
    </div>
  );
}
