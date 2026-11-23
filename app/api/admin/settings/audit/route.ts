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
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");
    const settingKey = searchParams.get("setting_key");

    let query = supabase
      .from("settings_audit_log")
      .select(`
        *,
        changer:user_authorizations!settings_audit_log_changed_by_fkey(email)
      `)
      .order("changed_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (settingKey) {
      query = query.eq("setting_key", settingKey);
    }

    const { data, error } = await query;
    if (error) throw error;

    const entries = (data ?? []).map(entry => ({
      ...entry,
      changer_email: entry.changer?.email ?? null
    }));

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("Get settings audit log error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}