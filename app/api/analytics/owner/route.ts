import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { nairobiPeriodStart } from "@/app/lib/nairobi-time";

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
    if (!["7d", "30d", "90d", "1y", "all"].includes(period)) {
      return NextResponse.json({ error: "Invalid period. Use 7d, 30d, 90d, 1y or all." }, { status: 400 });
    }
    
    const periodStartIso = nairobiPeriodStart(period).toISOString();
    
    // Owner's datasets only; owner_id scope enforced client-side under the user's token,
    // so existing RLS policies continue to hold without service-role widening.
    let datasetQuery = supabase
      .from("platform_datasets")
      .select("id, title, document_type, county")
      .eq("owner_id", user.id);
    datasetQuery = datasetQuery.is("owner_organization_id", null);
    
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
    const [requestsResult, grantsResult, paymentsResult, pendingPaymentsResult] = await Promise.all([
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
        .select("id, dataset_id, status, amount_kes, refund_status, completed_at, created_at, metadata")
        .eq("status", "completed")
        .in("dataset_id", datasetIds)
        .gte("completed_at", periodStartIso),
      supabase
        .from("payments")
        .select("id, dataset_id, status, amount_kes, created_at, metadata")
        .in("status", ["pending", "flagged"])
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
    ]);
    
    if (requestsResult.error) throw requestsResult.error;
    if (grantsResult.error) throw grantsResult.error;
    if (paymentsResult.error) throw paymentsResult.error;
    if (pendingPaymentsResult.error) throw pendingPaymentsResult.error;
    
    const requests = requestsResult.data ?? [];
    const grants = grantsResult.data ?? [];
    const completedPayments = (paymentsResult.data ?? []).filter((payment) => payment.metadata?.payment_kind !== "subscription");
    const pendingPayments = (pendingPaymentsResult.data ?? []).filter((payment) => payment.metadata?.payment_kind !== "subscription");
    const refundReviewPayments = completedPayments.filter((payment) =>
      payment.refund_status === "review_pending" || payment.refund_status === "approved"
    );
    
    const requestsCount = requests.length;
    const approvalsCount = requests.filter(r => r.status === "approved").length;
    // dataset_access_grants has no download_count column; fall back to grant count within period.
    const downloadsCount = grants.length;
    const revenueSum = completedPayments
      .filter((payment) => payment.refund_status !== "approved" && payment.refund_status !== "paid")
      .reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0);
    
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
    
    for (const p of completedPayments) {
      const dataset = datasetById.get(p.dataset_id);
      if (!dataset) continue;
      const id = p.dataset_id;
      if (!byDataset[id]) byDataset[id] = newDatasetEntry(id);
      if (p.refund_status !== "approved" && p.refund_status !== "paid") {
        byDataset[id].revenue += Number(p.amount_kes || 0);
      }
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
      pendingRevenue: pendingPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
      refundReviewRevenue: refundReviewPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
      alerts: 0,
    };
    
    return NextResponse.json({
      summary,
      earnings: {
        completed: revenueSum,
        pending: pendingPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
        refundReview: refundReviewPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
      },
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
