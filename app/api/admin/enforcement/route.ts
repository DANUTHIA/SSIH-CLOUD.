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
    const userId = searchParams.get("userId");
    const active = searchParams.get("active");
    
    let query = supabase
      .from("enforcement_actions")
      .select(`
        *,
        case:dispute_cases(case_number, title, type),
        target_user:user_authorizations!enforcement_actions_target_user_id_fkey(user_id, user_metadata->full_name)
      `)
      .order("created_at", { ascending: false });
    
    if (userId) query = query.eq("target_user_id", userId);
    if (active === "true") query = query.eq("is_active", true);
    if (active === "false") query = query.eq("is_active", false);
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    return NextResponse.json({ actions: data ?? [] });
    
  } catch (error) {
    console.error("Get enforcement actions error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { caseId, targetUserId, actionType, severity, description, endsAt } = await req.json();
    
    if (!caseId || !targetUserId || !actionType || !severity || !description) {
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
    
    // Check if user is admin
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("role")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth || !["admin", "super_admin"].includes(userAuth.role)) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    
    // Verify case exists
    const { data: disputeCase } = await supabase
      .from("dispute_cases")
      .select("id")
      .eq("id", caseId)
      .single();
    
    if (!disputeCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }
    
    // Verify target user exists
    const { data: targetUser } = await supabase
      .from("user_authorizations")
      .select("user_id")
      .eq("user_id", targetUserId)
      .single();
    
    if (!targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 });
    }
    
    const { data: action, error } = await supabase
      .from("enforcement_actions")
      .insert({
        case_id: caseId,
        target_user_id: targetUserId,
        action_type: actionType,
        severity,
        description,
        ends_at: endsAt || null,
        created_by: user.id,
      })
      .select("*")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, action });
    
  } catch (error) {
    console.error("Create enforcement action error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { actionId, isActive } = await req.json();
    
    if (!actionId || isActive === undefined) {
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
    
    const { error } = await supabase
      .from("enforcement_actions")
      .update({ is_active: isActive })
      .eq("id", actionId);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Update enforcement action error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}