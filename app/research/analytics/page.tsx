"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { MetadataList, PageHeader, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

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

  if (loading) return <div className="p-6 text-center text-[#0D3C25]/50">Loading research analytics…</div>;
  if (error) return <div className="p-6 text-center text-[#991B1B]">{error}</div>;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-8">
      <PageHeader
        title="Research analytics"
        description="Discovery and collaboration metrics for your research activity."
      />

      {stats && (
        <section aria-label="Your activity">
          <MetadataList layout="dl" items={[
            { label: "Open datasets", value: stats.openDatasets.toLocaleString(), variant: "mono" },
            { label: "Saved searches", value: stats.savedSearches.toLocaleString(), variant: "mono" },
            { label: "Data wanted requests", value: stats.dataWantedRequests.toLocaleString(), variant: "mono" },
            { label: "Total downloads", value: stats.totalDownloads.toLocaleString(), variant: "mono" },
          ]} />
        </section>
      )}

      <section aria-label="Planned metrics">
        <h2 className="text-lg font-bold text-[#0D3C25] text-balance">Planned metrics</h2>
        <p className="mt-2 text-sm text-[#0D3C25]/70">The following breakdowns require an aggregation API and are not yet available.</p>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Metric</Th>
              <Th align="center">Value</Th>
              <Th>Note</Th>
            </Tr>
          </Thead>
          <Tbody>
            {[
              { label: "Search frequency by theme", note: "Requires aggregation API" },
              { label: "Most accessed counties", note: "Requires aggregation API" },
              { label: "Collaboration trends", note: "Requires aggregation API" },
            ].map((item) => (
              <Tr key={item.label} className="hover:bg-[#F0F7F3] transition-colors">
                <Td className="text-[#0D3C25]">{item.label}</Td>
                <Td align="center" className="font-mono tabular-nums text-[#0D3C25]/50">Not available</Td>
                <Td className="text-xs text-[#0D3C25]/50">{item.note}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </section>
    </div>
  );
}
