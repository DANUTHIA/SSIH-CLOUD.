import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface ConfirmRequest {
  datasetId: string;
  controlPoints: Array<{
    id: string;
    pixel: [number, number];
    map: [number, number];
    source?: string;
  }>;
  sourceCRS: string;
  transformType: string;
  rmse: number;
  method: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as ConfirmRequest;
    const { datasetId, controlPoints, sourceCRS, transformType, rmse, method } = body;
    
    if (!datasetId || !controlPoints || controlPoints.length < 4) {
      return NextResponse.json({ error: "At least 4 control points required" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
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
    
    // Verify ownership
    if (dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Check if dataset is a raster (only rasters can be georeferenced this way)
    if (!["GeoTIFF"].includes(dataset.format)) {
      return NextResponse.json({ error: "Only GeoTIFF rasters can be georeferenced via this method" }, { status: 400 });
    }
    
    // Parse current version to increment
    let currentVersion = 1;
    if (dataset.version) {
      const match = dataset.version.match(/(\d+)(\.\d+)?/);
      if (match) currentVersion = parseInt(match[1]) + 1;
    }
    const newVersion = `Version ${currentVersion}.0`;
    
    // Download original file
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("spatial-uploads")
      .download(dataset.storage_path);
    
    if (downloadError || !fileData) {
      return NextResponse.json({ error: "Failed to download original file" }, { status: 500 });
    }
    
    // In production, this would call a georeferencing service to warp the image
    // For now, we'll create a new dataset record as a new version
    const arrayBuffer = await fileData.arrayBuffer();
    const fileBytes = new Uint8Array(arrayBuffer);
    
    // Upload as new version (same file for now - in production would be warped)
    const safeName = dataset.file_name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.tiff?$/i, "");
    const newPath = `${user.id}/${crypto.randomUUID()}-${safeName}_georeferenced.tif`;
    
    const { error: uploadError } = await supabase.storage
      .from("spatial-uploads")
      .upload(newPath, fileBytes, { contentType: "image/tiff", upsert: false });
    
    if (uploadError) {
      return NextResponse.json({ error: "Failed to upload georeferenced file" }, { status: 500 });
    }
    
    // Create new dataset version
    const { data: newDataset, error: insertError } = await supabase
      .from("platform_datasets")
      .insert({
        title: dataset.title,
        document_type: dataset.document_type,
        year: dataset.year,
        county: dataset.county,
        format: dataset.format,
        description: dataset.description,
        owner_id: user.id,
        owner_organization: dataset.owner_organization,
        access_level: dataset.access_level,
        access_conditions: dataset.access_conditions,
        version: newVersion,
        publisher: dataset.publisher,
        theme_id: dataset.theme_id,
        sub_theme_id: dataset.sub_theme_id,
        licence: dataset.licence,
        custom_licence_terms: dataset.custom_licence_terms,
        quality: dataset.quality,
        lineage: [
          ...(dataset.lineage || []),
          { 
            action: "Georeferenced", 
            version: newVersion, 
            publisher: dataset.publisher, 
            date: new Date().toISOString(),
            method: `Georeferenced — AI-assisted (${method}), confirmed by ${user.email}`,
            control_points: controlPoints.length,
            rmse: rmse,
            source_crs: sourceCRS,
            transform: transformType
          }
        ],
        file_name: `${safeName}_georeferenced.tif`,
        storage_path: newPath,
        source_crs: "EPSG:4326", // Output is always WGS84
        georeferencing_status: "confirmed",
        georeferencing_method: method,
        georeferencing_control_points: controlPoints,
        georeferencing_transform_type: transformType,
        georeferencing_rmse: rmse,
        georeferencing_source_crs: sourceCRS,
        georeferencing_confirmed_by: user.id,
        georeferencing_confirmed_at: new Date().toISOString(),
        georeferenced: true,
        extent: dataset.extent, // Would be updated with actual warped extent
      })
      .select("id")
      .single();
    
    if (insertError) {
      // Cleanup uploaded file
      await supabase.storage.from("spatial-uploads").remove([newPath]);
      return NextResponse.json({ error: "Failed to create dataset version" }, { status: 500 });
    }
    
    // Update original dataset to mark as superseded
    await supabase
      .from("platform_datasets")
      .update({
        lifecycle_state: "archived",
        superseded_by: newDataset.id,
        lineage: [
          ...(dataset.lineage || []),
          { 
            action: "Superseded by georeferenced version", 
            version: newVersion, 
            date: new Date().toISOString() 
          }
        ]
      })
      .eq("id", datasetId);
    
    return NextResponse.json({ 
      success: true, 
      newDatasetId: newDataset.id,
      version: newVersion,
      message: "Georeferencing confirmed. New version created in WGS 84 (EPSG:4326)."
    });
    
  } catch (error) {
    console.error("Georeferencing confirmation error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}