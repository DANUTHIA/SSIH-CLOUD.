import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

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

    // Check if user is admin
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!userAuth || !["admin", "super_admin"].includes(userAuth.role)) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");

    let query = supabase
      .from("platform_settings")
      .select("*")
      .order("category")
      .order("key");

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ settings: data ?? [] });
  } catch (error) {
    console.error("Get settings error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { id, value, reason } = await req.json();

    if (!id || value === undefined) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }

    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!userAuth || !["admin", "super_admin"].includes(userAuth.role)) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    // Get current setting for audit
    const { data: currentSetting } = await supabase
      .from("platform_settings")
      .select("key, value")
      .eq("id", id)
      .single();

    if (!currentSetting) {
      return NextResponse.json({ error: "Setting not found" }, { status: 404 });
    }

    // Update setting
    const { error } = await supabase
      .from("platform_settings")
      .update({
        value: String(value),
        updated_by: user.id,
        updated_at: new Date().toISOString()
      })
      .eq("id", id);

    if (error) throw error;

    // Audit log entry (via trigger)
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update setting error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}