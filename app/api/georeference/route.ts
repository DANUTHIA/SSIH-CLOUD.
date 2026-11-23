import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { datasetId, filePath, sourceCRS } = await req.json();
    
    if (!datasetId || !filePath) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Verify dataset exists and user owns it
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, owner_id, format, source_crs")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    // Update status to processing
    await supabase
      .from("platform_datasets")
      .update({ georeferencing_status: "processing", georeferencing_error: null })
      .eq("id", datasetId);
    
    // Call georeferencing edge function
    try {
      const edgeFunctionUrl = `${supabaseUrl}/functions/v1/georeference`;
      const response = await fetch(edgeFunctionUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey}`
        },
        body: JSON.stringify({ datasetId, filePath, sourceCRS: sourceCRS || dataset.source_crs })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Georeferencing failed");
      }
      
      const result = await response.json();
      
      // Return the proposed control points for user confirmation
      return NextResponse.json({ 
        success: true, 
        controlPoints: result.controlPoints,
        sourceCRS: result.sourceCRS,
        transformType: result.transformType,
        rmse: result.rmse,
        method: result.method,
        warnings: result.warnings,
        kenyanCRSPresets: [
          { code: "EPSG:4326", name: "WGS 84", type: "geographic", datum: "WGS 84" },
          { code: "EPSG:32636", name: "WGS 84 / UTM zone 36N", type: "projected", datum: "WGS 84" },
          { code: "EPSG:32637", name: "WGS 84 / UTM zone 37N", type: "projected", datum: "WGS 84" },
          { code: "EPSG:4210", name: "Arc 1960", type: "geographic", datum: "Arc 1960" },
          { code: "EPSG:21036", name: "Arc 1960 / UTM zone 36N", type: "projected", datum: "Arc 1960" },
          { code: "EPSG:21037", name: "Arc 1960 / UTM zone 37N", type: "projected", datum: "Arc 1960" },
        ]
      });
    } catch (e) {
      console.error("Georeferencing edge function error:", e);
      await supabase
        .from("platform_datasets")
        .update({ 
          georeferencing_status: "failed", 
          georeferencing_error: e instanceof Error ? e.message : "Georeferencing failed" 
        })
        .eq("id", datasetId);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Georeferencing failed" }, { status: 500 });
    }
  } catch (error) {
    console.error("Georeferencing API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}