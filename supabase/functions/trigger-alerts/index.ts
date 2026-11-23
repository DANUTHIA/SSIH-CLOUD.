import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
}

function matchesCriteria(dataset: Dataset, criteria: any): boolean {
  if (!criteria) return true;
  
  // Keyword search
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
  
  // Document type
  if (criteria.documentType && dataset.document_type !== criteria.documentType) return false;
  
  // Year
  if (criteria.year && String(dataset.year) !== criteria.year) return false;
  
  // County
  if (criteria.county && !dataset.county.toLowerCase().includes(criteria.county.toLowerCase())) return false;
  
  // Format
  if (criteria.format && dataset.format !== criteria.format) return false;
  
  // Organization
  if (criteria.organization && !dataset.owner_organization.toLowerCase().includes(criteria.organization.toLowerCase())) return false;
  
  // Publisher
  if (criteria.publisher && dataset.publisher && !dataset.publisher.toLowerCase().includes(criteria.publisher.toLowerCase())) return false;
  
  // Access level
  if (criteria.access && dataset.access_level !== criteria.access) return false;
  
  // Theme/Category
  if (criteria.themeId && dataset.theme_id !== criteria.themeId) return false;
  if (criteria.subThemeId && dataset.sub_theme_id !== criteria.subThemeId) return false;
  
  // Spatial filter - would need PostGIS ST_Intersects in production
  if (criteria.spatialFilter) {
    // Simplified - would check if dataset extent intersects with spatial filter
    // For now, return true if dataset has extent
    if (!dataset.extent) return false;
  }
  
  return true;
}

async function sendEmailNotification(supabase: any, userId: string, searchName: string, dataset: any, triggerType: string) {
  // In production, this would use an email service (SendGrid, etc.)
  // For now, we'll just log
  console.log(`Email notification for user ${userId}: ${triggerType} - ${dataset.title} (search: ${searchName})`);
  
  // Would call email service API here
  // await fetch(SENDGRID_API_URL, { ... })
}

async function createInAppNotification(supabase: any, userId: string, searchName: string, dataset: any, triggerType: string) {
  const { error } = await supabase
    .from("notifications")
    .insert({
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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { datasetId, triggerType } = await req.json();
    
    if (!datasetId || !triggerType) {
      return new Response(JSON.stringify({ error: "Missing datasetId or triggerType" }), { status: 400 });
    }
    
    if (!["new_dataset", "new_version"].includes(triggerType)) {
      return new Response(JSON.stringify({ error: "Invalid triggerType" }), { status: 400 });
    }
    
    // Get dataset
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return new Response(JSON.stringify({ error: "Dataset not found" }), { status: 404 });
    }
    
    // Find matching saved searches
    const { data: searches, error: searchesError } = await supabase
      .from("saved_searches")
      .select("*")
      .neq("alert_frequency", "off")
      .is("deleted_at", null);
    
    if (searchesError) throw searchesError;
    
    let matchedCount = 0;
    
    for (const search of (searches as SavedSearch[]) || []) {
      // Check if dataset matches criteria
      if (matchesCriteria(dataset, search.criteria)) {
        // Check if alert already sent for this search/dataset/trigger combination
        const { data: existingAlert } = await supabase
          .from("search_alerts")
          .select("id")
          .eq("saved_search_id", search.id)
          .eq("dataset_id", datasetId)
          .eq("trigger_type", triggerType)
          .maybeSingle();
        
        if (existingAlert) continue;
        
        // Send notifications
        const promises = [];
        
        if (search.alert_email) {
          promises.push(sendEmailNotification(supabase, search.user_id, search.name, dataset, triggerType));
        }
        
        if (search.alert_in_app) {
          promises.push(createInAppNotification(supabase, search.user_id, search.name, dataset, triggerType));
        }
        
        await Promise.all(promises);
        
        // Record alert
        await supabase
          .from("search_alerts")
          .insert({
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
        
        // Update search last_triggered_at
        await supabase
          .from("saved_searches")
          .update({ last_triggered_at: new Date().toISOString() })
          .eq("id", search.id);
        
        matchedCount++;
      }
    }
    
    return new Response(JSON.stringify({ success: true, matchedCount }), { headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
    
  } catch (error) {
    console.error("Trigger alerts error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }), { status: 500, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" } });
  }
});