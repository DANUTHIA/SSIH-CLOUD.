import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { datasetId, crossDatasetId, relationshipType, confidence, notes } = await req.json();
    
    if (!datasetId || !crossDatasetId || !relationshipType) {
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
    
    // Verify cross dataset exists
    const { data: crossDataset } = await supabase
      .from("platform_datasets")
      .select("id, title, publisher")
      .eq("id", crossDatasetId)
      .single();
    
    if (!crossDataset) {
      return NextResponse.json({ error: "Cross-referenced dataset not found" }, { status: 404 });
    }
    
    // Create cross-reference
    const { data, error } = await supabase
      .from("dataset_cross_references")
      .insert({
        dataset_id: datasetId,
        cross_dataset_id: crossDatasetId,
        relationship_type: relationshipType,
        confidence: confidence || "confirmed",
        notes: notes || null,
        created_by: user.id,
      })
      .select("*")
      .single();
    
    if (error) throw error;
    
    // Also create reverse relationship for symmetric types
    if (["also_published_by", "duplicate"].includes(relationshipType)) {
      const reverseType = relationshipType === "duplicate" ? "duplicate" : "also_published_by";
      await supabase
        .from("dataset_cross_references")
        .upsert({
          dataset_id: crossDatasetId,
          cross_dataset_id: datasetId,
          relationship_type: reverseType,
          confidence: confidence || "confirmed",
          notes: notes || null,
          created_by: user.id,
        }, { onConflict: "dataset_id,cross_dataset_id,relationship_type" });
    }
    
    return NextResponse.json({ success: true, crossReference: data });
    
  } catch (error) {
    console.error("Create cross reference error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const datasetId = searchParams.get("datasetId");
    
    if (!datasetId) {
      return NextResponse.json({ error: "Missing datasetId parameter" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data, error } = await supabase
      .from("dataset_cross_references")
      .select(`
        *,
        cross_dataset:platform_datasets!cross_dataset_id(id, title, publisher, year, format, access_level)
      `)
      .eq("dataset_id", datasetId);
    
    if (error) throw error;
    
    return NextResponse.json({ crossReferences: data ?? [] });
    
  } catch (error) {
    console.error("Get cross references error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}