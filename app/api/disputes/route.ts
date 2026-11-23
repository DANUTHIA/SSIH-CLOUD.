import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function generateCaseNumber(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `DSP-${year}${month}-${random}`;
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
    
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const type = searchParams.get("type");
    
    let query = supabase
      .from("dispute_cases")
      .select("*")
      .or(`complainant_id.eq.${user.id},respondent_id.eq.${user.id}`)
      .order("created_at", { ascending: false });
    
    if (status) query = query.eq("status", status);
    if (type) query = query.eq("type", type);
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    return NextResponse.json({ cases: data ?? [] });
    
  } catch (error) {
    console.error("Get disputes error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { type, title, description, respondentId, datasetId, paymentId, accessGrantId, evidence } = await req.json();
    
    if (!type || !title || !description || !respondentId) {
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
    
    // Verify respondent exists
    const { data: respondent } = await supabase
      .from("user_authorizations")
      .select("user_id")
      .eq("user_id", respondentId)
      .single();
    
    if (!respondent) {
      return NextResponse.json({ error: "Respondent not found" }, { status: 404 });
    }
    
    const caseNumber = generateCaseNumber();
    
    const { data: disputeCase, error } = await supabase
      .from("dispute_cases")
      .insert({
        case_number: caseNumber,
        type,
        title,
        description,
        complainant_id: user.id,
        respondent_id: respondentId,
        dataset_id: datasetId || null,
        payment_id: paymentId || null,
        access_grant_id: accessGrantId || null,
        evidence: evidence || [],
      })
      .select("*")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, case: disputeCase });
    
  } catch (error) {
    console.error("Create dispute error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}