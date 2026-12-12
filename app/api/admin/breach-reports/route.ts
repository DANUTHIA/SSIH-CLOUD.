import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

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
    
    const { data: reports, error } = await supabase
      .from("breach_reports")
      .select("*")
      .order("reported_at", { ascending: false });
    
    if (error) throw error;
    
    return NextResponse.json({ reports: reports ?? [] });
    
  } catch (error) {
    console.error("Get breach reports error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { title, description, severity, affectedUsersCount } = await req.json();
    
    if (!title || !description || !severity) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const adminResult = await requireAdmin(req);
    if ("response" in adminResult) return adminResult.response;
    const { userId } = adminResult.principal;

    const { data: report, error } = await supabase
      .from("breach_reports")
      .insert({
        title,
        description,
        severity,
        affected_users_count: affectedUsersCount || 0,
        reported_by: userId,
      })
      .select("id")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, reportId: report.id });
    
  } catch (error) {
    console.error("Create breach report error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { reportId, status, resolutionNotes } = await req.json();
    
    if (!reportId || !status) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const adminResult = await requireAdmin(req);
    if ("response" in adminResult) return adminResult.response;
    const { userId } = adminResult.principal;

    const updates: any = { status };
    if (status === "resolved") {
      updates.resolved_at = new Date().toISOString();
      updates.resolved_by = userId;
    }
    if (resolutionNotes) {
      updates.resolution_notes = resolutionNotes;
    }
    
    const { error } = await supabase
      .from("breach_reports")
      .update(updates)
      .eq("id", reportId);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Update breach report error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}