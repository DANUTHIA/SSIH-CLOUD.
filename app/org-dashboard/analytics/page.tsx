"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Card, CardHeader, Badge } from "@/components/ui";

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

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading analytics...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading analytics...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  if (!stats) return <div className="p-8 text-center text-[#0D3C25]/70">No data available.</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Organization Analytics</h1>
        <p className="text-[#0D3C25]/60 mt-1">Usage and performance metrics for your organization&apos;s datasets.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader title="Total Datasets" badge={<Badge variant="info" size="sm">{stats.totalDatasets}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Datasets owned by your organization.</p>
        </Card>
        <Card>
          <CardHeader title="Pending Requests" badge={<Badge variant="warning" size="sm">{stats.pendingRequests}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Access requests awaiting review.</p>
        </Card>
        <Card>
          <CardHeader title="Approved Requests" badge={<Badge variant="success" size="sm">{stats.approvedRequests}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Access requests approved this period.</p>
        </Card>
        <Card>
          <CardHeader title="Total Downloads" badge={<Badge variant="info" size="sm">{stats.totalDownloads.toLocaleString()}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">All-time downloads of your datasets.</p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Upload frequency", value: "Not available", note: "Requires scoped aggregation API" },
          { label: "Storage by county", value: "Not available", note: "Requires scoped aggregation API" },
          { label: "User activity heatmap", value: "Not available", note: "Requires scoped aggregation API" },
        ].map((item) => (
          <Card key={item.label} className="bg-[#F7F4EC]">
            <CardHeader title={item.label} />
            <Badge variant="info" size="sm">{item.value}</Badge>
            <p className="mt-2 text-[10px] text-[#0D3C25]/50">{item.note}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
