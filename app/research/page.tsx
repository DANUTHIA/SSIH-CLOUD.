"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import {
  Badge,
  Button,
  MetadataList,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  TableEmpty,
} from "@/components/ui";

type ResearchStats = {
  availableDatasets: number;
  savedSearches: number;
  dataWantedRequests: number;
  collaborations: number;
};

type RecommendedDataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  format: string;
  county: string;
  access_level: string;
};

export default function ResearchDashboardPage() {
  const [stats, setStats] = useState<ResearchStats | null>(null);
  const [recommended, setRecommended] = useState<RecommendedDataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase not configured");
      setLoading(false);
      return;
    }

    const loadData = async () => {
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) return;

      const [{ count: availableDatasets }, { count: savedSearches }, { count: dataWantedRequests }, { data: recDatasets }] = await Promise.all([
        supabase!.from("platform_datasets").select("*", { count: "exact" }).eq("access_level", "open"),
        supabase!.from("saved_searches").select("*", { count: "exact" }).eq("user_id", user.id),
        supabase!.from("data_requests").select("*", { count: "exact" }).eq("sender_id", user.id),
        supabase!.from("platform_datasets").select("id, title, document_type, year, format, county, access_level").eq("access_level", "open").order("created_at", { ascending: false }).limit(5),
      ]);

      setStats({
        availableDatasets: availableDatasets || 0,
        savedSearches: savedSearches || 0,
        dataWantedRequests: dataWantedRequests || 0,
        collaborations: 0,
      });
      setRecommended(recDatasets || []);
      setLoading(false);
    };

    loadData().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-6 text-center text-[#0D3C25]/50">Loading research dashboard…</div>;
  if (error) return <div className="p-6 text-center text-[#991B1B]">{error}</div>;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-8">
      <PageHeader
        title="Research dashboard"
        description="Discover datasets, save searches, and collaborate with other researchers."
        actions={
          <Link href="/search"><Button variant="primary">Browse datasets</Button></Link>
        }
      />

      {stats && (
        <section aria-label="Your activity">
          <MetadataList
            layout="dl"
            items={[
              { label: "Open datasets", value: stats.availableDatasets.toLocaleString(), variant: "mono" },
              { label: "Saved searches", value: stats.savedSearches.toLocaleString(), variant: "mono" },
              { label: "Data wanted requests", value: stats.dataWantedRequests.toLocaleString(), variant: "mono" },
              { label: "Active collaborations", value: stats.collaborations.toLocaleString(), variant: "mono" },
            ]}
          />
        </section>
      )}

      <section aria-label="Recommended datasets">
        <h2 className="text-lg font-bold text-[#0D3C25] text-balance">Recommended datasets</h2>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Title</Th>
              <Th align="center">Format</Th>
              <Th align="center">County</Th>
              <Th align="center" nowrap>Year</Th>
              <Th align="center">Access</Th>
            </Tr>
          </Thead>
          <Tbody>
            {recommended.length === 0 ? (
              <TableEmpty colSpan={5} message="No open datasets available yet" />
            ) : (
              recommended.map((dataset) => (
                <Tr key={dataset.id} className="hover:bg-[#F0F7F3] transition-colors">
                  <Td>
                    <Link href={`/dashboard?search=${encodeURIComponent(dataset.title)}`} className="font-medium text-[#0D3C25] hover:text-[#1E7A55] underline-offset-4 hover:underline truncate max-w-[28ch] block">
                      {dataset.title}
                    </Link>
                  </Td>
                  <Td align="center" className="font-mono text-[var(--color-pin)]">{dataset.format}</Td>
                  <Td align="center" className="font-mono text-[var(--color-pin)]">{dataset.county}</Td>
                  <Td align="center" className="font-mono tabular-nums text-[var(--color-ink)]">{dataset.year}</Td>
                  <Td align="center">
                    <Badge variant={dataset.access_level === "open" ? "success" : "warning"} size="sm">{dataset.access_level}</Badge>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </section>

      <section aria-label="Quick actions">
        <h2 className="text-lg font-bold text-[#0D3C25] text-balance">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Link href="/search"><Button variant="primary" fullWidth>Search datasets</Button></Link>
          <Link href="/data-wanted"><Button variant="secondary" fullWidth>Data wanted board</Button></Link>
          <Link href="/research/saved-searches"><Button variant="ghost" fullWidth>Saved searches</Button></Link>
          <Link href="/research/analytics"><Button variant="ghost" fullWidth>Research analytics</Button></Link>
        </div>
      </section>
    </div>
  );
}
