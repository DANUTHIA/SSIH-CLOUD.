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
        const [{ count: totalDatasets }, { count: pendingRequests }, { data: grants }] = await Promise.all([
          supabase!.from("platform_datasets").select("*", { count: "exact" }).eq("owner_organization", orgId),
          supabase!.from("dataset_access_requests").select("*", { count: "exact" }).eq("status", "pending"),
          supabase!.from("dataset_access_grants").select("download_count").eq("status", "approved"),
        ]);

        const totalDownloads = grants?.reduce((sum, d) => sum + (d.download_count || 0), 0) || 0;

        const { data: requests } = await supabase!.from("dataset_access_requests").select("status").eq("status", "approved");
        const approvedRequests = requests?.length || 0;

        if (!active) return;
        setStats({
          totalDatasets: totalDatasets || 0,
          pendingRequests: pendingRequests || 0,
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
