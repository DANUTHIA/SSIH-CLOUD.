import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const serviceSupabase = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(req: NextRequest) {
  try {
    const { datasetId, format, filePath } = await req.json();

    if (!datasetId || !format || !filePath) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }

    const { data: dataset, error: datasetError } = await serviceSupabase
      .from("platform_datasets")
      .select("id, owner_id, preview_status")
      .eq("id", datasetId)
      .single();

    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }

    if (dataset.preview_status === "ready") {
      return NextResponse.json({ success: true, message: "Preview already generated" });
    }

    const { data: processingRows, error: updateError } = await serviceSupabase
      .from("platform_datasets")
      .update({ preview_status: "processing", preview_error: null })
      .eq("id", datasetId)
      .select("id");

    if (updateError) {
      return NextResponse.json({ error: "Failed to update preview status" }, { status: 500 });
    }

    if (!processingRows || processingRows.length !== 1) {
      return NextResponse.json({ error: "Dataset not found or not updated" }, { status: 404 });
    }

    try {
      const edgeFunctionUrl = `${supabaseUrl}/functions/v1/generate-preview`;
      const response = await fetch(edgeFunctionUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseServiceKey}`
        },
        body: JSON.stringify({ datasetId, format, filePath })
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        console.error("Preview generation edge function failed:", response.status, bodyText);
        const { error: failError } = await serviceSupabase
          .from("platform_datasets")
          .update({ preview_status: "failed", preview_error: `Edge function returned ${response.status}` })
          .eq("id", datasetId)
          .select("id");
        if (failError) {
          console.error("Failed to write preview failure status:", failError);
        }
        return NextResponse.json({ error: "Preview generation failed", detail: bodyText }, { status: 500 });
      }
    } catch (e) {
      console.error("Preview generation trigger error:", e);
      const { error: failError } = await serviceSupabase
        .from("platform_datasets")
        .update({ preview_status: "failed", preview_error: "Failed to trigger preview generation" })
        .eq("id", datasetId)
        .select("id");
      if (failError) {
        console.error("Failed to write preview failure status:", failError);
      }
      return NextResponse.json({ error: "Failed to trigger preview generation" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Preview generation started" });
  } catch (error) {
    console.error("Preview generation API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
