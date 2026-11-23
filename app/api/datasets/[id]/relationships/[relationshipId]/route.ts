import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; relationshipId: string }> }
) {
  try {
    const { id, relationshipId } = await params;
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ownership of source dataset
    const { data: sourceDataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", id)
      .single();

    if (!sourceDataset || sourceDataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized to delete this relationship" }, { status: 403 });
    }

    // Delete the relationship
    const { error } = await supabase
      .from("dataset_relationships")
      .delete()
      .eq("id", relationshipId)
      .eq("source_dataset_id", id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete dataset relationship error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}