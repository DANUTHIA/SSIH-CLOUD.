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
    
    // Get user's organization
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.organization_id) {
      return NextResponse.json({ templates: [] });
    }
    
    const { data: templates, error } = await supabase
      .from("metadata_templates")
      .select("*")
      .eq("organization_id", userAuth.organization_id)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    return NextResponse.json({ templates: templates ?? [] });
    
  } catch (error) {
    console.error("Get templates error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name, metadata } = await req.json();
    const authHeader = req.headers.get("authorization");
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.organization_id) {
      return NextResponse.json({ error: "User not part of an organization" }, { status: 400 });
    }
    
    const { data: template, error } = await supabase
      .from("metadata_templates")
      .insert({
        name,
        metadata,
        organization_id: userAuth.organization_id,
        created_by: user.id,
      })
      .select("id")
      .single();
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, templateId: template.id });
    
  } catch (error) {
    console.error("Create template error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const templateId = searchParams.get("id");
    
    if (!templateId) {
      return NextResponse.json({ error: "Missing template ID" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { error } = await supabase
      .from("metadata_templates")
      .delete()
      .eq("id", templateId)
      .eq("created_by", user.id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Delete template error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}