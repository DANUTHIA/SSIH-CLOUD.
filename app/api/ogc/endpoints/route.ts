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
    
    let query = supabase
      .from("ogc_endpoints")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (datasetId) {
      query = query.eq("dataset_id", datasetId);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    
    return NextResponse.json({ endpoints: data ?? [] });
    
  } catch (error) {
    console.error("Get OGC endpoints error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { datasetId, serviceType, enabled, baseUrl, layerName, crs, boundingBox } = await req.json();
    
    if (!datasetId || !serviceType || !baseUrl) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Verify dataset ownership
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", datasetId)
      .single();
    
    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Dataset not found or not owned by you" }, { status: 404 });
    }
    
    const { data, error } = await supabase
      .from("ogc_endpoints")
      .upsert({
        dataset_id: datasetId,
        service_type: serviceType,
        enabled: enabled ?? true,
        base_url: baseUrl,
        layer_name: layerName || null,
        crs: crs || "EPSG:4326",
        bounding_box: boundingBox || null,
      }, { onConflict: "dataset_id,service_type" })
      .select("*")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, endpoint: data });
    
  } catch (error) {
    console.error("Create OGC endpoint error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}