import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { checkInMemoryRateLimit, rateLimitResponse } from "@/app/lib/rate-limit";
import {
  generateNairobiTimestamp,
  generatePassword,
  getMpesaCallbackUrl,
  initiateStkPush,
  MPESA_SHORT_CODE,
  normalizePhone,
} from "@/app/lib/mpesa";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const tierRank = (tier: string | null | undefined): number => {
  if (tier === "small") return 1;
  if (tier === "medium") return 2;
  if (tier === "large") return 3;
  return 0;
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const datasetId = typeof body?.datasetId === "string" ? body.datasetId : null;
    const phoneNumber = typeof body?.phoneNumber === "string" ? body.phoneNumber : null;
    if (!datasetId || !phoneNumber) {
      return NextResponse.json({ error: "Dataset and phone number are required." }, { status: 400 });
    }

    const callbackUrl = getMpesaCallbackUrl();
    const authHeader = req.headers.get("authorization");
    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });
    const { data: { user }, error: userError } = await anon.auth.getUser();
    if (userError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rateLimit = checkInMemoryRateLimit(`subscription-stk:user:${user.id}`, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfter!);

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      console.error("Subscription checkout server misconfiguration: service role key is missing.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const { data: buyerAuth, error: buyerAuthError } = await supabase
      .from("user_authorizations")
      .select("organization_id, account_category, org_role, access_status, is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    if (buyerAuthError) {
      console.error("Subscription buyer authorization lookup failed:", buyerAuthError.message);
      return NextResponse.json({ error: "Could not verify organization authorization." }, { status: 503 });
    }
    if (
      !buyerAuth?.organization_id
      || buyerAuth.account_category !== "organization"
      || buyerAuth.access_status !== "approved"
      || !buyerAuth.is_active
      || !["admin", "uploader"].includes(buyerAuth.org_role ?? "")
    ) {
      return NextResponse.json({ error: "Only an active Organization/NGO account admin can purchase a subscription." }, { status: 403 });
    }

    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, owner_id, owner_organization_id, access_level, pricing_model, subscription_tier, approval_mode, auto_approval_duration")
      .eq("id", datasetId)
      .maybeSingle();
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }
    if (
      dataset.access_level !== "restricted"
      || dataset.pricing_model !== "subscription"
      || !dataset.owner_organization_id
      || !tierRank(dataset.subscription_tier)
      || dataset.owner_organization_id === buyerAuth.organization_id
    ) {
      return NextResponse.json({ error: "This dataset does not have a valid organization subscription offer." }, { status: 400 });
    }

    const { data: currentSubscription, error: currentSubscriptionError } = await supabase
      .from("organization_subscriptions")
      .select("id, tier_id, status, current_period_end, last_payment_id")
      .eq("subscriber_org_id", buyerAuth.organization_id)
      .eq("provider_org_id", dataset.owner_organization_id)
      .maybeSingle();
    if (currentSubscriptionError) {
      console.error("Could not check the current subscription:", currentSubscriptionError.message);
      return NextResponse.json({ error: "Could not verify the current subscription." }, { status: 503 });
    }

    const subscriptionActive = currentSubscription?.status === "active"
      && new Date(currentSubscription.current_period_end) > new Date();
    if (subscriptionActive && tierRank(currentSubscription.tier_id) >= tierRank(dataset.subscription_tier)) {
      if (dataset.approval_mode !== "automatic") {
        const { data: existingGrant, error: existingGrantError } = await supabase
          .from("dataset_access_grants")
          .select("id, pending_owner_approval, revoked_at, expires_at, revocation_reason")
          .eq("dataset_id", dataset.id)
          .eq("grantee_id", user.id)
          .maybeSingle();
        if (existingGrantError) {
          console.error("Could not check the subscription access grant:", existingGrantError.message);
          return NextResponse.json({ error: "Could not verify dataset access." }, { status: 503 });
        }
        if (existingGrant?.revocation_reason?.startsWith("Paid access denied by dataset owner")) {
          return NextResponse.json({
            error: "The dataset owner denied access. The subscription payment is under refund review.",
            refundReview: true,
          }, { status: 409 });
        }
        if (!existingGrant || existingGrant.revoked_at || (existingGrant.expires_at && new Date(existingGrant.expires_at) <= new Date())) {
          const grantValues = {
            dataset_id: dataset.id,
            grantee_id: user.id,
            grantee_organization_id: buyerAuth.organization_id,
            payment_id: currentSubscription.last_payment_id,
            grant_type: "full",
            access_duration: dataset.auto_approval_duration ?? "90_days",
            expires_at: null,
            auto_granted: false,
            pending_owner_approval: true,
            free_category_policy_applied: false,
            owner_exception: false,
            revoked_at: null,
            revoked_by: null,
            revocation_reason: null,
          };
          const grantWrite = existingGrant
            ? await supabase.from("dataset_access_grants").update(grantValues).eq("id", existingGrant.id)
            : await supabase.from("dataset_access_grants").insert(grantValues);
          if (grantWrite.error) {
            console.error("Could not create pending subscription access grant:", grantWrite.error.message);
            return NextResponse.json({ error: "Could not request owner approval." }, { status: 503 });
          }
          return NextResponse.json({ covered: true, pendingOwnerApproval: true });
        }
        return NextResponse.json({
          covered: true,
          pendingOwnerApproval: existingGrant.pending_owner_approval,
        });
      }
      return NextResponse.json({ covered: true, pendingOwnerApproval: false });
    }

    const { data: tier, error: tierError } = await supabase
      .from("subscription_tiers")
      .select("id, price_kes_per_year")
      .eq("id", dataset.subscription_tier)
      .maybeSingle();
    if (tierError || !tier || !Number.isSafeInteger(tier.price_kes_per_year) || tier.price_kes_per_year <= 0) {
      console.error("Subscription tier price lookup failed:", tierError?.message ?? "Invalid tier price");
      return NextResponse.json({ error: "Subscription pricing is not configured." }, { status: 503 });
    }

    const { data: unresolvedPayment, error: unresolvedPaymentError } = await supabase
      .from("payments")
      .select("id, status, mpesa_checkout_request_id")
      .eq("dataset_id", dataset.id)
      .eq("payer_id", user.id)
      .in("status", ["pending", "flagged"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (unresolvedPaymentError) {
      console.error("Subscription checkout reservation lookup failed:", unresolvedPaymentError.message);
      return NextResponse.json({ error: "Could not verify existing payment status." }, { status: 503 });
    }
    if (unresolvedPayment) {
      return NextResponse.json({
        error: "A subscription payment is already being confirmed or reviewed.",
        paymentId: unresolvedPayment.id,
        checkoutRequestId: unresolvedPayment.mpesa_checkout_request_id,
        status: unresolvedPayment.status,
      }, { status: 409 });
    }

    const normalizedPhone = normalizePhone(phoneNumber);
    if (!normalizedPhone) return NextResponse.json({ error: "Enter a valid Kenyan phone number." }, { status: 400 });

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        dataset_id: dataset.id,
        payer_id: user.id,
        payer_organization_id: buyerAuth.organization_id,
        amount_kes: tier.price_kes_per_year,
        pricing_model: "subscription",
        status: "pending",
        metadata: {
          payment_kind: "subscription",
          phone_number: phoneNumber,
          subscriber_org_id: buyerAuth.organization_id,
          provider_org_id: dataset.owner_organization_id,
          subscription_tier: tier.id,
          billing_cycle: "yearly",
        },
      })
      .select("id")
      .single();
    if (paymentError || !payment) {
      if (paymentError?.code === "23505") {
        return NextResponse.json({ error: "A payment is already being confirmed for this dataset." }, { status: 409 });
      }
      console.error("Could not create subscription payment:", paymentError?.message ?? "Payment row missing");
      return NextResponse.json({ error: "Could not create subscription payment." }, { status: 503 });
    }

    const timestamp = generateNairobiTimestamp();
    const pushResp = await initiateStkPush({
      BusinessShortCode: MPESA_SHORT_CODE,
      Password: generatePassword(timestamp),
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: tier.price_kes_per_year,
      PartyA: normalizedPhone,
      PartyB: MPESA_SHORT_CODE,
      PhoneNumber: normalizedPhone,
      CallBackURL: callbackUrl,
      AccountReference: `SUB-${dataset.owner_organization_id.slice(0, 8)}`,
      TransactionDesc: `Annual ${tier.id} organization subscription`,
    });
    if (!pushResp.ok) {
      const { error: failError } = await supabase
        .from("payments")
        .update({
          status: "failed",
          mpesa_result_desc: pushResp.data.errorMessage ?? "Subscription STK push failed.",
          metadata: { payment_kind: "subscription", failure_reason: pushResp.data.errorMessage },
        })
        .eq("id", payment.id)
        .eq("status", "pending");
      if (failError) console.error("Could not record subscription STK failure:", failError.message);
      return NextResponse.json({ error: pushResp.data.errorMessage || "Subscription STK push failed." }, { status: 400 });
    }

    const checkoutRequestId = pushResp.data.CheckoutRequestID ?? null;
    const { error: checkoutUpdateError } = await supabase
      .from("payments")
      .update({ mpesa_checkout_request_id: checkoutRequestId })
      .eq("id", payment.id)
      .eq("status", "pending");
    if (checkoutUpdateError) {
      console.error("Could not save subscription checkout reference:", checkoutUpdateError.message);
      return NextResponse.json({ error: "Subscription payment started but its recovery reference could not be saved." }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      checkoutRequestId,
      customerMessage: pushResp.data.CustomerMessage,
      amountKes: tier.price_kes_per_year,
      subscriptionTier: tier.id,
    });
  } catch (error) {
    console.error("Subscription checkout error:", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Internal server error",
    }, { status: error instanceof Error && error.message.includes("NEXT_PUBLIC_APP_URL") ? 503 : 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const subscriptionId = new URL(req.url).searchParams.get("id");
    if (!subscriptionId) {
      return NextResponse.json({ error: "Missing subscription ID." }, { status: 400 });
    }

    const authHeader = req.headers.get("authorization");
    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });
    const { data: { user }, error: userError } = await anon.auth.getUser();
    if (userError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const [{ data: subscription }, { data: userAuth }] = await Promise.all([
      supabase.from("organization_subscriptions").select("subscriber_org_id").eq("id", subscriptionId).maybeSingle(),
      supabase.from("user_authorizations").select("organization_id, org_role, access_status, is_active").eq("user_id", user.id).maybeSingle(),
    ]);
    if (!subscription) return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    if (
      !userAuth
      || userAuth.organization_id !== subscription.subscriber_org_id
      || userAuth.access_status !== "approved"
      || !userAuth.is_active
      || userAuth.org_role !== "admin"
    ) {
      return NextResponse.json({ error: "Only the subscriber organization admin can cancel renewal." }, { status: 403 });
    }

    const { error } = await supabase
      .from("organization_subscriptions")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", subscriptionId)
      .eq("subscriber_org_id", subscription.subscriber_org_id);
    if (error) {
      console.error("Subscription cancellation failed:", error.message);
      return NextResponse.json({ error: "Could not cancel subscription renewal." }, { status: 503 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Subscription cancellation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
