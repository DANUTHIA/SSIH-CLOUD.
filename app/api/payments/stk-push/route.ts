import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { checkInMemoryRateLimit, rateLimitResponse } from "../../../../app/lib/rate-limit";
import {
  generateNairobiTimestamp,
  generatePassword,
  initiateStkPush,
  MPESA_SHORT_CODE,
  normalizePhone,
} from "../../../../app/lib/mpesa";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const callbackUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/callback`;

function assertPublicHttpsAppUrl(): void {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL is not configured.");
  }
  let parsed: URL;
  try {
    parsed = new URL(appUrl);
  } catch {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL is not a valid URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL must be a public HTTPS URL.");
  }
  if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL must not be localhost for Daraja tests.");
  }
}

export async function POST(req: NextRequest) {
  try {
    assertPublicHttpsAppUrl();
    const { datasetId, phoneNumber, accountReference } = await req.json();
    
    if (!datasetId || !phoneNumber) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Get current user (anon client only; forwards the bearer token)
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRateLimit = checkInMemoryRateLimit(`stk-push:user:${user.id}`, { limit: 5, windowMs: 10 * 60 * 1000 });
    if (!userRateLimit.allowed) return rateLimitResponse(userRateLimit.retryAfter!);

    // Server-only service-role client for all database operations
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      console.error("STK Push server misconfiguration: SUPABASE_SERVICE_ROLE_KEY is not set");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabaseService = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // Get buyer's organization from user_authorizations
    const { data: buyerAuth } = await supabaseService
      .from("user_authorizations")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("access_status", "approved")
      .eq("is_active", true)
      .maybeSingle();

    const buyerOrgId = buyerAuth?.organization_id ?? null;

    // Get dataset with pricing info
    const { data: dataset, error: datasetError } = await supabaseService
      .from("platform_datasets")
      .select("*")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    if (dataset.pricing_model === "subscription") {
      return NextResponse.json({
        error: "Organization subscriptions must be purchased through the subscription checkout.",
      }, { status: 400 });
    }

    // Check if dataset is free or user already has access
    if (dataset.pricing_model !== "fixed" || dataset.access_level === "open") {
      return NextResponse.json({ error: "Dataset is free or open access" }, { status: 400 });
    }
    
    // Check existing *active* grant (an expired grant must not block re-purchase)
    const now = new Date().toISOString();
    const { data: existingGrant } = await supabaseService
      .from("dataset_access_grants")
      .select("id")
      .eq("dataset_id", datasetId)
      .eq("grantee_id", user.id)
      .is("revoked_at", null)
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .maybeSingle();
    
    if (existingGrant) {
      return NextResponse.json({ error: "Already have access to this dataset" }, { status: 400 });
    }
    
    // Determine amount
    let amount: number;
    if (dataset.pricing_model === "fixed") {
      if (dataset.fixed_price_kes == null || dataset.fixed_price_kes <= 0) {
        return NextResponse.json({ error: "Dataset price not set" }, { status: 400 });
      }
      amount = dataset.fixed_price_kes;
    } else {
      return NextResponse.json({ error: "Invalid pricing model" }, { status: 400 });
    }
    
    // An unresolved charge must be recovered before another STK push can be created.
    const { data: unresolvedPayment, error: unresolvedPaymentError } = await supabaseService
      .from("payments")
      .select("id, status, mpesa_checkout_request_id")
      .eq("dataset_id", datasetId)
      .eq("payer_id", user.id)
      .in("status", ["pending", "flagged"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (unresolvedPaymentError) {
      console.error("Could not check for unresolved dataset payments:", unresolvedPaymentError.message);
      return NextResponse.json({ error: "Could not verify existing payment status. Please retry." }, { status: 500 });
    }

    if (unresolvedPayment) {
      return NextResponse.json({
        error: unresolvedPayment.status === "flagged"
          ? "This payment needs support review before another charge can be attempted."
          : "A payment is still being confirmed for this dataset.",
        paymentId: unresolvedPayment.id,
        checkoutRequestId: unresolvedPayment.mpesa_checkout_request_id,
        status: unresolvedPayment.status,
      }, { status: 409 });
    }

    const formattedPhone = normalizePhone(phoneNumber);
    if (!formattedPhone) {
      return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabaseService
      .from("payments")
      .insert({
        dataset_id: datasetId,
        payer_id: user.id,
        payer_organization_id: buyerOrgId,
        amount_kes: amount,
        pricing_model: dataset.pricing_model,
        status: "pending",
        metadata: { phone_number: phoneNumber, account_reference: accountReference || `DS-${datasetId.slice(0,8)}` },
      })
      .select("id")
      .single();
    
    if (paymentError) throw paymentError;
    
    // Initiate STK Push via shared helper (no duplicate auth logic)
    const timestamp = generateNairobiTimestamp();
    const password = generatePassword(timestamp);
    const stkPayload = {
      BusinessShortCode: MPESA_SHORT_CODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: formattedPhone,
      PartyB: MPESA_SHORT_CODE,
      PhoneNumber: formattedPhone,
      CallBackURL: callbackUrl,
      AccountReference: accountReference || `DS-${datasetId.slice(0,8)}`,
      TransactionDesc: `Payment for dataset: ${dataset.title}`,
    };
    
    const pushResp = await initiateStkPush(stkPayload);
    
    if (!pushResp.ok) {
      // Update payment as failed
      await supabaseService
        .from("payments")
        .update({ status: "failed", metadata: { ...pushResp.data, error: pushResp.data.errorMessage } })
        .eq("id", payment.id);
      return NextResponse.json({ error: pushResp.data.errorMessage || "STK Push failed" }, { status: 400 });
    }
    
    // Update payment with checkout request ID
    const { error: checkoutUpdateError } = await supabaseService
      .from("payments")
      .update({ mpesa_checkout_request_id: pushResp.data.CheckoutRequestID ?? null })
      .eq("id", payment.id);
    if (checkoutUpdateError) {
      console.error("Could not save STK checkout reference:", checkoutUpdateError.message);
      return NextResponse.json({
        error: "Payment request started, but its recovery reference could not be saved. Do not retry; contact support.",
        paymentId: payment.id,
      }, { status: 503 });
    }
    
    // Redacted terminal log: STK push sent, no phone number, only checkout ID suffix
    console.log("STK push sent:", { paymentId: payment.id, checkout: pushResp.data.CheckoutRequestID?.slice(-8) });
    
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      checkoutRequestId: pushResp.data.CheckoutRequestID,
      customerMessage: pushResp.data.CustomerMessage,
    });
    
  } catch (error) {
    const pgError = error as { code?: string } | undefined;
    if (pgError?.code === "23505") {
      return NextResponse.json({ error: "A payment with these details already exists" }, { status: 409 });
    }
    console.error("STK Push error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}