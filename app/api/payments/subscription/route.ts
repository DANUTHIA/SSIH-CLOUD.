import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { providerOrgId, tierId } = await req.json();
    
    if (!providerOrgId || !tierId) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get user's organization
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.organization_id) {
      return NextResponse.json({ error: "User not part of an organization" }, { status: 400 });
    }
    
    // Check if user is admin of their org
    if (!["admin", "manager"].includes(userAuth.role)) {
      return NextResponse.json({ error: "Only organization admins can manage subscriptions" }, { status: 403 });
    }
    
    // Get subscription tier
    const { data: tier, error: tierError } = await supabase
      .from("subscription_tiers")
      .select("*")
      .eq("id", tierId)
      .single();
    
    if (tierError || !tier) {
      return NextResponse.json({ error: "Invalid subscription tier" }, { status: 400 });
    }
    
    // Check if provider org exists
    const { data: providerOrg, error: providerError } = await supabase
      .from("organizations")
      .select("id")
      .eq("id", providerOrgId)
      .single();
    
    if (providerError || !providerOrg) {
      return NextResponse.json({ error: "Provider organization not found" }, { status: 404 });
    }
    
    // Check for existing subscription
    const { data: existing } = await supabase
      .from("organization_subscriptions")
      .select("id, status")
      .eq("subscriber_org_id", userAuth.organization_id)
      .eq("provider_org_id", providerOrgId)
      .maybeSingle();
    
    if (existing && existing.status === "active") {
      return NextResponse.json({ error: "Active subscription already exists" }, { status: 400 });
    }
    
    // Cancel existing if any
    if (existing) {
      await supabase
        .from("organization_subscriptions")
        .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
        .eq("id", existing.id);
    }
    
    // Create new subscription
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    
    const { data: subscription, error: subError } = await supabase
      .from("organization_subscriptions")
      .insert({
        subscriber_org_id: userAuth.organization_id,
        provider_org_id: providerOrgId,
        tier_id: tierId,
        status: "active",
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
      })
      .select("id")
      .single();
    
    if (subError) throw subError;
    
    return NextResponse.json({ success: true, subscriptionId: subscription.id });
    
  } catch (error) {
    console.error("Subscription creation error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const subscriptionId = searchParams.get("id");
    
    if (!subscriptionId) {
      return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Get current user
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get subscription
    const { data: subscription } = await supabase
      .from("organization_subscriptions")
      .select("subscriber_org_id")
      .eq("id", subscriptionId)
      .single();
    
    if (!subscription) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
    }
    
    // Verify user is admin of subscriber org
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .eq("organization_id", subscription.subscriber_org_id)
      .single();
    
    if (!userAuth || !["admin", "manager"].includes(userAuth.role)) {
      return NextResponse.json({ error: "Not authorized to cancel this subscription" }, { status: 403 });
    }
    
    // Cancel subscription
    await supabase
      .from("organization_subscriptions")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", subscriptionId);
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Subscription cancellation error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}