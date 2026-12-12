import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const FUNCTION_NAME = "trigger-alerts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MAX_SEARCHES_PER_INVOCATION = 500;
const INVOCATION_TIMEOUT_MS = 240_000;

interface SavedSearch {
  id: string;
  user_id: string;
  name: string;
  criteria: any;
  alert_frequency: string;
  alert_email: boolean;
  alert_in_app: boolean;
}

interface Dataset {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: string;
  owner_organization: string;
  access_level: string;
  publisher: string;
  version: string;
  created_at: string;
  updated_at: string;
  description?: string;
  theme_id?: string;
  sub_theme_id?: string;
  extent?: any;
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

function matchesCriteria(dataset: Dataset, criteria: any): boolean {
  if (!criteria) return true;
  if (criteria.keyword) {
    const keyword = criteria.keyword.toLowerCase();
    const searchText = [
      dataset.title,
      dataset.document_type,
      dataset.year,
      dataset.county,
      dataset.format,
      dataset.owner_organization,
      dataset.publisher,
      dataset.description,
    ].join(" ").toLowerCase();
    if (!searchText.includes(keyword)) return false;
  }
  if (criteria.documentType && dataset.document_type !== criteria.documentType) return false;
  if (criteria.year && String(dataset.year) !== criteria.year) return false;
  if (criteria.county && !dataset.county.toLowerCase().includes(criteria.county.toLowerCase())) return false;
  if (criteria.format && dataset.format !== criteria.format) return false;
  if (criteria.organization && !dataset.owner_organization.toLowerCase().includes(criteria.organization.toLowerCase())) return false;
  if (criteria.publisher && dataset.publisher && !dataset.publisher.toLowerCase().includes(criteria.publisher.toLowerCase())) return false;
  if (criteria.access && dataset.access_level !== criteria.access) return false;
  if (criteria.themeId && dataset.theme_id !== criteria.themeId) return false;
  if (criteria.subThemeId && dataset.sub_theme_id !== criteria.subThemeId) return false;
  if (criteria.spatialFilter) {
    if (!dataset.extent) return false;
  }
  return true;
}

async function sendEmailNotification(supabase: any, userId: string, searchName: string, dataset: any, triggerType: string) {
  console.log(`Email notification for user ${userId}: ${triggerType} - ${dataset.title} (search: ${searchName})`);
}

async function createInAppNotification(supabase: any, userId: string, searchName: string, dataset: any, triggerType: string) {
  const { error } = await supabase.from("notifications").insert({
    user_id: userId,
    type: "search_alert",
    title: triggerType === "new_dataset" ? "New dataset matches your search" : "Dataset updated matches your search",
    body: `Your saved search "${searchName}" has a new match: ${dataset.title} (${dataset.document_type}, ${dataset.year})`,
    data: {
      dataset_id: dataset.id,
      search_name: searchName,
      trigger_type: triggerType,
    },
    read: false,
  });
  if (error) {
    console.error("Failed to create in-app notification:", error);
  }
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

    const { datasetId, triggerType } = await req.json();
    if (!datasetId || !triggerType) {
      return json({ error: "Missing datasetId or triggerType" }, 400);
    }
    if (!["new_dataset", "new_version"].includes(triggerType)) {
      return json({ error: "Invalid triggerType" }, 400);
    }

    const key = `${datasetId}:${triggerType}`;
    const { data: existing } = await supabase.from("search_alerts").select("id").eq("dataset_id", datasetId).eq("trigger_type", triggerType).limit(1).maybeSingle();
    if (existing) {
      logLine(callerType, start, "idempotent-hit", key);
      return json({ success: true, matchedCount: 0, idempotent: true });
    }

    const { data: dataset, error: datasetError } = await supabase.from("platform_datasets").select("*").eq("id", datasetId).single();
    if (datasetError || !dataset) {
      return json({ error: "Dataset not found" }, 404);
    }

    const { data: searches, error: searchesError } = await supabase.from("saved_searches").select("*").neq("alert_frequency", "off").is("deleted_at", null);
    if (searchesError) throw searchesError;

    const searchList = ((searches as SavedSearch[]) || []).slice(0, MAX_SEARCHES_PER_INVOCATION);
    let matchedCount = 0;

    for (const search of searchList) {
      if (!matchesCriteria(dataset, search.criteria)) continue;
      const { data: existingAlert } = await supabase.from("search_alerts").select("id").eq("saved_search_id", search.id).eq("dataset_id", datasetId).eq("trigger_type", triggerType).maybeSingle();
      if (existingAlert) continue;

      const promises = [];
      if (search.alert_email) {
        promises.push(sendEmailNotification(supabase, search.user_id, search.name, dataset, triggerType));
      }
      if (search.alert_in_app) {
        promises.push(createInAppNotification(supabase, search.user_id, search.name, dataset, triggerType));
      }
      await Promise.all(promises);

      await supabase.from("search_alerts").insert({
        saved_search_id: search.id,
        dataset_id: datasetId,
        trigger_type: triggerType,
        details: {
          dataset_title: dataset.title,
          dataset_type: dataset.document_type,
          dataset_year: dataset.year,
        },
        sent_email: search.alert_email,
        sent_in_app: search.alert_in_app,
      });
      await supabase.from("saved_searches").update({ last_triggered_at: new Date().toISOString() }).eq("id", search.id);
      matchedCount++;
    }

    logLine(callerType, start, "completed", key);
    return json({ success: true, matchedCount }, { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });

  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    if (message === "Unauthorized") return unauthorized();
    console.error("Trigger alerts error:", error);
    return json({ error: message }, 500, { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
  }
});
