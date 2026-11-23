import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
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
    
    // Get the key to verify ownership
    const { data: key, error: keyError } = await supabase
      .from("api_keys")
      .select("organisation_id")
      .eq("id", id)
      .single();
    
    if (keyError || !key) {
      return NextResponse.json({ error: "API key not found" }, { status: 404 });
    }
    
    if (key.organisation_id !== userAuth.organization_id) {
      return NextResponse.json({ error: "Not authorized to revoke this key" }, { status: 403 });
    }
    
    // Revoke the key
    const { error } = await supabase
      .from("api_keys")
      .update({
        status: "revoked",
        revoked_at: new Date().toISOString(),
        revoked_by: user.id,
        revocation_reason: "Revoked by organization admin",
      })
      .eq("id", id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, message: "API key revoked" });
    
  } catch (error) {
    console.error("Revoke API key error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}