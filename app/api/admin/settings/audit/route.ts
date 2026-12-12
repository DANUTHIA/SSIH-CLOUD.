import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../../app/lib/admin-server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(req: NextRequest) {
  try {
    const adminResult = await requireAdmin(req);
    if ("response" in adminResult) return adminResult.response;

    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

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