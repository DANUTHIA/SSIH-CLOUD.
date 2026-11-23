import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get cross reference and verify ownership
    const { data: crossRef } = await supabase
      .from("dataset_cross_references")
      .select("dataset_id, cross_dataset_id, relationship_type")
      .eq("id", id)
      .single();
    
    if (!crossRef) {
      return NextResponse.json({ error: "Cross reference not found" }, { status: 404 });
    }
    
    // Verify ownership of source dataset
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", crossRef.dataset_id)
      .single();
    
    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Delete the cross reference
    const { error } = await supabase
      .from("dataset_cross_references")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
    
    // Also delete reverse if it exists
    if (["also_published_by", "duplicate"].includes(crossRef.relationship_type)) {
      const reverseType = crossRef.relationship_type === "duplicate" ? "duplicate" : "also_published_by";
      await supabase
        .from("dataset_cross_references")
        .delete()
        .eq("dataset_id", crossRef.cross_dataset_id)
        .eq("cross_dataset_id", crossRef.dataset_id)
        .eq("relationship_type", reverseType);
    }
    
    return NextResponse.json({ success: true, message: "Cross reference deleted" });
    
  } catch (error) {
    console.error("Delete cross reference error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}