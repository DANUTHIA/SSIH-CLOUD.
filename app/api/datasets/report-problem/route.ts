import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { datasetId, type, description } = await req.json();
    
    if (!datasetId || !type || !description) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Check if dataset exists
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, owner_id")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    // Insert problem report
    const { error: insertError } = await supabase
      .from("dataset_problem_reports")
      .insert({
        dataset_id: datasetId,
        reporter_id: user.id,
        type,
        description,
        status: "open",
      });
    
    if (insertError) throw insertError;
    
    // Check if this triggers the "Under review" flag (3+ unresolved reports)
    const { count } = await supabase
      .from("dataset_problem_reports")
      .select("*", { count: "exact", head: true })
      .eq("dataset_id", datasetId)
      .eq("status", "open");
    
    if (count && count >= 3) {
      // Flag dataset as "Under review"
      await supabase
        .from("platform_datasets")
        .update({ flagged_under_review: true })
        .eq("id", datasetId);
    }
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Report problem error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}