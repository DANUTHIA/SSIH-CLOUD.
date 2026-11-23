import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function generateApiKey(): { key: string; hash: string; prefix: string } {
  const rawKey = `ssih_${crypto.randomBytes(32).toString("hex")}`;
  const hash = crypto.createHash("sha256").update(rawKey).digest("hex");
  const prefix = rawKey.slice(0, 12); // ssih_xxxxxxxx
  return { key: rawKey, hash, prefix };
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
    
    // Get user's organisation
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id, org_role")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.organization_id) {
      return NextResponse.json({ error: "User not part of an organization" }, { status: 400 });
    }
    
    const { data, error } = await supabase
      .from("api_keys")
      .select("id, name, key_prefix, scopes, rate_limit_per_minute, rate_limit_per_day, status, last_used_at, expires_at, created_at")
      .eq("organisation_id", userAuth.organization_id)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    return NextResponse.json({ keys: data ?? [] });
    
  } catch (error) {
    console.error("Get API keys error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name, scopes, rateLimitPerMinute, rateLimitPerDay, expiresAt } = await req.json();
    
    if (!name) {
      return NextResponse.json({ error: "Missing required field: name" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get user's organisation and check admin role
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id, org_role")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.organization_id || userAuth.org_role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    
    // Generate API key
    const { key, hash, prefix } = generateApiKey();
    
    const { data, error } = await supabase
      .from("api_keys")
      .insert({
        organisation_id: userAuth.organization_id,
        name,
        key_hash: hash,
        key_prefix: prefix,
        scopes: scopes || ["search", "metadata", "download"],
        rate_limit_per_minute: rateLimitPerMinute || 60,
        rate_limit_per_day: rateLimitPerDay || 10000,
        expires_at: expiresAt || null,
        created_by: user.id,
      })
      .select("id, name, key_prefix, scopes, rate_limit_per_minute, rate_limit_per_day, status, expires_at, created_at")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ 
      success: true, 
      key: { ...data, key }, // Only time the full key is returned
      message: "API key created. Save this key securely - it cannot be shown again." 
    });
    
  } catch (error) {
    console.error("Create API key error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}