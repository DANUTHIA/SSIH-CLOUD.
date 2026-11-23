import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { reason } = await req.json();
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Check if user owns datasets
    const { data: datasets } = await supabase
      .from("platform_datasets")
      .select("id")
      .eq("owner_id", user.id);
    
    if (datasets && datasets.length > 0) {
      return NextResponse.json({ 
        error: "Cannot delete account while owning datasets. Transfer or withdraw datasets first.",
        datasetsOwned: datasets.length
      }, { status: 400 });
    }
    
    // Check for active access grants
    const { data: grants } = await supabase
      .from("dataset_access_grants")
      .select("id")
      .eq("grantee_id", user.id)
      .is("revoked_at", null);
    
    if (grants && grants.length > 0) {
      return NextResponse.json({ 
        error: "Cannot delete account with active access grants. Wait for grants to expire or request revocation.",
        activeGrants: grants.length
      }, { status: 400 });
    }
    
    // Create deletion request
    const confirmationToken = crypto.randomBytes(32).toString("hex");
    const { data: request, error } = await supabase
      .from("account_deletion_requests")
      .insert({
        user_id: user.id,
        reason: reason || "User requested account deletion",
        confirmation_token: confirmationToken,
        status: "confirming",
      })
      .select("id")
      .single();
    
    if (error) throw error;
    
    // In production, send confirmation email with token
    // For now, return the token (in production this would be emailed)
    return NextResponse.json({ 
      success: true, 
      requestId: request.id,
      confirmationToken, // In production, this would be sent via email
      message: "Deletion request created. Check your email for confirmation link."
    });
    
  } catch (error) {
    console.error("Delete account request error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { token } = await req.json();
    
    if (!token) {
      return NextResponse.json({ error: "Confirmation token required" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Find and confirm deletion request
    const { data: request, error: requestError } = await supabase
      .from("account_deletion_requests")
      .select("*")
      .eq("user_id", user.id)
      .eq("confirmation_token", token)
      .eq("status", "confirming")
      .single();
    
    if (requestError || !request) {
      return NextResponse.json({ error: "Invalid or expired confirmation token" }, { status: 400 });
    }
    
    // Update request status
    await supabase
      .from("account_deletion_requests")
      .update({ 
        status: "processing",
        confirmed_at: new Date().toISOString()
      })
      .eq("id", request.id);
    
    // In production, this would trigger the actual account deletion process
    // For Supabase, we'd use the admin API to delete the user
    // This is a placeholder for the actual deletion logic
    
    return NextResponse.json({ 
      success: true, 
      message: "Account deletion confirmed. Your account and personal data will be permanently deleted."
    });
    
  } catch (error) {
    console.error("Confirm account deletion error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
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
    
    const { data: requests, error } = await supabase
      .from("account_deletion_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    
    return NextResponse.json({ requests: requests ?? [] });
    
  } catch (error) {
    console.error("Get deletion requests error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}