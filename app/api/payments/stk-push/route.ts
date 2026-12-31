import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { checkInMemoryRateLimit, rateLimitResponse } from "../../../../app/lib/rate-limit";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// M-Pesa configuration
const MPESA_CONFIG = {
  consumerKey: process.env.MPESA_CONSUMER_KEY!,
  consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
  shortCode: process.env.MPESA_SHORT_CODE!,
  passKey: process.env.MPESA_PASS_KEY!,
  callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/callback`,
  environment: process.env.MPESA_ENVIRONMENT || "sandbox", // "sandbox" or "production"
};

const MPESA_BASE_URL = MPESA_CONFIG.environment === "production"
  ? "https://api.safaricom.co.ke"
  : "https://sandbox.safaricom.co.ke";

async function getMpesaAccessToken(): Promise<string> {
  const auth = Buffer.from(`${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`).toString("base64");
  const response = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.errorMessage || "Failed to get M-Pesa access token");
  return data.access_token;
}

function generatePassword(timestamp: string): string {
  const str = `${MPESA_CONFIG.shortCode}${MPESA_CONFIG.passKey}${timestamp}`;
  return Buffer.from(str).toString("base64");
}

function generateNairobiTimestamp(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const value = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${value("year")}${value("month")}${value("day")}${value("hour")}${value("minute")}${value("second")}`;
}

function formatPhoneNumber(phone: string): string {
  // Convert to 254XXXXXXXXX format
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) cleaned = "254" + cleaned.slice(1);
  if (cleaned.startsWith("7") || cleaned.startsWith("1")) cleaned = "254" + cleaned;
  if (!cleaned.startsWith("254")) cleaned = "254" + cleaned;
  return cleaned;
}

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
    
    // Check if dataset is free or user already has access
    if (dataset.pricing_model === "free" || dataset.access_level === "open") {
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
    } else if (dataset.pricing_model === "subscription") {
      // Check if buyer's org has active subscription to provider (dataset owner)
      if (!buyerOrgId) {
        return NextResponse.json({ error: "Your organization is not verified. Contact support." }, { status: 403 });
      }
      const { data: subscription } = await supabaseService
        .from("organization_subscriptions")
        .select("id, status, current_period_end, tier")
        .eq("subscriber_org_id", buyerOrgId)
        .eq("provider_org_id", dataset.owner_organization)
        .eq("status", "active")
        .gte("current_period_end", new Date().toISOString())
        .maybeSingle();
      
      // Subscription tier gate: rank small=1 medium=2 large=3; fail closed null/unknown
      const tierRank = (tier: string | null): number => {
        if (tier === "small") return 1;
        if (tier === "medium") return 2;
        if (tier === "large") return 3;
        return 0;
      };
      const tierMet = Boolean(subscription && subscription.tier && dataset.subscription_tier && tierRank(subscription.tier) >= tierRank(dataset.subscription_tier));

      if (subscription && tierMet) {
        // Active subscription covering provider with sufficient tier - grant access without payment
        return NextResponse.json({ covered: true, message: "Subscription covers this dataset. Access granted." }, { status: 200 });
      }
      // No active subscription with sufficient tier - fall through to payment only if fixed price exists, else 403
      if (dataset.fixed_price_kes != null && dataset.fixed_price_kes > 0) {
        amount = dataset.fixed_price_kes;
      } else {
        return NextResponse.json({ error: "Subscription required. No fixed price available for this dataset." }, { status: 403 });
      }
    } else {
      return NextResponse.json({ error: "Invalid pricing model" }, { status: 400 });
    }
    
    // Expire stale pending payments (older than 5 minutes) for this dataset+payer
    const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const { data: stalePendingPayments } = await supabaseService
      .from("payments")
      .select("id, metadata")
      .eq("dataset_id", datasetId)
      .eq("payer_id", user.id)
      .eq("status", "pending")
      .lt("created_at", cutoff);
    for (const stalePayment of stalePendingPayments ?? []) {
      await supabaseService
        .from("payments")
        .update({
          status: "failed",
          mpesa_result_desc: "expired",
          metadata: { ...(stalePayment.metadata ?? {}), failure_reason: "expired" },
        })
        .eq("id", stalePayment.id);
    }

    // Duplicate pending payment guard: one pending payment per payer+dataset younger than 5 minutes
    const { data: pendingPayment } = await supabaseService
      .from("payments")
      .select("id, mpesa_checkout_request_id, created_at")
      .eq("dataset_id", datasetId)
      .eq("payer_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pendingPayment) {
      const createdAt = new Date(pendingPayment.created_at).getTime();
      if (Date.now() - createdAt < 5 * 60 * 1000) {
        return NextResponse.json({
          error: "A pending payment already exists for this dataset",
          paymentId: pendingPayment.id,
          checkoutRequestId: pendingPayment.mpesa_checkout_request_id,
        }, { status: 409 });
      }
    }

    // Create pending payment record
    const { data: payment, error: paymentError } = await supabaseService
      .from("payments")
      .insert({
        dataset_id: datasetId,
        payer_id: user.id,
        payer_organization_id: null, // Would get from user profile
        amount_kes: amount,
        pricing_model: dataset.pricing_model,
        status: "pending",
        metadata: { phone_number: phoneNumber, account_reference: accountReference || `DS-${datasetId.slice(0,8)}` },
      })
      .select("id")
      .single();
    
    if (paymentError) throw paymentError;
    
    // Initiate STK Push
    const accessToken = await getMpesaAccessToken();
    const timestamp = generateNairobiTimestamp();
    const password = generatePassword(timestamp);
    const formattedPhone = formatPhoneNumber(phoneNumber);
    
    const stkPayload = {
      BusinessShortCode: MPESA_CONFIG.shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: formattedPhone,
      PartyB: MPESA_CONFIG.shortCode,
      PhoneNumber: formattedPhone,
      CallBackURL: MPESA_CONFIG.callbackUrl,
      AccountReference: accountReference || `DS-${datasetId.slice(0,8)}`,
      TransactionDesc: `Payment for dataset: ${dataset.title}`,
    };
    
    const stkResponse = await fetch(`${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(stkPayload),
    });
    
    const stkData = await stkResponse.json();
    
    if (!stkResponse.ok) {
      // Update payment as failed
      await supabaseService
        .from("payments")
        .update({ status: "failed", metadata: { ...stkData, error: stkData.errorMessage } })
        .eq("id", payment.id);
      return NextResponse.json({ error: stkData.errorMessage || "STK Push failed" }, { status: 400 });
    }
    
    // Update payment with checkout request ID
    await supabaseService
      .from("payments")
      .update({ mpesa_checkout_request_id: stkData.CheckoutRequestID })
      .eq("id", payment.id);
    
    // Redacted terminal log: STK push sent, no phone number, only checkout ID suffix
    console.log("STK push sent:", { paymentId: payment.id, checkout: stkData.CheckoutRequestID?.slice(-8) });
    
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      checkoutRequestId: stkData.CheckoutRequestID,
      customerMessage: stkData.CustomerMessage,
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