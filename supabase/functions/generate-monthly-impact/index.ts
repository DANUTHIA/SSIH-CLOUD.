import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const FUNCTION_NAME = "generate-monthly-impact";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MAX_OWNERS_PER_INVOCATION = 100;
const MAX_RECURSION_DEPTH = 1;
const INVOCATION_TIMEOUT_MS = 240_000;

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

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extra } });
}

function unauthorized() {
  return json({ error: "Unauthorized" }, 401);
}

function logLine(callerType: string, start: number, outcome: string, key: string) {
  console.log(JSON.stringify({ function: FUNCTION_NAME, callerType, durationMs: Date.now() - start, outcome, idempotencyKey: key }));
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Invocation timeout exceeded")), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function authorize(req: Request): Promise<{ callerType: "service-role" | "user" }> {
  const authHeader = req.headers.get("Authorization") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  if (authHeader.startsWith("Bearer ") && authHeader.slice(7) === serviceKey) {
    return { callerType: "service-role" };
  }
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data?.user) throw unauthorized();
  return { callerType: "user" };
}

async function computeImpact(supabase: any, ownerId: string, month: string): Promise<ImpactData> {
  const monthStart = new Date(`${month}-01`);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  const { data: datasets } = await supabase.from("platform_datasets").select("id, title, document_type, year, county, format, owner_organization, publisher, created_at").eq("owner_id", ownerId);
  const datasetIds = (datasets ?? []).map(d => d.id);
  if (datasetIds.length === 0) {
    return {
      owner_id: ownerId, month: monthStart.toISOString().slice(0, 7),
      total_uploads: 0, total_requests: 0, total_downloads: 0, total_revenue_kes: 0,
      total_alerts_triggered: 0, top_datasets: [], demand_by_category: {}, demand_by_county: {}, organisations_used: [],
    };
  }

  const { data: auditLogs } = await supabase.from("hub_audit_log").select("action, resource_type, resource_id, old_status, new_status, actor_id, occurred_at").in("resource_type", ["platform_datasets", "dataset_access_requests", "dataset_access_grants", "payments"]).gte("occurred_at", monthStart.toISOString()).lt("occurred_at", monthEnd.toISOString());

  const enrichment = new Map<string, { dataset_id?: string; grant_type?: string; amount_kes?: number; requester_organization?: string }>();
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

  const relevantLogs = (auditLogs ?? []).filter(log => {
    if (log.resource_type === "platform_datasets") return datasetIds.includes(log.resource_id);
    const row = enrichment.get(log.resource_id);
    const datasetId = row?.dataset_id;
    return datasetId && datasetIds.includes(datasetId);
  });

  let totalUploads = 0;
  let totalRequests = 0;
  let totalDownloads = 0;
  let totalRevenueKes = 0;
  const demandByCategory: Record<string, number> = {};
  const demandByCounty: Record<string, number> = {};
  const orgUsage: Record<string, { name: string; requests: number; downloads: number }> = {};
  const datasetMetrics: Record<string, { title: string; requests: number; downloads: number; revenue: number }> = {};

  for (const log of relevantLogs) {
    const dataset = (datasets ?? []).find(d => d.id === log.resource_id);
    if (log.resource_type === "platform_datasets" && log.action === "INSERT") {
      totalUploads++;
    }
    if (log.resource_type === "dataset_access_requests" && log.action === "INSERT") {
      totalRequests++;
    }
    if (log.resource_type === "dataset_access_grants" && log.action === "INSERT" && enrichment.get(log.resource_id)?.grant_type === "full") {
      totalDownloads++;
    }
    if (log.resource_type === "payments" && log.action === "INSERT" && log.new_status === "completed") {
      totalRevenueKes += enrichment.get(log.resource_id)?.amount_kes || 0;
    }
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

  const topDatasets = Object.entries(datasetMetrics)
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => (b.requests + b.downloads) - (a.requests + a.downloads))
    .slice(0, 5);
  const organisationsUsed = Object.entries(orgUsage).map(([name, data]) => ({ ...data }));

  return {
    owner_id: ownerId,
    month: monthStart.toISOString().slice(0, 7),
    total_uploads: totalUploads,
    total_requests: totalRequests,
    total_downloads: totalDownloads,
    total_revenue_kes: totalRevenueKes,
    total_alerts_triggered: 0,
    top_datasets: topDatasets,
    demand_by_category: demandByCategory,
    demand_by_county: demandByCounty,
    organisations_used: organisationsUsed,
  };
}

async function processOwner(supabase: any, ownerId: string, month: string): Promise<void> {
  const impact = await withTimeout(computeImpact(supabase, ownerId, month), INVOCATION_TIMEOUT_MS);
  await supabase.from("monthly_impact_summary").upsert({
    owner_id: ownerId,
    month: impact.month,
    total_uploads: impact.total_uploads,
    total_requests: impact.total_requests,
    total_downloads: impact.total_downloads,
    total_revenue_kes: impact.total_revenue_kes,
    total_alerts_triggered: impact.total_alerts_triggered,
    top_datasets: impact.top_datasets,
    demand_by_category: impact.demand_by_category,
    demand_by_county: impact.demand_by_county,
    organisations_used: impact.organisations_used,
    created_at: new Date().toISOString(),
  }, { onConflict: "owner_id,month" });
  await supabase.from("monthly_impact_summary").update({ sent_at: new Date().toISOString() }).eq("owner_id", ownerId).eq("month", impact.month);
  console.log(`Monthly impact email for ${ownerId}: uploads=${impact.total_uploads} requests=${impact.total_requests} downloads=${impact.total_downloads} revenue=KES ${impact.total_revenue_kes.toLocaleString()} top_datasets=${impact.top_datasets.length}`);
}

serve(async (req) => {
  const start = Date.now();
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }
  let callerType = "unknown";
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const auth = await authorize(req);
    callerType = auth.callerType;

    const body = await req.json();
    const { ownerId, month, depth } = body;

    if (depth !== undefined && Number(depth) >= MAX_RECURSION_DEPTH) {
      return json({ error: "Recursion depth exceeded" }, 400);
    }

    if (ownerId && month) {
      const key = `${ownerId}:${month}`;
      const { data: existing } = await supabase.from("monthly_impact_summary").select("id").eq("owner_id", ownerId).eq("month", `${month}-01`).limit(1).maybeSingle();
      if (existing) {
        logLine(callerType, start, "idempotent-hit", key);
        return json({ success: true, idempotent: true });
      }
      await processOwner(supabase, ownerId, month);
      logLine(callerType, start, "completed", key);
      return json({ success: true, idempotent: false });
    }

    if (!ownerId) {
      const targetMonth = month || new Date().toISOString().slice(0, 7);
      const { data: owners } = await supabase.from("user_authorizations").select("user_id").in("account_category", ["professional", "organization"]).eq("access_status", "approved");
      const ownerList = (owners ?? []).slice(0, MAX_OWNERS_PER_INVOCATION);
      for (const owner of ownerList) {
        await processOwner(supabase, owner.user_id, targetMonth);
      }
      logLine(callerType, start, "completed", `all-owners:${targetMonth}:${ownerList.length}`);
      return json({ success: true, message: `Processed ${ownerList.length} owners`, ownerCount: ownerList.length });
    }

    return json({ error: "Missing ownerId or month" }, 400);

  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    if (message === "Unauthorized") return unauthorized();
    console.error("Monthly impact error:", error);
    return json({ error: message }, 500, { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
  }
});
