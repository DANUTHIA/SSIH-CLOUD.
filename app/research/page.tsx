"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Badge } from "@/components/ui";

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

  if (loading) return <div className="p-8 text-center text-[#0D3C25]/50">Loading research dashboard...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Research Portal</h1>
        <p className="text-[#0D3C25]/60 mt-1">Discover datasets, save searches, and collaborate with other researchers.</p>
      </header>

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader title="Open Datasets" badge={<Badge variant="success" size="sm">{stats.availableDatasets.toLocaleString()}</Badge>} />
            <CardMeta>
              <CardMetaItem label="Available for download" value={stats.availableDatasets.toLocaleString()} />
            </CardMeta>
            <CardActions>
              <Link href="/search"><Button variant="ghost" size="sm">Browse all</Button></Link>
            </CardActions>
          </Card>
          <Card>
            <CardHeader title="Saved Searches" badge={<Badge variant="info" size="sm">{stats.savedSearches}</Badge>} />
            <CardMeta>
              <CardMetaItem label="Active alerts" value={stats.savedSearches} />
            </CardMeta>
            <CardActions>
              <Link href="/research/saved-searches"><Button variant="ghost" size="sm">Manage</Button></Link>
            </CardActions>
          </Card>
          <Card>
            <CardHeader title="Data Wanted Requests" badge={<Badge variant="warning" size="sm">{stats.dataWantedRequests}</Badge>} />
            <CardMeta>
              <CardMetaItem label="Your requests" value={stats.dataWantedRequests} />
            </CardMeta>
            <CardActions>
              <Link href="/data-wanted"><Button variant="ghost" size="sm">View board</Button></Link>
            </CardActions>
          </Card>
          <Card>
            <CardHeader title="Active Collaborations" badge={<Badge variant="info" size="sm">{stats.collaborations}</Badge>} />
            <CardMeta>
              <CardMetaItem label="Ongoing projects" value={stats.collaborations} />
            </CardMeta>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Quick Actions" badge={<Badge variant="info" size="sm">Shortcuts</Badge>} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/search"><Button variant="primary" className="h-14"><SearchIcon className="mr-2 h-5 w-5" /> Search Datasets</Button></Link>
            <Link href="/data-wanted"><Button variant="secondary" className="h-14"><WantedIcon className="mr-2 h-5 w-5" /> Data Wanted Board</Button></Link>
            <Link href="/research/saved-searches"><Button variant="ghost" className="h-14"><SaveIcon className="mr-2 h-5 w-5" /> Saved Searches</Button></Link>
            <Link href="/research/analytics"><Button variant="ghost" className="h-14"><AnalyticsIcon className="mr-2 h-5 w-5" /> Research Analytics</Button></Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Recommended Datasets" badge={<Badge variant="info" size="sm">For you</Badge>} />
          <div className="space-y-3">
            {recommended.length === 0 ? (
              <p className="text-[#0D3C25]/50 text-sm">No open datasets available yet</p>
            ) : (
              recommended.map((dataset) => (
                <Link key={dataset.id} href={`/dashboard?search=${encodeURIComponent(dataset.title)}`} className="flex items-center gap-3 p-3 rounded-lg bg-[#F7F4EC] hover:bg-[#0D3C25]/5 transition-colors">
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-[#0D3C25]/10 flex items-center justify-center">
                    <DatasetIcon className="h-5 w-5 text-[#0D3C25]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0D3C25] truncate">{dataset.title}</p>
                    <p className="text-xs text-[#0D3C25]/50">{dataset.document_type} · {dataset.format} · {dataset.county} · {dataset.year}</p>
                  </div>
                  <Badge variant={dataset.access_level === "open" ? "success" : "warning"} size="sm">{dataset.access_level}</Badge>
                </Link>
              ))
            )}
          </div>
          <CardActions>
            <Link href="/search"><Button variant="ghost" size="sm">Browse all datasets</Button></Link>
          </CardActions>
        </Card>
      </div>
    </div>
  );
}

function SearchIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="21" y1="21" x2="16.65" y2="16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function WantedIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function SaveIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="17 21 17 13 7 13 7 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="7 3 7 8 15 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function AnalyticsIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><line x1="18" y1="20" x2="18" y2="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="20" x2="12" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="6" y1="20" x2="6" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function DatasetIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="3.27 6.96 12 12.01 20.73 6.96" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }