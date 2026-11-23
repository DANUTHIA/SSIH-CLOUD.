import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    // Get relationships where this dataset is the source
    const { data: outgoing, error: outgoingError } = await supabase
      .from("dataset_relationships")
      .select(`
        *,
        target_dataset:platform_datasets!target_dataset_id(id, title, document_type, year, format, owner_organization, access_level)
      `)
      .eq("source_dataset_id", id);

    if (outgoingError) throw outgoingError;

    // Get relationships where this dataset is the target
    const { data: incoming, error: incomingError } = await supabase
      .from("dataset_relationships")
      .select(`
        *,
        source_dataset:platform_datasets!source_dataset_id(id, title, document_type, year, format, owner_organization, access_level)
      `)
      .eq("target_dataset_id", id);

    if (incomingError) throw incomingError;

    return NextResponse.json({ 
      outgoing: outgoing ?? [], 
      incoming: incoming ?? [] 
    });
  } catch (error) {
    console.error("Get dataset relationships error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { targetDatasetId, relationshipType } = await req.json();

    if (!targetDatasetId || !relationshipType) {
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

    // Verify ownership of source dataset
    const { data: sourceDataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", id)
      .single();

    if (!sourceDataset || sourceDataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized to create relationship for this dataset" }, { status: 403 });
    }

    // Verify target dataset exists
    const { data: targetDataset } = await supabase
      .from("platform_datasets")
      .select("id")
      .eq("id", targetDatasetId)
      .single();

    if (!targetDataset) {
      return NextResponse.json({ error: "Target dataset not found" }, { status: 404 });
    }

    // Prevent self-referencing
    if (id === targetDatasetId) {
      return NextResponse.json({ error: "Cannot create relationship with self" }, { status: 400 });
    }

    // Create relationship
    const { data, error } = await supabase
      .from("dataset_relationships")
      .insert({
        source_dataset_id: id,
        target_dataset_id: targetDatasetId,
        relationship_type: relationshipType,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, relationship: data });
  } catch (error) {
    console.error("Create dataset relationship error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}