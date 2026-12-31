import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface DatasetStats {
  id: string;
  title: string;
  views: number | null;
  requests: number;
  approvals: number;
  downloads: number;
  revenue: number;
}

interface OrgUsage {
  orgName: string;
  requests: number;
  downloads: number;
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { searchParams } = new URL(req.url);
    const datasetId = searchParams.get("datasetId");
    const period = searchParams.get("period") || "30d"; // 7d, 30d, 90d, 1y, all
    
    // Calculate date range
    const now = new Date();
    let periodStart: Date;
    if (period === "7d") periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    else if (period === "30d") periodStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    else if (period === "90d") periodStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    else if (period === "1y") periodStart = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    else periodStart = new Date(0); // all time
    
    const periodStartIso = periodStart.toISOString();
    
    // Owner's datasets only; owner_id scope enforced client-side under the user's token,
    // so existing RLS policies continue to hold without service-role widening.
    let datasetQuery = supabase
      .from("platform_datasets")
      .select("id, title, document_type, county")
      .eq("owner_id", user.id);
    
    if (datasetId) {
      datasetQuery = datasetQuery.eq("id", datasetId);
    }
    
    const { data: datasets, error: datasetsError } = await datasetQuery;
    if (datasetsError) throw datasetsError;
    
    const datasetIds = (datasets ?? []).map(d => d.id);
    const datasetById = new Map((datasets ?? []).map(d => [d.id, d]));
    
    if (datasetIds.length === 0) {
      return NextResponse.json({ 
        summary: { views: null, previews: 0, requests: 0, approvals: 0, downloads: 0, revenue: 0, alerts: 0 },
        viewsAvailable: false,
        byDataset: [],
        byCategory: {},
        byCounty: {},
        byOrganisation: [],
        topDatasets: []
      });
    }
    
    // Source-table queries, period filter preserved, all under the user's auth token (RLS applies).
    const [requestsResult, grantsResult, paymentsResult] = await Promise.all([
      supabase
        .from("dataset_access_requests")
        .select("id, dataset_id, status, requester_organization, created_at")
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
      supabase
        .from("dataset_access_grants")
        .select("id, dataset_id, created_at")
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
      supabase
        .from("payments")
        .select("id, dataset_id, status, amount_kes, created_at")
        .eq("status", "completed")
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
    ]);
    
    if (requestsResult.error) throw requestsResult.error;
    if (grantsResult.error) throw grantsResult.error;
    if (paymentsResult.error) throw paymentsResult.error;
    
    const requests = requestsResult.data ?? [];
    const grants = grantsResult.data ?? [];
    const payments = paymentsResult.data ?? [];
    
    const requestsCount = requests.length;
    const approvalsCount = requests.filter(r => r.status === "approved").length;
    // dataset_access_grants has no download_count column; fall back to grant count within period.
    const downloadsCount = grants.length;
    const revenueSum = payments.reduce((sum, p) => sum + Number(p.amount_kes || 0), 0);
    
    const byDataset: Record<string, DatasetStats> = {};
    const byCategory: Record<string, number> = {};
    const byCounty: Record<string, number> = {};
    const orgUsage: Record<string, OrgUsage> = {};
    
    const newDatasetEntry = (id: string): DatasetStats => ({
      id,
      title: (datasetById.get(id)?.title) || "Unknown",
      views: null,
      requests: 0,
      approvals: 0,
      downloads: 0,
      revenue: 0,
    });
    
    for (const r of requests) {
      const dataset = datasetById.get(r.dataset_id);
      if (!dataset) continue;
      const id = r.dataset_id;
      if (!byDataset[id]) byDataset[id] = newDatasetEntry(id);
      byDataset[id].requests++;
      if (r.status === "approved") {
        byDataset[id].approvals++;
        const orgName = r.requester_organization;
        if (orgName) {
          if (!orgUsage[orgName]) orgUsage[orgName] = { orgName, requests: 0, downloads: 0 };
          orgUsage[orgName].requests++;
          orgUsage[orgName].downloads++;
        }
      }
      const cat = dataset.document_type;
      if (cat) byCategory[cat] = (byCategory[cat] || 0) + 1;
      const county = dataset.county;
      if (county) byCounty[county] = (byCounty[county] || 0) + 1;
    }
    
    for (const g of grants) {
      const dataset = datasetById.get(g.dataset_id);
      if (!dataset) continue;
      const id = g.dataset_id;
      if (!byDataset[id]) byDataset[id] = newDatasetEntry(id);
      byDataset[id].downloads++;
    }
    
    for (const p of payments) {
      const dataset = datasetById.get(p.dataset_id);
      if (!dataset) continue;
      const id = p.dataset_id;
      if (!byDataset[id]) byDataset[id] = newDatasetEntry(id);
      byDataset[id].revenue += Number(p.amount_kes || 0);
    }
    
    const topDatasets = Object.values(byDataset)
      .sort((a: DatasetStats, b: DatasetStats) => (b.requests + b.downloads) - (a.requests + a.downloads))
      .slice(0, 10);
    
    const summary = {
      views: null,
      previews: 0,
      requests: requestsCount,
      approvals: approvalsCount,
      downloads: downloadsCount,
      revenue: revenueSum,
      alerts: 0,
    };
    
    return NextResponse.json({
      summary,
      viewsAvailable: false,
      byDataset: Object.values(byDataset),
      byCategory,
      byCounty,
      byOrganisation: Object.entries(orgUsage).map(([orgName, data]) => ({ orgName, requests: data.requests, downloads: data.downloads })),
      topDatasets,
    });
    
  } catch (error) {
    console.error("Owner analytics error:", error);
    const message = (error as { message?: string } | null | undefined)?.message;
    return NextResponse.json({ error: message ?? "Internal server error" }, { status: 500 });
  }
}
