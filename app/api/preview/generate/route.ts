import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { datasetId, format, filePath } = await req.json();
    
    if (!datasetId || !format || !filePath) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    // Create supabase client with user's auth
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Verify dataset exists and user owns it
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, owner_id, preview_status")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    // Check if preview already processing or ready
    if (dataset.preview_status === "ready") {
      return NextResponse.json({ success: true, message: "Preview already generated" });
    }
    
    if (dataset.preview_status === "processing") {
      return NextResponse.json({ success: true, message: "Preview generation already in progress" });
    }
    
    // Update status to processing
    const { error: updateError } = await supabase
      .from("platform_datasets")
      .update({ preview_status: "processing", preview_error: null })
      .eq("id", datasetId);
    
    if (updateError) {
      return NextResponse.json({ error: "Failed to update preview status" }, { status: 500 });
    }
    
    // Trigger background preview generation
    // In production, this would call a Supabase Edge Function or queue
    // For now, we'll call the Edge Function directly
    try {
      const edgeFunctionUrl = `${supabaseUrl}/functions/v1/generate-preview`;
      const response = await fetch(edgeFunctionUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey}`
        },
        body: JSON.stringify({ datasetId, format, filePath })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Preview generation failed:", errorData);
        // Update dataset with error
        await supabase
          .from("platform_datasets")
          .update({ 
            preview_status: "failed", 
            preview_error: errorData.error || "Preview generation failed" 
          })
          .eq("id", datasetId);
      }
    } catch (e) {
      console.error("Preview generation trigger error:", e);
      await supabase
        .from("platform_datasets")
        .update({ 
          preview_status: "failed", 
          preview_error: "Failed to trigger preview generation" 
        })
        .eq("id", datasetId);
    }
    
    return NextResponse.json({ success: true, message: "Preview generation started" });
  } catch (error) {
    console.error("Preview generation API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}