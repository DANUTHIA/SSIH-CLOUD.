import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { checkInMemoryRateLimit, rateLimitResponse } from "../../../../../app/lib/rate-limit";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Signed download links are valid for 1 hour
const SIGNED_URL_SECONDS = 3600;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const authHeader = req.headers.get("authorization");
    const anonSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    // Authenticate user
    const { data: { user }, error: userError } = await anonSupabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const downloadRateLimit = checkInMemoryRateLimit(`download:user:${user.id}`, { limit: 30, windowMs: 60 * 60 * 1000 });
    if (!downloadRateLimit.allowed) return rateLimitResponse(downloadRateLimit.retryAfter!);

    if (!supabaseServiceKey) {
      console.error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Load dataset
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", id)
      .single();

    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }

    const isOwner = dataset.owner_id === user.id;
    let hasAccess = isOwner || dataset.access_level === "open";

    if (!hasAccess && dataset.access_level === "restricted") {
      const now = new Date().toISOString();
      const { data: userAuth, error: userAuthError } = await supabase
        .from("user_authorizations")
        .select("account_category, category_verified, organization_id, access_status, is_active")
        .eq("user_id", user.id)
        .maybeSingle();
      if (userAuthError) {
        console.error("Could not verify dataset download account:", userAuthError.message);
        return NextResponse.json({ error: "Could not verify dataset access." }, { status: 503 });
      }
      if (!userAuth || userAuth.access_status !== "approved" || !userAuth.is_active) {
        return NextResponse.json({ error: "An active approved account is required to access this dataset." }, { status: 403 });
      }

      const freePolicy = (dataset.free_category_policy ?? {}) as Record<string, unknown>;
      const policyRequiresVerification = dataset.pricing_model === "free" && ((
        userAuth?.account_category === "student"
        && freePolicy.verified_students === true
      ) || (
        userAuth?.account_category === "researcher"
        && freePolicy.verified_researchers === true
      ));
      const categoryAllowed = !policyRequiresVerification || userAuth?.category_verified === true;

      const { data: grant, error: grantError } = await supabase
        .from("dataset_access_grants")
        .select("id, payment_id, revoked_at, expires_at, pending_owner_approval")
        .eq("dataset_id", id)
        .eq("grantee_id", user.id)
        .is("revoked_at", null)
        .eq("pending_owner_approval", false)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .maybeSingle();
      if (grantError) {
        console.error("Could not verify dataset access grant:", grantError.message);
        return NextResponse.json({ error: "Could not verify dataset access." }, { status: 503 });
      }

      let grantValid = Boolean(grant && categoryAllowed);
      if (grantValid && grant?.payment_id) {
        const { data: payment, error: paymentError } = await supabase
          .from("payments")
          .select("status, refund_status")
          .eq("id", grant.payment_id)
          .maybeSingle();
        if (paymentError) {
          console.error("Could not verify grant payment:", paymentError.message);
          return NextResponse.json({ error: "Could not verify dataset payment." }, { status: 503 });
        }
        grantValid = payment?.status === "completed"
          && payment.refund_status !== "review_pending"
          && payment.refund_status !== "approved"
          && payment.refund_status !== "rejected"
          && payment.refund_status !== "paid";
      } else if (grantValid && dataset.pricing_model === "fixed") {
        grantValid = false;
      }
      let subscriptionValid = false;
      if (
        dataset.pricing_model === "subscription"
        && dataset.owner_organization_id
        && userAuth?.account_category === "organization"
        && userAuth.access_status === "approved"
        && userAuth.is_active
        && userAuth.organization_id
      ) {
        const { data: subscription, error: subscriptionError } = await supabase
          .from("organization_subscriptions")
          .select("tier_id")
          .eq("subscriber_org_id", userAuth.organization_id)
          .eq("provider_org_id", dataset.owner_organization_id)
          .eq("status", "active")
          .gt("current_period_end", now)
          .maybeSingle();
        if (subscriptionError) {
          console.error("Could not verify organization subscription:", subscriptionError.message);
          return NextResponse.json({ error: "Could not verify subscription access." }, { status: 503 });
        }
        const tierRank = (tier: string | null): number => {
          if (tier === "small") return 1;
          if (tier === "medium") return 2;
          if (tier === "large") return 3;
          return 0;
        };
        subscriptionValid = Boolean(
          subscription
          && tierRank(subscription.tier_id) > 0
          && tierRank(subscription.tier_id) >= tierRank(dataset.subscription_tier),
        );
      }
      hasAccess = dataset.pricing_model === "subscription"
        ? subscriptionValid && (grantValid || dataset.approval_mode === "automatic")
        : grantValid;

      if (!hasAccess) {
        return new NextResponse("You do not have an active access grant or subscription for this dataset.", {
          status: 403,
          headers: { "Content-Type": "text/plain" },
        });
      }
    }

    // Return signed URL (1 hour)
    const { data, error } = await supabase.storage
      .from("spatial-uploads")
      .createSignedUrl(dataset.storage_path, SIGNED_URL_SECONDS);

    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: "Could not prepare download link" }, { status: 500 });
    }

    return NextResponse.json({ downloadUrl: data.signedUrl });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
