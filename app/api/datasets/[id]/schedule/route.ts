import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { publishAt, timezone } = await req.json();

    if (!publishAt) {
      return NextResponse.json({ error: "Publish date is required" }, { status: 400 });
    }

    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ownership
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id, lifecycle_state")
      .eq("id", id)
      .single();

    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Only allow scheduling from draft state
    if (dataset.lifecycle_state !== "draft") {
      return NextResponse.json({ error: "Only draft datasets can be scheduled" }, { status: 400 });
    }

    // Parse and validate the date
    const publishDate = new Date(publishAt);
    if (isNaN(publishDate.getTime())) {
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
    }

    if (publishDate <= new Date()) {
      return NextResponse.json({ error: "Publish date must be in the future" }, { status: 400 });
    }

    // Update dataset with scheduled publish time
    const { data, error } = await supabase
      .from("platform_datasets")
      .update({ 
        scheduled_publish_at: publishDate.toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, dataset: data });
  } catch (error) {
    console.error("Schedule publish error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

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

    // Verify ownership
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", id)
      .single();

    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Clear scheduled publish time
    const { error } = await supabase
      .from("platform_datasets")
      .update({ scheduled_publish_at: null, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cancel scheduled publish error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}