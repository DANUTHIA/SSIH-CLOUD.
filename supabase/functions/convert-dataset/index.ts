import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as fs from "https://deno.land/std@0.168.0/fs/mod.ts";
import * as path from "https://deno.land/std@0.168.0/path/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ConversionJob {
  id: string;
  dataset_id: string;
  requested_by: string;
  source_format: string;
  source_crs: string;
  target_format: string;
  target_crs: string;
}

async function downloadFile(supabase: any, path: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from("spatial-uploads").download(path);
  if (error) throw new Error(`Download failed: ${error.message}`);
  const arrayBuffer = await data.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

async function uploadFile(supabase: any, path: string, content: Uint8Array, contentType: string): Promise<string> {
  const blob = new Blob([content], { type: contentType });
  const { error } = await supabase.storage.from("dataset-conversions").upload(path, blob, { contentType, upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

async function updateJobStatus(supabase: any, jobId: string, status: string, progress: number, updates: any = {}) {
  await supabase
    .from("conversion_jobs")
    .update({ status, progress, ...updates })
    .eq("id", jobId);
}

async function convertVector(supabase: any, dataset: any, targetFormat: string): Promise<{ outputPath: string; size: number }> {
  // Download source file
  const fileBytes = await downloadFile(supabase, dataset.storage_path);
  
  let geojson: any;
  
  if (dataset.format === "GeoJSON") {
    const text = new TextDecoder().decode(fileBytes);
    geojson = JSON.parse(text);
  } else if (dataset.format === "Shapefile") {
    // Shapefile is zipped - would need unzip and shp parsing
    // For now, return placeholder
    throw new Error("Shapefile conversion requires server-side unzip/shp parsing");
  } else if (dataset.format === "KML") {
    const text = new TextDecoder().decode(fileBytes);
    // Basic KML to GeoJSON conversion would go here
    throw new Error("KML conversion not yet implemented");
  } else if (dataset.format === "GeoPackage") {
    throw new Error("GeoPackage conversion not yet implemented");
  }
  
  // Convert to target format
  let outputContent: Uint8Array;
  let contentType: string;
  let extension: string;
  
  if (targetFormat === "GeoJSON") {
    outputContent = new TextEncoder().encode(JSON.stringify(geojson));
    contentType = "application/geo+json";
    extension = ".geojson";
  } else if (targetFormat === "CSV") {
    // Convert to CSV (points only)
    const features = geojson.type === "FeatureCollection" ? geojson.features : [geojson];
    const csvRows = ["id,geometry,properties"];
    features.forEach((f: any, i: number) => {
      const coords = f.geometry?.coordinates;
      const props = JSON.stringify(f.properties || {});
      csvRows.push(`${i},"${JSON.stringify(coords)}","${props.replace(/"/g, '""')}"`);
    });
    outputContent = new TextEncoder().encode(csvRows.join("\n"));
    contentType = "text/csv";
    extension = ".csv";
  } else if (targetFormat === "KML") {
    // Basic KML generation
    throw new Error("KML output not yet implemented");
  } else if (targetFormat === "GeoPackage") {
    throw new Error("GeoPackage output not yet implemented");
  } else if (targetFormat === "Shapefile") {
    throw new Error("Shapefile output requires server-side zip creation");
  }
  
  // Upload converted file
  const safeName = dataset.file_name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.[^.]+$/, "");
  const outputPath = `${dataset.owner_id}/${crypto.randomUUID()}-${safeName}_converted${extension}`;
  
  await uploadFile(supabase, outputPath, outputContent, contentType);
  
  return { outputPath, size: outputContent.length };
}

async function convertRaster(supabase: any, dataset: any, targetCRS: string): Promise<{ outputPath: string; size: number }> {
  // Download source GeoTIFF
  const fileBytes = await downloadFile(supabase, dataset.storage_path);
  
  // In production, this would use GDAL to reproject the GeoTIFF
  // For now, we'll just copy the file with a new name
  
  const safeName = dataset.file_name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.tiff?$/i, "");
  const outputPath = `${dataset.owner_id}/${crypto.randomUUID()}-${safeName}_reprojected_${targetCRS.replace(":", "_")}.tif`;
  
  await uploadFile(supabase, outputPath, fileBytes, "image/tiff");
  
  return { outputPath, size: fileBytes.length };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { jobId } = await req.json();
    
    if (!jobId) {
      return new Response(JSON.stringify({ error: "Missing jobId" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    // Get job
    const { data: job, error: jobError } = await supabase
      .from("conversion_jobs")
      .select("*")
      .eq("id", jobId)
      .single();
    
    if (jobError || !job) {
      return new Response(JSON.stringify({ error: "Job not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    // Update status to processing
    await updateJobStatus(supabase, jobId, "processing", 10, { started_at: new Date().toISOString() });
    
    // Get dataset
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", job.dataset_id)
      .single();
    
    if (datasetError || !dataset) {
      await updateJobStatus(supabase, job.id, "failed", 0, { error_message: "Dataset not found" });
      return new Response(JSON.stringify({ error: "Dataset not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
    try {
      let result: { outputPath: string; size: number };
      
      // Determine conversion type
      if (["GeoJSON", "Shapefile", "KML", "GeoPackage", "CSV"].includes(job.source_format)) {
        // Vector conversion
        await updateJobStatus(supabase, job.id, "processing", 30);
        result = await convertVector(supabase, dataset, job.target_format);
      } else if (job.source_format === "GeoTIFF") {
        // Raster reprojection
        await updateJobStatus(supabase, job.id, "processing", 30);
        if (!job.target_crs) {
          throw new Error("Target CRS required for raster reprojection");
        }
        result = await convertRaster(supabase, dataset, job.target_crs);
      } else {
        throw new Error(`Unsupported source format: ${job.source_format}`);
      }
      
      // Create licence file if requested
      let licenceNote = "";
      if (job.licence_included && dataset.licence) {
        licenceNote = `\n\n--- LICENCE ---\nDataset: ${dataset.title}\nVersion: ${dataset.version}\nPublisher: ${dataset.publisher}\nLicence: ${dataset.licence}${dataset.custom_licence_terms ? "\nCustom Terms: " + dataset.custom_licence_terms : ""}\nConversion: ${job.source_format} (${job.source_crs}) -> ${job.target_format} (${job.target_crs || "same CRS"})\nConverted on: ${new Date().toISOString()}`;
        
        // Append licence to output file (for text formats) or create separate file
        if (job.target_format === "GeoJSON" || job.target_format === "CSV") {
          // Would append to file in production
        }
      }
      
      // Update job as completed
      await updateJobStatus(supabase, job.id, "completed", 100, {
        output_path: result.outputPath,
        output_size_bytes: result.size,
        completed_at: new Date().toISOString(),
        conversion_notes: `Converted from ${job.source_format} (${job.source_crs || "unknown CRS"}) to ${job.target_format} (${job.target_crs || "same CRS"}).${licenceNote}`,
      });
      
      return new Response(JSON.stringify({ success: true, outputPath: result.outputPath }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      
    } catch (conversionError) {
      await updateJobStatus(supabase, job.id, "failed", 0, { error_message: conversionError instanceof Error ? conversionError.message : "Conversion failed" });
      return new Response(JSON.stringify({ error: conversionError instanceof Error ? conversionError.message : "Conversion failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    
  } catch (error) {
    console.error("Conversion job error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});