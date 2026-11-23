import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string }> }
) {
  try {
    const { caseId } = await params;
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get case
    const { data: disputeCase, error } = await supabase
      .from("dispute_cases")
      .select("*")
      .eq("id", caseId)
      .single();
    
    if (error || !disputeCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }
    
    // Verify user is a party
    if (disputeCase.complainant_id !== user.id && disputeCase.respondent_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Get evidence
    const { data: evidence } = await supabase
      .from("case_evidence")
      .select("*")
      .eq("case_id", caseId)
      .order("submitted_at", { ascending: true });
    
    // Get enforcement actions
    const { data: enforcement } = await supabase
      .from("enforcement_actions")
      .select("*")
      .eq("case_id", caseId)
      .order("created_at", { ascending: false });
    
    return NextResponse.json({ 
      case: disputeCase, 
      evidence: evidence ?? [], 
      enforcement: enforcement ?? [] 
    });
    
  } catch (error) {
    console.error("Get dispute case error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string }> }
) {
  try {
    const { caseId } = await params;
    const { action, status, resolution, resolutionType, evidence } = await req.json();
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get case
    const { data: disputeCase, error: caseError } = await supabase
      .from("dispute_cases")
      .select("*")
      .eq("id", caseId)
      .single();
    
    if (caseError || !disputeCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }
    
    // Verify user is a party
    if (disputeCase.complainant_id !== user.id && disputeCase.respondent_id !== user.id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    if (action === "submit_evidence") {
      // Submit evidence
      if (!evidence) {
        return NextResponse.json({ error: "Evidence required" }, { status: 400 });
      }
      
      const { data: newEvidence, error } = await supabase
        .from("case_evidence")
        .insert({
          case_id: caseId,
          submitted_by: user.id,
          ...evidence,
        })
        .select("*")
        .single();
      
      if (error) throw error;
      
      return NextResponse.json({ success: true, evidence: newEvidence });
    }
    
    if (action === "resolve") {
      // Only admins can resolve cases
      const { data: userAuth } = await supabase
        .from("user_authorizations")
        .select("role")
        .eq("user_id", user.id)
        .single();
      
      if (!userAuth || !["admin", "super_admin"].includes(userAuth.role)) {
        return NextResponse.json({ error: "Admin access required to resolve cases" }, { status: 403 });
      }
      
      if (!status || !resolution || !resolutionType) {
        return NextResponse.json({ error: "Status, resolution, and resolutionType required" }, { status: 400 });
      }
      
      const { error } = await supabase
        .from("dispute_cases")
        .update({
          status,
          resolution,
          resolution_type: resolutionType,
          resolved_by: user.id,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", caseId);
      
      if (error) throw error;
      
      return NextResponse.json({ success: true });
    }
    
    if (action === "appeal") {
      // File an appeal
      if (disputeCase.appealed) {
        return NextResponse.json({ error: "Case already appealed" }, { status: 400 });
      }
      
      // Check if appeal deadline passed
      if (disputeCase.appeal_deadline && new Date(disputeCase.appeal_deadline) < new Date()) {
        return NextResponse.json({ error: "Appeal deadline has passed" }, { status: 400 });
      }
      
      const { error } = await supabase
        .from("dispute_cases")
        .update({
          appealed: true,
          appeal_submitted_at: new Date().toISOString(),
          status: "appealed",
        })
        .eq("id", caseId);
      
      if (error) throw error;
      
      return NextResponse.json({ success: true, message: "Appeal filed successfully" });
    }
    
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    
  } catch (error) {
    console.error("Update dispute case error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}