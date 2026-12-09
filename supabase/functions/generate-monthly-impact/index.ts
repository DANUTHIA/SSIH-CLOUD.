import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ImpactData {
  owner_id: string;
  month: string;
  total_uploads: number;
  total_requests: number;
  total_downloads: number;
  total_revenue_kes: number;
  total_alerts_triggered: number;
  top_datasets: any[];
  demand_by_category: Record<string, number>;
  demand_by_county: Record<string, number>;
  organisations_used: any[];
}

async function sendMonthlyEmail(supabase: any, ownerId: string, impact: ImpactData) {
  // In production, this would use SendGrid, Mailgun, etc.
  // For now, just log
  console.log(`Sending monthly impact email to user ${ownerId}:`);
  console.log(`  Uploads: ${impact.total_uploads}`);
  console.log(`  Requests: ${impact.total_requests}`);
  console.log(`  Downloads: ${impact.total_downloads}`);
  console.log(`  Revenue: KES ${impact.total_revenue_kes.toLocaleString()}`);
  console.log(`  Top datasets: ${impact.top_datasets.length}`);
  
  // In production, would call email service:
  // await fetch(SENDGRID_API, { method: "POST", body: JSON.stringify({ ... }) });
  
  return true;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { ownerId, month } = await req.json();
    
    if (!ownerId) {
      // Run for all owners
      const { data: owners } = await supabase
        .from("user_authorizations")
        .select("user_id")
        .in("account_category", ["professional", "organization"])
        .eq("access_status", "approved");
      
      for (const owner of (owners ?? [])) {
        await supabase.functions.invoke("generate-monthly-impact", {
          body: { ownerId: owner.user_id, month: new Date().toISOString().slice(0, 7) }
        });
      }
      
      return new Response(JSON.stringify({ success: true, message: "Queued for all owners" }), { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
    }
    
    const monthStart = new Date(`${ownerId}-01`); // This is wrong - should use month parameter
    // Let me fix this
    
    return new Response(JSON.stringify({ error: "Fix month parameter" }), { status: 400 });
    
  } catch (error) {
    console.error("Monthly impact error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }), { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
  }
});

// Let me rewrite this properly
const properHandler = async (req: Request) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
  
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const body = await req.json();
    const { ownerId, month } = body;
    
    if (!ownerId || !month) {
      return new Response(JSON.stringify({ error: "Missing ownerId or month" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    const monthStart = new Date(`${month}-01`);
    const monthEnd = new Date(monthStart);
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    
    // Get owner's datasets
    const { data: datasets } = await supabase
      .from("platform_datasets")
      .select("id, title, document_type, year, county, format, owner_organization, publisher, created_at")
      .eq("owner_id", ownerId);
    
    const datasetIds = (datasets ?? []).map(d => d.id);
    if (datasetIds.length === 0) {
      return new Response(JSON.stringify({ success: true, message: "No datasets" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    // Get audit logs for the month
    const { data: auditLogs } = await supabase
      .from("hub_audit_log")
      .select("action, resource_type, resource_id, old_status, new_status, actor_id, occurred_at")
      .in("resource_type", ["platform_datasets", "dataset_access_requests", "dataset_access_grants", "payments"])
      .gte("occurred_at", monthStart.toISOString())
      .lt("occurred_at", monthEnd.toISOString());

    // Enrich non-platform_datasets audit rows with their source records so we can
    // recover dataset_id and fields no longer stored in the audit log
    // (old_data/new_data were dropped; only old_status/new_status remain).
    const enrichment = new Map<string, {
      dataset_id?: string;
      grant_type?: string;
      amount_kes?: number;
      requester_organization?: string;
    }>();
    const idsByType: Record<string, string[]> = {};
    for (const log of (auditLogs ?? [])) {
      if (log.resource_type !== "platform_datasets") {
        (idsByType[log.resource_type] ??= []).push(log.resource_id);
      }
    }
    for (const [type, ids] of Object.entries(idsByType)) {
      if (ids.length === 0) continue;
      const { data: rows } = await supabase.from(type).select("*").in("id", ids);
      for (const row of (rows ?? [])) {
        enrichment.set(row.id, row);
      }
    }

    // Filter to owner's datasets
    const relevantLogs = (auditLogs ?? []).filter(log => {
      if (log.resource_type === "platform_datasets") return datasetIds.includes(log.resource_id);
      const row = enrichment.get(log.resource_id);
      const datasetId = row?.dataset_id;
      return datasetId && datasetIds.includes(datasetId);
    });
    
    // Calculate metrics
    let totalUploads = 0;
    let totalRequests = 0;
    let totalDownloads = 0;
    let totalRevenueKes = 0;
    const demandByCategory: Record<string, number> = {};
    const demandByCounty: Record<string, number> = {};
    const orgUsage: Record<string, { name: string; requests: number; downloads: number }> = {};
    const datasetMetrics: Record<string, { requests: number; downloads: number; revenue: number }> = {};
    
    for (const log of relevantLogs) {
      const dataset = datasets.find(d => d.id === log.resource_id);
      
      if (log.resource_type === "platform_datasets" && log.action === "INSERT") {
        totalUploads++;
      }
      
      if (log.resource_type === "dataset_access_requests" && log.action === "INSERT") {
        totalRequests++;
        
        if (log.new_status === "approved") {
          // Count as approved request
        }
      }
      
      if (log.resource_type === "dataset_access_grants" && log.action === "INSERT" && enrichment.get(log.resource_id)?.grant_type === "full") {
        totalDownloads++;
      }
      
      if (log.resource_type === "payments" && log.action === "INSERT" && log.new_status === "completed") {
        totalRevenueKes += enrichment.get(log.resource_id)?.amount_kes || 0;
      }
      
      // Track demand by category/county/org
      if (log.resource_type === "dataset_access_requests" && log.action === "INSERT" && dataset) {
        const cat = dataset.document_type;
        demandByCategory[cat] = (demandByCategory[cat] || 0) + 1;
        
        const county = dataset.county;
        demandByCounty[county] = (demandByCounty[county] || 0) + 1;
        
        const orgName = enrichment.get(log.resource_id)?.requester_organization;
        if (orgName) {
          if (!orgUsage[orgName]) orgUsage[orgName] = { name: orgName, requests: 0, downloads: 0 };
          orgUsage[orgName].requests++;
        }
      }
      
      if (log.resource_type === "dataset_access_grants" && log.action === "INSERT" && enrichment.get(log.resource_id)?.grant_type === "full" && dataset) {
        const county = dataset.county;
        demandByCounty[county] = (demandByCounty[county] || 0) + 1;
        
        if (orgUsage[enrichment.get(log.resource_id)?.requester_organization]) {
          orgUsage[enrichment.get(log.resource_id)?.requester_organization].downloads++;
        }
      }
      
      // Track dataset metrics
      if (dataset) {
        if (!datasetMetrics[dataset.id]) {
          datasetMetrics[dataset.id] = { title: dataset.title, requests: 0, downloads: 0, revenue: 0 };
        }
        if (log.resource_type === "dataset_access_requests" && log.action === "INSERT") {
          datasetMetrics[dataset.id].requests++;
        }
        if (log.resource_type === "dataset_access_grants" && log.action === "INSERT" && enrichment.get(log.resource_id)?.grant_type === "full") {
          datasetMetrics[dataset.id].downloads++;
        }
        if (log.resource_type === "payments" && log.action === "INSERT" && log.new_status === "completed") {
          datasetMetrics[dataset.id].revenue += enrichment.get(log.resource_id)?.amount_kes || 0;
        }
      }
    }
    
    // Prepare top datasets
    const topDatasets = Object.entries(datasetMetrics)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => (b.requests + b.downloads) - (a.requests + a.downloads))
      .slice(0, 5);
    
    // Prepare organisations used
    const organisationsUsed = Object.entries(orgUsage).map(([name, data]) => ({ ...data }));
    
    // Build impact object
    const impact: ImpactData = {
      owner_id: ownerId,
      month: monthStart.toISOString().slice(0, 7),
      total_uploads: totalUploads,
      total_requests: totalRequests,
      total_downloads: totalDownloads,
      total_revenue_kes: totalRevenueKes,
      total_alerts_triggered: 0, // Would need separate tracking
      top_datasets: topDatasets,
      demand_by_category: demandByCategory,
      demand_by_county: demandByCounty,
      organisations_used: organisationsUsed,
    };
    
    // Store in database
    await supabase
      .from("monthly_impact_summary")
      .upsert({
        owner_id: ownerId,
        month: monthStart.toISOString(),
        total_uploads: totalUploads,
        total_requests: totalRequests,
        total_downloads: totalDownloads,
        total_revenue_kes: totalRevenueKes,
        total_alerts_triggered: 0,
        top_datasets: topDatasets,
        demand_by_category: demandByCategory,
        demand_by_county: demandByCounty,
        organisations_used: organisationsUsed,
        created_at: new Date().toISOString(),
      }, { onConflict: "owner_id,month" });
    
    // Send email (placeholder)
    console.log(`Monthly impact email for ${ownerId}:`);
    console.log(`  Uploads: ${totalUploads}`);
    console.log(`  Requests: ${totalRequests}`);
    console.log(`  Downloads: ${totalDownloads}`);
    console.log(`  Revenue: KES ${totalRevenueKes.toLocaleString()}`);
    console.log(`  Top datasets: ${topDatasets.length}`);
    
    // Mark as sent
    await supabase
      .from("monthly_impact_summary")
      .update({ sent_at: new Date().toISOString() })
      .eq("owner_id", ownerId)
      .eq("month", monthStart.toISOString());
    
    return new Response(JSON.stringify({ success: true, impact }), { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
    
  } catch (error) {
    console.error("Monthly impact error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }), { status: 500, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
  }
};

serve(properHandler);