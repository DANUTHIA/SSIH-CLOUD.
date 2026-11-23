import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const SUPPORTED_CONVERSIONS = {
  // Vector formats
  "Shapefile": ["GeoJSON", "GeoPackage", "KML", "CSV"],
  "GeoJSON": ["Shapefile", "GeoPackage", "KML", "CSV"],
  "GeoPackage": ["Shapefile", "GeoJSON", "KML", "CSV"],
  "KML": ["Shapefile", "GeoJSON", "GeoPackage", "CSV"],
  "CSV": ["GeoJSON"], // Point data only
  
  // Raster formats
  "GeoTIFF": ["GeoTIFF"], // Reprojection only
};

const VECTOR_FORMATS = ["Shapefile", "GeoJSON", "GeoPackage", "KML", "CSV"];
const RASTER_FORMATS = ["GeoTIFF"];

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
    const status = searchParams.get("status");
    
    let query = supabase
      .from("conversion_jobs")
      .select("*")
      .eq("requested_by", user.id)
      .order("created_at", { ascending: false });
    
    if (datasetId) query = query.eq("dataset_id", datasetId);
    if (status) query = query.eq("status", status);
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    return NextResponse.json({ jobs: data ?? [] });
    
  } catch (error) {
    console.error("Get conversion jobs error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { datasetId, targetFormat, targetCRS, includeLicence } = await req.json();
    
    if (!datasetId || !targetFormat) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get dataset
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    // Check if user has download access
    const hasAccess = dataset.access_level === "open" || dataset.owner_id === user.id;
    
    if (!hasAccess) {
      const { data: grant } = await supabase
        .from("dataset_access_grants")
        .select("id, grant_type")
        .eq("dataset_id", datasetId)
        .eq("grantee_id", user.id)
        .is("revoked_at", null)
        .maybeSingle();
      
      if (!grant || grant.grant_type !== "full") {
        return NextResponse.json({ error: "No download access to this dataset" }, { status: 403 });
      }
    }
    
    // Check if conversion is supported
    const sourceFormat = dataset.format;
    const supportedTargets = (SUPPORTED_CONVERSIONS as Record<string, string[]>)[sourceFormat] || [];
    
    if (!supportedTargets.includes(targetFormat)) {
      return NextResponse.json({ 
        error: `Conversion from ${sourceFormat} to ${targetFormat} is not supported` 
      }, { status: 400 });
    }
    
    // For raster, check if targetCRS is provided
    if (RASTER_FORMATS.includes(sourceFormat) && targetFormat === "GeoTIFF" && !targetCRS) {
      return NextResponse.json({ error: "Target CRS required for raster reprojection" }, { status: 400 });
    }
    
    // Check if IFC or point cloud (not supported for conversion in this phase)
    if (["IFC", "LAS", "LAZ"].includes(sourceFormat)) {
      return NextResponse.json({ error: "Conversion not supported for IFC or point cloud formats in this phase" }, { status: 400 });
    }
    
    // Create conversion job
    const { data: job, error: jobError } = await supabase
      .from("conversion_jobs")
      .insert({
        dataset_id: datasetId,
        requested_by: user.id,
        source_format: sourceFormat,
        source_crs: dataset.source_crs,
        target_format: targetFormat,
        target_crs: targetCRS || null,
        status: "pending",
        progress: 0,
        licence_included: includeLicence !== false,
      })
      .select("*")
      .single();
    
    if (jobError) throw jobError;
    
    // Trigger background conversion
    // In production, this would call a background worker or edge function
    try {
      await fetch(`${supabaseUrl}/functions/v1/convert-dataset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey}`
        },
        body: JSON.stringify({ jobId: job.id })
      });
    } catch (e) {
      console.warn("Conversion trigger failed:", e);
      // Update job status to failed
      await supabase
        .from("conversion_jobs")
        .update({ status: "failed", error_message: "Failed to trigger conversion" })
        .eq("id", job.id);
    }
    
    return NextResponse.json({ success: true, job });
    
  } catch (error) {
    console.error("Create conversion job error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}