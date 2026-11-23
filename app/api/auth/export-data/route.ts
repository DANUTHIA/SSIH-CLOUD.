import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Check for existing pending request
    const { data: existing } = await supabase
      .from("data_export_requests")
      .select("id, status")
      .eq("user_id", user.id)
      .in("status", ["pending", "processing"])
      .maybeSingle();
    
    if (existing) {
      return NextResponse.json({ error: "Export already in progress", requestId: existing.id }, { status: 400 });
    }
    
    // Create export request
    const { data: request, error } = await supabase
      .from("data_export_requests")
      .insert({
        user_id: user.id,
        status: "processing",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select("id")
      .single();
    
    if (error) throw error;
    
    // In production, this would trigger a background job to compile user data
    // For now, we'll simulate completion
    setTimeout(async () => {
      await supabase
        .from("data_export_requests")
        .update({
          status: "ready",
          file_path: `exports/user-${user.id}-${Date.now()}.json`,
          completed_at: new Date().toISOString(),
        })
        .eq("id", request.id);
    }, 5000);
    
    return NextResponse.json({ success: true, requestId: request.id, message: "Export started. You will be notified when ready." });
    
  } catch (error) {
    console.error("Export data error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: requests, error } = await supabase
      .from("data_export_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    return NextResponse.json({ requests: requests ?? [] });
    
  } catch (error) {
    console.error("Get export requests error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}