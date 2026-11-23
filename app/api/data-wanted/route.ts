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
    
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "open";
    const county = searchParams.get("county");
    const themeId = searchParams.get("themeId");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");
    
    let query = supabase
      .from("data_wanted_posts")
      .select(`
        *,
        theme:dataset_categories!theme_id(id, name),
        sub_theme:dataset_categories!sub_theme_id(id, name),
        answered_dataset:platform_datasets!answered_dataset_id(id, title, format)
      `)
      .eq("status", status)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (county) query = query.ilike("county", `%${county}%`);
    if (themeId) query = query.eq("theme_id", themeId);
    
    const { data, error } = await query;
    if (error) throw error;
    
    return NextResponse.json({ posts: data ?? [] });
    
  } catch (error) {
    console.error("Get Data Wanted posts error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { themeId, subThemeId, description, county, spatialExtent, timePeriodStart, timePeriodEnd, preferredFormats, purpose } = await req.json();
    
    if (!description || !purpose) {
      return NextResponse.json({ error: "Description and purpose are required" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Calculate expiry (90 days from now)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 90);
    
    const { data, error } = await supabase
      .from("data_wanted_posts")
      .insert({
        user_id: user.id,
        theme_id: themeId || null,
        sub_theme_id: subThemeId || null,
        description,
        county: county || null,
        spatial_extent: spatialExtent || null,
        time_period_start: timePeriodStart || null,
        time_period_end: timePeriodEnd || null,
        preferred_formats: preferredFormats || [],
        purpose,
        expires_at: expiresAt.toISOString(),
      })
      .select("*")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, post: data });
    
  } catch (error) {
    console.error("Create Data Wanted post error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}