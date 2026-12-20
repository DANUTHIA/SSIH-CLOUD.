"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { MetadataList, PageHeader, SkeletonText } from "@/components/ui";

export default function AnalyticsPage() {
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [stats, setStats] = useState<{ totalDatasets: number; pendingRequests: number; approvedRequests: number; totalDownloads: number } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadStats = async () => {
      try {
        const { data: datasets, count: totalDatasets, error: datasetsError } = await supabase!
          .from("platform_datasets")
          .select("id", { count: "exact" })
          .eq("owner_organization_id", orgId);
        if (datasetsError) throw datasetsError;

        const datasetIds = datasets?.map((dataset) => dataset.id) ?? [];
        const [requestsResult, grantsResult] = datasetIds.length
          ? await Promise.all([
            supabase!.from("dataset_access_requests").select("status").in("dataset_id", datasetIds),
            supabase!.from("dataset_access_grants").select("download_count").eq("status", "approved").in("dataset_id", datasetIds),
          ])
          : [{ data: [], error: null }, { data: [], error: null }];
        if (requestsResult.error) throw requestsResult.error;
        if (grantsResult.error) throw grantsResult.error;

        const totalDownloads = grantsResult.data?.reduce((sum, d) => sum + (d.download_count || 0), 0) || 0;
        const pendingRequests = requestsResult.data?.filter((request) => request.status === "pending").length || 0;
        const approvedRequests = requestsResult.data?.filter((request) => request.status === "approved").length || 0;

        if (!active) return;
        setStats({
          totalDatasets: totalDatasets || 0,
          pendingRequests,
          approvedRequests,
          totalDownloads,
        });
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadStats();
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

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader title="Organization Analytics" description="Usage and performance metrics for your organization&apos;s datasets." />

      {stats && (
        <section aria-label="Organization analytics">
          <MetadataList
            layout="dl"
            items={[
              { label: "Total datasets", value: stats.totalDatasets.toLocaleString(), variant: "mono" },
              { label: "Pending requests", value: stats.pendingRequests.toLocaleString(), variant: "mono" },
              { label: "Approved requests", value: stats.approvedRequests.toLocaleString(), variant: "mono" },
              { label: "Total downloads", value: stats.totalDownloads.toLocaleString(), variant: "mono" },
            ]}
          />
        </section>
      )}
    </div>
  );
}
