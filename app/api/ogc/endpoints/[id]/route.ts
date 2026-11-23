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
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data, error } = await supabase
      .from("ogc_endpoints")
      .select("*")
      .eq("id", id)
      .single();
    
    if (error || !data) {
      return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });
    }
    
    // Verify ownership
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", data.dataset_id)
      .single();
    
    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    return NextResponse.json({ endpoint: data });
    
  } catch (error) {
    console.error("Get OGC endpoint error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { enabled, baseUrl, layerName, crs, boundingBox } = await req.json();
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get endpoint and verify ownership
    const { data: endpoint } = await supabase
      .from("ogc_endpoints")
      .select("dataset_id")
      .eq("id", id)
      .single();
    
    if (!endpoint) {
      return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });
    }
    
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", endpoint.dataset_id)
      .single();
    
    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    const updates: any = {};
    if (enabled !== undefined) updates.enabled = enabled;
    if (baseUrl) updates.base_url = baseUrl;
    if (layerName !== undefined) updates.layer_name = layerName;
    if (crs) updates.crs = crs;
    if (boundingBox !== undefined) updates.bounding_box = boundingBox;
    updates.updated_at = new Date().toISOString();
    
    const { data, error } = await supabase
      .from("ogc_endpoints")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, endpoint: data });
    
  } catch (error) {
    console.error("Update OGC endpoint error:", error);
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
    
    // Get endpoint and verify ownership
    const { data: endpoint } = await supabase
      .from("ogc_endpoints")
      .select("dataset_id")
      .eq("id", id)
      .single();
    
    if (!endpoint) {
      return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });
    }
    
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", endpoint.dataset_id)
      .single();
    
    if (!dataset || dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    const { error } = await supabase
      .from("ogc_endpoints")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, message: "OGC endpoint deleted" });
    
  } catch (error) {
    console.error("Delete OGC endpoint error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}