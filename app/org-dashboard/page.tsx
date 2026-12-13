"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Badge } from "@/components/ui";

type OrgStats = {
  totalDatasets: number;
  pendingRequests: number;
  approvedRequests: number;
  totalDownloads: number;
};

type RecentActivity = {
  id: string;
  type: "dataset_uploaded" | "access_request" | "access_approved" | "access_denied";
  title: string;
  timestamp: string;
};

export default function OrgDashboardPage() {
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

        const { data: datasets, count: totalDatasets } = await supabase!
          .from("platform_datasets")
          .select("*", { count: "exact" })
          .eq("owner_organization", orgId);

        const datasetIds = datasets?.map((d) => d.id) || [];

        const [{ data: requests, count: pendingRequests }, { data: downloads }] = await Promise.all([
          supabase!.from("dataset_access_requests").select("*", { count: "exact" }).eq("status", "pending").in("dataset_id", datasetIds),
          supabase!.from("dataset_access_grants").select("download_count").in("dataset_id", datasetIds),
        ]);

        const totalDownloads = downloads?.reduce((sum, d) => sum + (d.download_count || 0), 0) || 0;
        const approvedRequests = requests?.filter((r) => r.status === "approved").length || 0;

        if (!active) return;
        setStats({ totalDatasets: totalDatasets || 0, pendingRequests: pendingRequests || 0, approvedRequests, totalDownloads });

        const { data: recentActivity } = await supabase!
          .from("hub_audit_log")
          .select("*")
          .in("resource_type", ["platform_datasets", "dataset_access_requests"])
          .order("occurred_at", { ascending: false })
          .limit(10);

        if (!active) return;
        setActivity((recentActivity || []).map((a) => ({
          id: a.id.toString(),
          type: a.action as RecentActivity["type"],
          title: a.resource_type === "platform_datasets" ? `Dataset ${a.action}: ${a.resource_id}` : `Access request ${a.action}`,
          timestamp: a.occurred_at,
        })));
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load dashboard data.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadStats();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading organization dashboard...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading organization dashboard...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Organization Dashboard</h1>
        <p className="text-[#0D3C25]/60 mt-1">Manage your organization&apos;s datasets, access requests, and team.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader title="Total Datasets" badge={<Badge variant="info" size="sm">{stats?.totalDatasets ?? 0}</Badge>} />
          <CardMeta>
            <CardMetaItem label="Published" value={stats?.totalDatasets ?? 0} />
          </CardMeta>
        </Card>
        <Card>
          <CardHeader title="Pending Access Requests" badge={<Badge variant="warning" size="sm">{stats?.pendingRequests ?? 0}</Badge>} />
          <CardMeta>
            <CardMetaItem label="Requires review" value={stats?.pendingRequests ?? 0} />
          </CardMeta>
          <CardActions>
            <Link href="/org-dashboard/access-requests"><Button variant="ghost" size="sm">Review</Button></Link>
          </CardActions>
        </Card>
        <Card>
          <CardHeader title="Approved Requests" badge={<Badge variant="success" size="sm">{stats?.approvedRequests ?? 0}</Badge>} />
          <CardMeta>
            <CardMetaItem label="This period" value={stats?.approvedRequests ?? 0} />
          </CardMeta>
        </Card>
        <Card>
          <CardHeader title="Total Downloads" badge={<Badge variant="info" size="sm">{stats?.totalDownloads?.toLocaleString() ?? 0}</Badge>} />
          <CardMeta>
            <CardMetaItem label="All time" value={stats?.totalDownloads?.toLocaleString() ?? 0} />
          </CardMeta>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Quick Actions" badge={<Badge variant="info" size="sm">Shortcuts</Badge>} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/org-dashboard/upload"><Button variant="primary" className="h-14"><UploadIcon className="mr-2 h-5 w-5" /> Upload Dataset</Button></Link>
            <Link href="/org-dashboard/access-requests"><Button variant="secondary" className="h-14"><RequestIcon className="mr-2 h-5 w-5" /> Review Requests</Button></Link>
            <Link href="/org-dashboard/datasets"><Button variant="ghost" className="h-14"><DatasetIcon className="mr-2 h-5 w-5" /> Manage Datasets</Button></Link>
            <Link href="/org-dashboard/analytics"><Button variant="ghost" className="h-14"><AnalyticsIcon className="mr-2 h-5 w-5" /> View Analytics</Button></Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Activity" badge={<Badge variant="info" size="sm">Timeline</Badge>} />
          <div className="space-y-3">
            {activity.length === 0 ? (
              <p className="text-[#0D3C25]/50 text-sm">No recent activity</p>
            ) : (
              activity.map((item) => (
                <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg bg-[#F7F4EC]">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0D3C25]/10 flex items-center justify-center">
                    {item.type === "dataset_uploaded" && <UploadIcon className="h-4 w-4 text-[#0D3C25]" />}
                    {item.type === "access_request" && <RequestIcon className="h-4 w-4 text-[#FBBF24]" />}
                    {item.type === "access_approved" && <CheckIcon className="h-4 w-4 text-[#1E7A55]" />}
                    {item.type === "access_denied" && <XIcon className="h-4 w-4 text-[#EF4444]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0D3C25] truncate">{item.title}</p>
                    <p className="text-xs text-[#0D3C25]/50">{new Date(item.timestamp).toLocaleString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <CardActions>
            <Link href="/org-dashboard/activity"><Button variant="ghost" size="sm">View all activity</Button></Link>
          </CardActions>
        </Card>
      </div>
    </div>
  );
}

function UploadIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="17 8 12 3 7 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function RequestIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="22,6 12,13 2,6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function DatasetIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="3.27 6.96 12 12.01 20.73 6.96" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function AnalyticsIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><line x1="18" y1="20" x2="18" y2="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="20" x2="12" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="6" y1="20" x2="6" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function CheckIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4"><polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function XIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4"><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
