import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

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
    
    // Build base query for owner's datasets
    let datasetQuery = supabase
      .from("platform_datasets")
      .select("id, title, document_type, year, county, format, access_level, created_at")
      .eq("owner_id", user.id);
    
    if (datasetId) {
      datasetQuery = datasetQuery.eq("id", datasetId);
    }
    
    const { data: datasets, error: datasetsError } = await datasetQuery;
    if (datasetsError) throw datasetsError;
    
    const datasetIds = (datasets ?? []).map(d => d.id);
    if (datasetIds.length === 0) {
      return NextResponse.json({ 
        summary: { views: 0, previews: 0, requests: 0, approvals: 0, downloads: 0, revenue: 0, alerts: 0 },
        byDataset: [],
        byCategory: {},
        byCounty: {},
        byOrganisation: [],
        topDatasets: []
      });
    }
    
    // Get analytics from hub_audit_log
    const auditQuery = supabase
      .from("hub_audit_log")
      .select("action, table_name, record_id, created_at, user_id, new_data")
      .in("table_name", ["platform_datasets", "dataset_access_requests", "dataset_access_grants", "payments"])
      .gte("created_at", periodStart.toISOString())
      .lte("created_at", new Date().toISOString());
    
    const { data: auditLogs, error: auditError } = await auditQuery;
    if (auditError) throw auditError;
    
    // Filter logs to owner's datasets
    const relevantLogs = (auditLogs ?? []).filter(log => {
      if (log.table_name === "platform_datasets") {
        return datasetIds.includes(log.record_id);
      }
      if (log.table_name === "dataset_access_requests" || log.table_name === "dataset_access_grants") {
        const newData = log.new_data;
        return newData && datasetIds.includes(newData.dataset_id);
      }
      if (log.table_name === "payments") {
        const newData = log.new_data;
        return newData && datasetIds.includes(newData.dataset_id);
      }
      return false;
    });
    
    // Calculate metrics
    let views = 0, previews = 0, requests = 0, approvals = 0, downloads = 0, alerts = 0;
    let revenue = 0;
    const byDataset: Record<string, any> = {};
    const byCategory: Record<string, number> = {};
    const byCounty: Record<string, number> = {};
    const orgUsage: Record<string, { orgName: string; requests: number; downloads: number }> = {};
    
    for (const log of relevantLogs) {
      const dataset = datasets.find(d => d.id === log.record_id);
      
      switch (log.table_name) {
        case "platform_datasets":
          if (log.action === "view" || log.action === "SELECT") views++;
          break;
        case "dataset_access_requests":
          if (log.action === "INSERT") requests++;
          if (log.new_data?.status === "approved") approvals++;
          break;
        case "dataset_access_grants":
          if (log.action === "INSERT" && log.new_data?.grant_type === "full") downloads++;
          break;
        case "payments":
          if (log.action === "INSERT" && log.new_data?.status === "completed") {
            revenue += log.new_data.amount_kes || 0;
          }
          break;
      }
      
      // Track by dataset
      const datasetId = log.record_id;
      if (datasetId && datasetIds.includes(datasetId)) {
        if (!byDataset[datasetId]) {
          const ds = datasets.find(d => d.id === datasetId);
          byDataset[datasetId] = { 
            title: ds?.title || "Unknown", 
            views: 0, requests: 0, approvals: 0, downloads: 0, revenue: 0 
          };
        }
        
        if (log.action === "view" || log.action === "SELECT") byDataset[datasetId].views++;
        if (log.table_name === "dataset_access_requests" && log.action === "INSERT") byDataset[datasetId].requests++;
        if (log.table_name === "dataset_access_requests" && log.new_data?.status === "approved") byDataset[datasetId].approvals++;
        if (log.table_name === "dataset_access_grants" && log.action === "INSERT" && log.new_data?.grant_type === "full") byDataset[datasetId].downloads++;
        if (log.table_name === "payments" && log.action === "INSERT" && log.new_data?.status === "completed") {
          byDataset[datasetId].revenue += log.new_data.amount_kes || 0;
        }
      }
      
      // Category/County tracking (for requests)
      if (log.table_name === "dataset_access_requests" && log.action === "INSERT" && dataset) {
        const cat = dataset.document_type;
        byCategory[cat] = (byCategory[cat] || 0) + 1;
        
        const county = dataset.county;
        byCounty[county] = (byCounty[county] || 0) + 1;
        
        // Organisation usage
        const orgName = log.new_data?.requester_organization;
        if (orgName) {
          if (!orgUsage[orgName]) orgUsage[orgName] = { orgName, requests: 0, downloads: 0 };
          orgUsage[orgName].requests++;
          if (log.new_data?.status === "approved") orgUsage[orgName].downloads++;
        }
      }
    }
    
    // Prepare top datasets
    const topDatasets = Object.entries(byDataset)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => (b.requests + b.downloads) - (a.requests + a.downloads))
      .slice(0, 10);
    
    const summary = {
      views,
      previews, // Would need separate tracking
      requests,
      approvals,
      downloads,
      revenue,
      alerts: 0, // Would need separate tracking
    };
    
    return NextResponse.json({
      summary,
      byDataset: Object.entries(byDataset).map(([id, data]) => ({ id, ...data })),
      byCategory,
      byCounty,
      byOrganisation: Object.entries(orgUsage).map(([orgName, data]) => ({ orgName, requests: data.requests, downloads: data.downloads })),
      topDatasets,
    });
    
  } catch (error) {
    console.error("Owner analytics error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}