import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { DOMParser } from "https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PreviewRequest {
  datasetId: string;
  format: string;
  filePath: string;
}

interface DatasetRecord {
  id: string;
  title: string;
  format: string;
  file_name: string;
  storage_path: string;
  owner_id: string;
  access_level: string;
}

async function downloadFile(supabase: any, path: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from("spatial-uploads").download(path);
  if (error) throw new Error(`Download failed: ${error.message}`);
  const arrayBuffer = await data.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

async function uploadPreview(supabase: any, path: string, content: Uint8Array | string, contentType: string): Promise<string> {
  const blob = content instanceof Uint8Array ? new Blob([content], { type: contentType }) : new Blob([content], { type: contentType });
  const { error } = await supabase.storage.from("dataset-previews").upload(path, blob, { contentType, upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

function simplifyGeometry(geojson: any, maxFeatures: number = 1000, maxSizeBytes: number = 2 * 1024 * 1024): any {
  // Limit features
  if (geojson.type === "FeatureCollection" && geojson.features.length > maxFeatures) {
    geojson.features = geojson.features.slice(0, maxFeatures);
  }
  
  // Remove properties (geometry only for preview)
  if (geojson.type === "FeatureCollection") {
    geojson.features = geojson.features.map((f: any) => ({
      ...f,
      properties: {}
    }));
  } else if (geojson.type === "Feature") {
    geojson.properties = {};
  }
  
  // Check size and simplify further if needed
  const jsonStr = JSON.stringify(geojson);
  if (jsonStr.length > maxSizeBytes) {
    // Aggressive simplification: reduce coordinate precision
    const simplifyCoords = (obj: any): any => {
      if (Array.isArray(obj)) {
        return obj.map((v: any) => typeof v === "number" ? Math.round(v * 10000) / 10000 : simplifyCoords(v));
      } else if (typeof obj === "object" && obj !== null) {
        const result: any = {};
        for (const [k, v] of Object.entries(obj)) {
          result[k] = simplifyCoords(v);
        }
        return result;
      }
      return obj;
    };
    return simplifyCoords(geojson);
  }
  
  return geojson;
}

async function generateVectorPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  const format = dataset.format;
  let geojson: any;
  
  if (format === "GeoJSON") {
    const text = new TextDecoder().decode(fileBytes);
    geojson = JSON.parse(text);
  } else if (format === "Shapefile") {
    // Shapefile is zipped - would need unzip and shp parsing
    // For now, return placeholder
    throw new Error("Shapefile preview requires server-side unzip/shp parsing");
  } else if (format === "KML") {
    const text = new TextDecoder().decode(fileBytes);
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, "application/xml");
    // Basic KML to GeoJSON conversion would go here
    throw new Error("KML preview not yet implemented");
  } else if (format === "GeoPackage") {
    throw new Error("GeoPackage preview requires server-side gpkg parsing");
  }
  
  // Compute extent
  let extent: any = null;
  if (geojson) {
    const coords: number[] = [];
    const extractCoords = (geom: any) => {
      if (!geom) return;
      if (geom.type === "Point") coords.push(...geom.coordinates);
      else if (geom.type === "LineString" || geom.type === "MultiPoint") coords.push(...geom.coordinates.flat());
      else if (geom.type === "Polygon" || geom.type === "MultiLineString") coords.push(...geom.coordinates.flat(2));
      else if (geom.type === "MultiPolygon") coords.push(...geom.coordinates.flat(3));
      else if (geom.type === "GeometryCollection") geom.geometries.forEach(extractCoords);
      else if (geom.type === "Feature") extractCoords(geom.geometry);
      else if (geom.type === "FeatureCollection") geom.features.forEach((f: any) => extractCoords(f.geometry));
    };
    extractCoords(geojson);
    if (coords.length >= 4) {
      const lons = coords.filter((_, i) => i % 2 === 0);
      const lats = coords.filter((_, i) => i % 2 === 1);
      extent = {
        type: "Polygon",
        coordinates: [[
          [Math.min(...lons), Math.min(...lats)],
          [Math.max(...lons), Math.min(...lats)],
          [Math.max(...lons), Math.max(...lats)],
          [Math.min(...lons), Math.max(...lats)],
          [Math.min(...lons), Math.min(...lats)]
        ]]
      };
    }
  }
  
  const simplified = simplifyGeometry(geojson);
  const previewPath = `${dataset.owner_id}/${dataset.id}/preview.geojson`;
  await uploadPreview(supabase, previewPath, new TextEncoder().encode(JSON.stringify(simplified)), "application/geo+json");
  
  const thumbnailPath = `${dataset.owner_id}/${dataset.id}/thumbnail.png`;
  // Would generate actual thumbnail image here
  // For now, create a simple SVG placeholder
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e8f5e9"/><text x="100" y="100" text-anchor="middle" font-size="12" fill="#2e7d32">Vector Preview</text></svg>`;
  await uploadPreview(supabase, thumbnailPath, new TextEncoder().encode(svg), "image/svg+xml");
  
  return {
    assets: {
      preview: previewPath,
      thumbnail: thumbnailPath,
      generated_at: new Date().toISOString()
    },
    extent
  };
}

async function generateRasterPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  // Would use a library like gdal or sharp to downsample GeoTIFF
  // For now, create placeholder
  const previewPath = `${dataset.owner_id}/${dataset.id}/overlay.png`;
  const thumbnailPath = `${dataset.owner_id}/${dataset.id}/thumbnail.png`;
  
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#f5f5f5"/><text x="512" y="512" text-anchor="middle" font-size="24" fill="#999">Raster Preview (1024px max)</text></svg>`;
  await uploadPreview(supabase, previewPath, new TextEncoder().encode(svg), "image/svg+xml");
  await uploadPreview(supabase, thumbnailPath, new TextEncoder().encode(svg.replace("1024", "200").replace("24", "12")), "image/svg+xml");
  
  // Placeholder extent
  const extent = {
    type: "Polygon",
    coordinates: [[[36, -4], [42, -4], [42, 5], [36, 5], [36, -4]]]
  };
  
  return {
    assets: {
      raster_overlay: previewPath,
      thumbnail: thumbnailPath,
      generated_at: new Date().toISOString()
    },
    extent
  };
}

async function generatePDFPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  // Would use pdf.js to render first page
  const thumbnailPath = `${dataset.owner_id}/${dataset.id}/thumbnail.png`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="white"/><rect x="50" y="50" width="700" height="900" fill="#f5f5f5" stroke="#ddd"/><text x="400" y="500" text-anchor="middle" font-size="24" fill="#999">PDF Thumbnail (Page 1)</text></svg>`;
  await uploadPreview(supabase, thumbnailPath, new TextEncoder().encode(svg), "image/svg+xml");
  
  return {
    assets: {
      pdf_thumbnail: thumbnailPath,
      generated_at: new Date().toISOString()
    },
    extent: null
  };
}

async function generateTabularPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  const text = new TextDecoder().decode(fileBytes);
  let rows: string[][] = [];
  
  if (dataset.format === "CSV") {
    rows = text.split("\n").map(line => line.split(",").map(c => c.trim().replace(/^"|"$/g, "")));
  } else if (dataset.format === "Excel") {
    // Would need xlsx library
    rows = [["Excel preview not yet implemented"]];
  }
  
  const columns = rows[0] || [];
  const dataRows = rows.slice(1, 21); // First 20 rows for preview
  const totalRows = rows.length - 1;
  
  const previewPath = `${dataset.owner_id}/${dataset.id}/tabular.json`;
  const previewData = { columns, rows: dataRows, total_rows: totalRows };
  await uploadPreview(supabase, previewPath, new TextEncoder().encode(JSON.stringify(previewData)), "application/json");
  
  return {
    assets: {
      tabular_preview: previewPath,
      generated_at: new Date().toISOString()
    },
    extent: null
  };
}

async function generateIFCPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  // Would use web-ifc or similar to extract metadata and generate 3D preview
  // For files <= 50MB, could generate a lightweight JSON for web-ifc-three viewer
  const fileSizeMB = fileBytes.length / (1024 * 1024);
  
  const previewPath = `${dataset.owner_id}/${dataset.id}/ifc_preview.json`;
  const previewData = {
    file_size_mb: Math.round(fileSizeMB * 100) / 100,
    has_3d_preview: fileSizeMB <= 50,
    metadata: {
      // Would extract from IFC: project name, schema version, element count, bbox
    },
    generated_at: new Date().toISOString()
  };
  await uploadPreview(supabase, previewPath, new TextEncoder().encode(JSON.stringify(previewData)), "application/json");
  
  const thumbnailPath = `${dataset.owner_id}/${dataset.id}/thumbnail.png`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e3f2fd"/><text x="100" y="100" text-anchor="middle" font-size="12" fill="#1565c0">IFC Model</text></svg>`;
  await uploadPreview(supabase, thumbnailPath, new TextEncoder().encode(svg), "image/svg+xml");
  
  return {
    assets: {
      ifc_preview: previewPath,
      thumbnail: thumbnailPath,
      generated_at: new Date().toISOString()
    },
    extent: null
  };
}

async function generatePointCloudPreview(supabase: any, dataset: DatasetRecord, fileBytes: Uint8Array): Promise<{ assets: any; extent: any }> {
  // Would parse LAS/LAZ header for point count and bbox
  const previewPath = `${dataset.owner_id}/${dataset.id}/pointcloud_preview.json`;
  const previewData = {
    point_count: 0, // Would extract from header
    bbox: null, // Would extract from header
    generated_at: new Date().toISOString()
  };
  await uploadPreview(supabase, previewPath, new TextEncoder().encode(JSON.stringify(previewData)), "application/json");
  
  const thumbnailPath = `${dataset.owner_id}/${dataset.id}/thumbnail.png`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#fff3e0"/><text x="100" y="100" text-anchor="middle" font-size="12" fill="#e65100">Point Cloud</text></svg>`;
  await uploadPreview(supabase, thumbnailPath, new TextEncoder().encode(svg), "image/svg+xml");
  
  return {
    assets: {
      pointcloud_preview: previewPath,
      thumbnail: thumbnailPath,
      generated_at: new Date().toISOString()
    },
    extent: null
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { datasetId, format, filePath } = await req.json() as PreviewRequest;
    
    if (!datasetId || !format || !filePath) {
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
    
    let result: { assets: any; extent: any };
    
    // Generate preview based on format
    switch (format) {
      case "GeoJSON":
      case "Shapefile":
      case "KML":
      case "GeoPackage":
        result = await generateVectorPreview(supabase, dataset, fileBytes);
        break;
      case "GeoTIFF":
        result = await generateRasterPreview(supabase, dataset, fileBytes);
        break;
      case "PDF":
        result = await generatePDFPreview(supabase, dataset, fileBytes);
        break;
      case "CSV":
      case "Excel":
        result = await generateTabularPreview(supabase, dataset, fileBytes);
        break;
      case "IFC":
        result = await generateIFCPreview(supabase, dataset, fileBytes);
        break;
      case "LAS":
      case "LAZ":
        result = await generatePointCloudPreview(supabase, dataset, fileBytes);
        break;
      default:
        throw new Error(`Unsupported format for preview: ${format}`);
    }
    
    // Update dataset with preview assets and extent
    const { error: updateError } = await supabase
      .from("platform_datasets")
      .update({
        preview_status: "ready",
        preview_assets: result.assets,
        extent: result.extent,
        preview_error: null
      })
      .eq("id", datasetId);
    
    if (updateError) throw new Error(`Update failed: ${updateError.message}`);
    
    return new Response(JSON.stringify({ success: true, assets: result.assets }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    
  } catch (error) {
    console.error("Preview generation failed:", error);
    
    // Try to update dataset with error
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      
      // Extract datasetId from request if possible
      const body = await req.clone().json();
      if (body.datasetId) {
        await supabase
          .from("platform_datasets")
          .update({
            preview_status: "failed",
            preview_error: error instanceof Error ? error.message : "Unknown error",
            preview_retry_count: (await supabase.from("platform_datasets").select("preview_retry_count").eq("id", body.datasetId).single()).data?.preview_retry_count + 1 || 1
          })
          .eq("id", body.datasetId);
      }
    } catch {}
    
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Preview generation failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});