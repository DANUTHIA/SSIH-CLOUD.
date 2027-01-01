import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  canManageDatasetAccess,
  loadUserOrganizationAuthorization,
} from "@/app/lib/dataset-access-authorization";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ grantId: string }> },
) {
  try {
    const { grantId } = await context.params;
    const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error("Paid grant approval is missing Supabase server configuration.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await anon.auth.getUser(accessToken);
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: grant, error: grantError } = await supabase
      .from("dataset_access_grants")
      .select("id, dataset_id, grantee_id, grantee_organization_id, payment_id, access_duration, pending_owner_approval, revoked_at")
      .eq("id", grantId)
      .maybeSingle();
    if (grantError) {
      console.error("Could not load paid access grant:", grantError.message);
      return NextResponse.json({ error: "Could not load access grant" }, { status: 503 });
    }
    if (!grant) return NextResponse.json({ error: "Grant not found." }, { status: 404 });
    if (!grant.payment_id) return NextResponse.json({ error: "This grant is not a paid access request." }, { status: 400 });

    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("owner_id, owner_organization_id, pricing_model, subscription_tier")
      .eq("id", grant.dataset_id)
      .maybeSingle();
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }
    if (dataset.pricing_model !== "fixed" && dataset.pricing_model !== "subscription") {
      return NextResponse.json({ error: "Paid grant approval is only valid for fixed-price or subscription datasets." }, { status: 409 });
    }
    const { authorization, error: authorizationError } = await loadUserOrganizationAuthorization(supabase, user.id);
    if (authorizationError) {
      console.error("Could not verify paid grant approver:", authorizationError.message);
      return NextResponse.json({ error: "Could not verify dataset ownership" }, { status: 503 });
    }
    if (!canManageDatasetAccess(user.id, dataset, authorization)) {
      return NextResponse.json({ error: "Only the dataset owner or its active organization admin/uploader can approve this grant." }, { status: 403 });
    }

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("status, refund_status, payer_organization_id")
      .eq("id", grant.payment_id)
      .maybeSingle();
    if (paymentError) {
      console.error("Could not verify paid grant payment:", paymentError.message);
      return NextResponse.json({ error: "Could not verify payment status" }, { status: 503 });
    }
    if (
      payment?.status !== "completed"
      || payment.refund_status === "review_pending"
      || payment.refund_status === "approved"
      || payment.refund_status === "rejected"
      || payment.refund_status === "paid"
    ) {
      return NextResponse.json({ error: "Only a completed payment can be approved." }, { status: 409 });
    }
    if (grant.revoked_at) {
      return NextResponse.json({ error: "This paid grant was denied or revoked and cannot be approved." }, { status: 409 });
    }
    if (!grant.pending_owner_approval) {
      return NextResponse.json({ success: true, alreadyApproved: true });
    }

    let subscriptionEnd: string | null = null;
    if (dataset.pricing_model === "subscription") {
      if (!dataset.owner_organization_id || !payment.payer_organization_id) {
        return NextResponse.json({ error: "The subscription buyer or provider organization is missing." }, { status: 409 });
      }
      const { data: subscription, error: subscriptionError } = await supabase
        .from("organization_subscriptions")
        .select("tier_id, current_period_end")
        .eq("subscriber_org_id", payment.payer_organization_id)
        .eq("provider_org_id", dataset.owner_organization_id)
        .eq("status", "active")
        .gt("current_period_end", new Date().toISOString())
        .maybeSingle();
      if (subscriptionError) {
        console.error("Could not verify subscription for grant approval:", subscriptionError.message);
        return NextResponse.json({ error: "Could not verify active subscription." }, { status: 503 });
      }
      const tierRank = (tier: string | null): number => {
        if (tier === "small") return 1;
        if (tier === "medium") return 2;
        if (tier === "large") return 3;
        return 0;
      };
      if (!subscription || tierRank(subscription.tier_id) < tierRank(dataset.subscription_tier)) {
        return NextResponse.json({ error: "The buyer's active subscription does not cover this dataset tier." }, { status: 409 });
      }
      subscriptionEnd = subscription.current_period_end;
    }

    const now = new Date();
    const durationDays = grant.access_duration === "30_days" ? 30
      : grant.access_duration === "90_days" ? 90
        : grant.access_duration === "1_year" ? 365
          : null;
    let expiresAt = durationDays === null
      ? null
      : new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();
    if (subscriptionEnd) {
      expiresAt = subscriptionEnd;
    }

    const { data: updatedGrant, error: updateError } = await supabase
      .from("dataset_access_grants")
      .update({
        pending_owner_approval: false,
        starts_at: now.toISOString(),
        expires_at: expiresAt,
      })
      .eq("id", grant.id)
      .eq("pending_owner_approval", true)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();
    if (updateError) {
      console.error("Failed to approve paid grant:", updateError.message);
      return NextResponse.json({ error: "Could not approve paid grant." }, { status: 500 });
    }
    if (!updatedGrant) {
      const { data: latestGrant, error: latestError } = await supabase
        .from("dataset_access_grants")
        .select("pending_owner_approval, revoked_at")
        .eq("id", grant.id)
        .maybeSingle();
      if (latestError) {
        return NextResponse.json({ error: "Could not verify the latest grant state." }, { status: 503 });
      }
      if (latestGrant && !latestGrant.revoked_at && !latestGrant.pending_owner_approval) {
        return NextResponse.json({ success: true, alreadyApproved: true });
      }
      return NextResponse.json({ error: "This grant is no longer awaiting approval." }, { status: 409 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Paid grant approval error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
