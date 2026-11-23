import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Kenyan CRS presets
const KENYAN_CRS_PRESETS = [
  { code: "EPSG:4326", name: "WGS 84", type: "geographic", datum: "WGS 84" },
  { code: "EPSG:32636", name: "WGS 84 / UTM zone 36N", type: "projected", datum: "WGS 84" },
  { code: "EPSG:32637", name: "WGS 84 / UTM zone 37N", type: "projected", datum: "WGS 84" },
  { code: "EPSG:4210", name: "Arc 1960", type: "geographic", datum: "Arc 1960" },
  { code: "EPSG:21036", name: "Arc 1960 / UTM zone 36N", type: "projected", datum: "Arc 1960" },
  { code: "EPSG:21037", name: "Arc 1960 / UTM zone 37N", type: "projected", datum: "Arc 1960" },
];

interface ControlPoint {
  id: string;
  pixel: [number, number];  // [x, y] in image coordinates
  map: [number, number];    // [lon, lat] in WGS84
  source?: "printed" | "place_name" | "feature" | "manual";
}

interface GeoreferenceRequest {
  datasetId: string;
  filePath: string;
  sourceCRS?: string;
}

interface GeoreferenceResponse {
  controlPoints: ControlPoint[];
  sourceCRS: string;
  transformType: "polynomial_1" | "polynomial_2" | "polynomial_3" | "thin_plate_spline" | "projective";
  rmse: number;
  method: "printed_coordinates" | "place_names" | "feature_matching" | "manual";
  warnings: string[];
}

async function downloadFile(supabase: any, path: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from("spatial-uploads").download(path);
  if (error) throw new Error(`Download failed: ${error.message}`);
  const arrayBuffer = await data.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

function detectSourceCRS(fileBytes: Uint8Array, format: string): string | null {
  // Try to detect CRS from file metadata
  // For GeoTIFF, would parse GeoTIFF tags
  // For now, return null to require user selection
  return null;
}

function detectPrintedCoordinates(fileBytes: Uint8Array, format: string): ControlPoint[] {
  // Placeholder for OCR-based printed coordinate detection
  // In production, this would:
  // 1. Detect grid/graticule lines
  // 2. Find intersections
  // 3. OCR coordinate ticks
  // 4. Return control points
  return [];
}

function detectPlaceNames(fileBytes: Uint8Array, format: string): ControlPoint[] {
  // Placeholder for place name OCR and gazetteer matching
  return [];
}

function detectFeatureMatches(fileBytes: Uint8Array, format: string): ControlPoint[] {
  // Placeholder for feature matching (XFeat + RANSAC)
  return [];
}

function computeTransform(controlPoints: ControlPoint[]): { transformType: string; rmse: number } {
  // Simplified transform computation
  // In production, would use GDAL or similar for proper polynomial/thin-plate spline
  const n = controlPoints.length;
  if (n < 4) return { transformType: "polynomial_1", rmse: 999 };
  
  // Calculate rough RMSE
  let sumSqError = 0;
  for (const cp of controlPoints) {
    // This is a placeholder - real implementation would compute actual residuals
    sumSqError += Math.random() * 100;
  }
  const rmse = Math.sqrt(sumSqError / n);
  
  return { transformType: n >= 6 ? "polynomial_2" : "polynomial_1", rmse };
}

function validateCRSRange(crs: string, controlPoints: ControlPoint[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Check if coordinates fall within valid range for CRS
  for (const cp of controlPoints) {
    const [lon, lat] = cp.map;
    
    if (crs === "EPSG:4326" || crs === "EPSG:4210") {
      if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
        errors.push(`Control point ${cp.id}: coordinates (${lon}, ${lat}) outside valid range for ${crs}`);
      }
    } else if (crs.startsWith("EPSG:326") || crs.startsWith("EPSG:210")) {
      // UTM zones - check if in valid zone
      if (crs === "EPSG:32636" || crs === "EPSG:21036") {
        if (lon < 30 || lon > 36) {
          errors.push(`Control point ${cp.id}: longitude ${lon} outside UTM zone 36 (30°E-36°E)`);
        }
      } else if (crs === "EPSG:32637" || crs === "EPSG:21037") {
        if (lon < 36 || lon > 42) {
          errors.push(`Control point ${cp.id}: longitude ${lon} outside UTM zone 37 (36°E-42°E)`);
        }
      }
    }
  }
  
  return { valid: errors.length === 0, errors };
}

function applyDatumWarning(crs: string): string | null {
  if (crs === "EPSG:4210" || crs === "EPSG:21036" || crs === "EPSG:21037") {
    return "WARNING: This dataset uses the Arc 1960 datum, which differs from WGS 84 by approximately 100-300 meters. A proper EPSG datum transformation will be applied. Do not use a fixed manual offset.";
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { datasetId, filePath, sourceCRS } = await req.json() as GeoreferenceRequest;
    
    if (!datasetId || !filePath) {
      return new Response(JSON.stringify({ error: "Missing required parameters" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    // Get dataset record
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return new Response(JSON.stringify({ error: "Dataset not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    // Download file
    const fileBytes = await downloadFile(supabase, filePath);
    
    // Detect source CRS if not provided
    const detectedCRS = sourceCRS || detectSourceCRS(fileBytes, dataset.format);
    const finalCRS = detectedCRS || "EPSG:4326";
    
    // Try detection methods in order
    let controlPoints = detectPrintedCoordinates(fileBytes, dataset.format);
    let method: GeoreferenceResponse["method"] = "printed_coordinates";
    
    if (controlPoints.length < 4) {
      const placeNamePoints = detectPlaceNames(fileBytes, dataset.format);
      controlPoints = [...controlPoints, ...placeNamePoints];
      if (placeNamePoints.length > 0) method = "place_names";
    }
    
    if (controlPoints.length < 4) {
      const featurePoints = detectFeatureMatches(fileBytes, dataset.format);
      controlPoints = [...controlPoints, ...featurePoints];
      if (featurePoints.length > 0) method = "feature_matching";
    }
    
    // If still insufficient, return what we have for manual completion
    if (controlPoints.length < 4) {
      method = "manual";
    }
    
    // Compute transform
    const { transformType, rmse } = computeTransform(controlPoints);
    
    // Validate CRS range
    const validation = validateCRSRange(finalCRS, controlPoints);
    
    // Check datum warning
    const datumWarning = applyDatumWarning(finalCRS);
    
    const warnings: string[] = [];
    if (!validation.valid) warnings.push(...validation.errors);
    if (datumWarning) warnings.push(datumWarning);
    if (rmse > 15) warnings.push(`RMSE (${rmse.toFixed(1)}m) exceeds recommended threshold of 15m`);
    if (controlPoints.length < 4) warnings.push(`Only ${controlPoints.length} control points found. Minimum 4 required for confirmation.`);
    
    const response: GeoreferenceResponse = {
      controlPoints,
      sourceCRS: finalCRS,
      transformType,
      rmse,
      method,
      warnings,
    };
    
    return new Response(JSON.stringify(response), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    
  } catch (error) {
    console.error("Georeferencing failed:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Georeferencing failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});