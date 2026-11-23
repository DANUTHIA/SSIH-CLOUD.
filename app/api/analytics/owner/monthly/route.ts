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
    
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month"); // YYYY-MM format
    
    if (!month) {
      return NextResponse.json({ error: "Month parameter required (YYYY-MM)" }, { status: 400 });
    }
    
    const monthStart = new Date(`${month}-01`);
    const monthEnd = new Date(monthStart);
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    
    const { data, error } = await supabase
      .from("monthly_impact_summary")
      .select("*")
      .eq("owner_id", user.id)
      .eq("month", monthStart.toISOString())
      .single();
    
    if (error || !data) {
      return NextResponse.json({ error: "Impact summary not found" }, { status: 404 });
    }
    
    return NextResponse.json({ summary: data });
    
  } catch (error) {
    console.error("Get monthly impact error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}