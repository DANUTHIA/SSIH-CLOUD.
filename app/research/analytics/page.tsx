"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, Badge } from "@/components/ui";

export default function ResearchAnalyticsPage() {
  const [stats, setStats] = useState<{ openDatasets: number; savedSearches: number; dataWantedRequests: number; totalDownloads: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase not configured");
      setLoading(false);
      return;
    }

    const loadStats = async () => {
      if (!supabase) return;
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) return;

      const [{ count: openDatasets }, { count: savedSearches }, { count: dataWantedRequests }, { data: grants }] = await Promise.all([
        supabase!.from("platform_datasets").select("*", { count: "exact" }).eq("access_level", "open"),
        supabase!.from("saved_searches").select("*", { count: "exact" }).eq("user_id", user.id),
        supabase!.from("data_requests").select("*", { count: "exact" }).eq("sender_id", user.id),
        supabase!.from("dataset_access_grants").select("download_count"),
      ]);

      const totalDownloads = grants?.reduce((sum, d) => sum + (d.download_count || 0), 0) || 0;

      setStats({
        openDatasets: openDatasets || 0,
        savedSearches: savedSearches || 0,
        dataWantedRequests: dataWantedRequests || 0,
        totalDownloads,
      });
      setLoading(false);
    };

    loadStats().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-8 text-center text-[#0D3C25]/50">Loading research analytics...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;

  if (!stats) return <div className="p-8 text-center text-[#0D3C25]/70">No data available.</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Research Analytics</h1>
        <p className="text-[#0D3C25]/60 mt-1">Discovery and collaboration metrics for your research activity.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader title="Open Datasets" badge={<Badge variant="success" size="sm">{stats.openDatasets.toLocaleString()}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Datasets available for download.</p>
        </Card>
        <Card>
          <CardHeader title="Saved Searches" badge={<Badge variant="info" size="sm">{stats.savedSearches}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Your saved search queries.</p>
        </Card>
        <Card>
          <CardHeader title="Data Wanted Requests" badge={<Badge variant="warning" size="sm">{stats.dataWantedRequests}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">Your active data wanted requests.</p>
        </Card>
        <Card>
          <CardHeader title="Total Downloads" badge={<Badge variant="info" size="sm">{stats.totalDownloads.toLocaleString()}</Badge>} />
          <p className="text-sm text-[#0D3C25]/70">All-time downloads.</p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Search frequency by theme", value: "Not available", note: "Requires aggregation API" },
          { label: "Most accessed counties", value: "Not available", note: "Requires aggregation API" },
          { label: "Collaboration trends", value: "Not available", note: "Requires aggregation API" },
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
