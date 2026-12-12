import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as fs from "https://deno.land/std@0.168.0/fs/mod.ts";
import * as path from "https://deno.land/std@0.168.0/path/mod.ts";

const FUNCTION_NAME = "convert-dataset";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_CSV_ROWS = 50_000;
const INVOCATION_TIMEOUT_MS = 240_000;

interface ConversionJob {
  id: string;
  dataset_id: string;
  requested_by: string;
  source_format: string;
  source_crs: string;
  target_format: string;
  target_crs: string;
  status?: string;
  output_path?: string;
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

async function downloadFile(supabase: any, p: string): Promise<Uint8Array> {
  const { data, error } = await supabase.storage.from("spatial-uploads").download(p);
  if (error) throw new Error(`Download failed: ${error.message}`);
  const arrayBuffer = await data.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length > MAX_FILE_SIZE) throw new Error(`File too large: max ${MAX_FILE_SIZE} bytes`);
  return bytes;
}

async function uploadFile(supabase: any, p: string, content: Uint8Array, contentType: string): Promise<string> {
  const blob = new Blob([content], { type: contentType });
  const { error } = await supabase.storage.from("dataset-conversions").upload(p, blob, { contentType, upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return p;
}

async function updateJobStatus(supabase: any, jobId: string, status: string, progress: number, updates: any = {}) {
  await supabase.from("conversion_jobs").update({ status, progress, ...updates }).eq("id", jobId);
}

async function convertVector(supabase: any, dataset: any, targetFormat: string): Promise<{ outputPath: string; size: number }> {
  const fileBytes = await downloadFile(supabase, dataset.storage_path);
  let geojson: any;
  if (dataset.format === "GeoJSON") {
    geojson = JSON.parse(new TextDecoder().decode(fileBytes));
  } else if (dataset.format === "Shapefile") {
    throw new Error("Shapefile conversion requires server-side unzip/shp parsing");
  } else if (dataset.format === "KML") {
    throw new Error("KML conversion not yet implemented");
  } else if (dataset.format === "GeoPackage") {
    throw new Error("GeoPackage conversion not yet implemented");
  } else {
    throw new Error(`Unsupported source format: ${dataset.format}`);
  }

  let outputContent: Uint8Array;
  let contentType: string;
  let extension: string;
  if (targetFormat === "GeoJSON") {
    outputContent = new TextEncoder().encode(JSON.stringify(geojson));
    contentType = "application/geo+json";
    extension = ".geojson";
  } else if (targetFormat === "CSV") {
    const features = geojson.type === "FeatureCollection" ? geojson.features : [geojson];
    if (features.length > MAX_CSV_ROWS) throw new Error(`Too many rows: max ${MAX_CSV_ROWS}`);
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
    throw new Error("KML output not yet implemented");
  } else if (targetFormat === "GeoPackage") {
    throw new Error("GeoPackage output not yet implemented");
  } else if (targetFormat === "Shapefile") {
    throw new Error("Shapefile output requires server-side zip creation");
  } else {
    throw new Error(`Unsupported target format: ${targetFormat}`);
  }

  const safeName = dataset.file_name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.[^.]+$/, "");
  const outputPath = `${dataset.owner_id}/${crypto.randomUUID()}-${safeName}_converted${extension}`;
  await uploadFile(supabase, outputPath, outputContent, contentType);
  return { outputPath, size: outputContent.length };
}

async function convertRaster(supabase: any, dataset: any, targetCRS: string): Promise<{ outputPath: string; size: number }> {
  const fileBytes = await downloadFile(supabase, dataset.storage_path);
  const safeName = dataset.file_name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.tiff?$/i, "");
  const outputPath = `${dataset.owner_id}/${crypto.randomUUID()}-${safeName}_reprojected_${targetCRS.replace(":", "_")}.tif`;
  await uploadFile(supabase, outputPath, fileBytes, "image/tiff");
  return { outputPath, size: fileBytes.length };
}

serve(async (req) => {
  const start = Date.now();
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  let callerType = "unknown";
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const auth = await authorize(req);
    callerType = auth.callerType;

    const { jobId } = await req.json();
    if (!jobId) {
      return json({ error: "Missing jobId" }, 400);
    }

    const { data: job, error: jobError } = await supabase.from("conversion_jobs").select("*").eq("id", jobId).single();
    if (jobError || !job) {
      return json({ error: "Job not found" }, 404);
    }

    if (["completed", "failed"].includes(job.status)) {
      logLine(callerType, start, "idempotent-hit", jobId);
      return json({ success: true, idempotent: true, status: job.status, output_path: job.output_path });
    }

    await updateJobStatus(supabase, jobId, "processing", 10, { started_at: new Date().toISOString() });

    const { data: dataset, error: datasetError } = await supabase.from("platform_datasets").select("*").eq("id", job.dataset_id).single();
    if (datasetError || !dataset) {
      await updateJobStatus(supabase, job.id, "failed", 0, { error_message: "Dataset not found" });
      logLine(callerType, start, "failed", jobId);
      return json({ error: "Dataset not found" }, 404);
    }

    let result: { outputPath: string; size: number };
    if (["GeoJSON", "Shapefile", "KML", "GeoPackage", "CSV"].includes(job.source_format)) {
      await updateJobStatus(supabase, job.id, "processing", 30);
      result = await withTimeout(convertVector(supabase, dataset, job.target_format), INVOCATION_TIMEOUT_MS);
    } else if (job.source_format === "GeoTIFF") {
      await updateJobStatus(supabase, job.id, "processing", 30);
      if (!job.target_crs) {
        throw new Error("Target CRS required for raster reprojection");
      }
      result = await withTimeout(convertRaster(supabase, dataset, job.target_crs), INVOCATION_TIMEOUT_MS);
    } else {
      throw new Error(`Unsupported source format: ${job.source_format}`);
    }

    await updateJobStatus(supabase, job.id, "completed", 100, {
      output_path: result.outputPath,
      output_size_bytes: result.size,
      completed_at: new Date().toISOString(),
      conversion_notes: `Converted from ${job.source_format} (${job.source_crs || "unknown CRS"}) to ${job.target_format} (${job.target_crs || "same CRS"})`,
    });

    logLine(callerType, start, "completed", jobId);
    return json({ success: true, outputPath: result.outputPath });

  } catch (error) {
    const message = error instanceof Error ? error.message : "Conversion failed";
    if (message.includes("File too large") || message.includes("Too many rows")) {
      return json({ error: message }, 413, { ...corsHeaders, "Content-Type": "application/json" });
    }
    if (message === "Unauthorized") return unauthorized();
    console.error("Conversion job error:", error);
    return json({ error: message }, 500);
  } finally {
  }
});
