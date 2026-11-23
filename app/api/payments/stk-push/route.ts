import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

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

function formatPhoneNumber(phone: string): string {
  // Convert to 254XXXXXXXXX format
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) cleaned = "254" + cleaned.slice(1);
  if (cleaned.startsWith("7") || cleaned.startsWith("1")) cleaned = "254" + cleaned;
  if (!cleaned.startsWith("254")) cleaned = "254" + cleaned;
  return cleaned;
}

export async function POST(req: NextRequest) {
  try {
    const { datasetId, phoneNumber, accountReference } = await req.json();
    
    if (!datasetId || !phoneNumber) {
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
    
    // Get dataset with pricing info
    const { data: dataset, error: datasetError } = await supabase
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
    
    // Check existing grant
    const { data: existingGrant } = await supabase
      .from("dataset_access_grants")
      .select("id")
      .eq("dataset_id", datasetId)
      .eq("grantee_id", user.id)
      .is("revoked_at", null)
      .maybeSingle();
    
    if (existingGrant) {
      return NextResponse.json({ error: "Already have access to this dataset" }, { status: 400 });
    }
    
    // Determine amount
    let amount: number;
    if (dataset.pricing_model === "fixed") {
      if (!dataset.fixed_price_kes) {
        return NextResponse.json({ error: "Dataset price not set" }, { status: 400 });
      }
      amount = dataset.fixed_price_kes;
    } else if (dataset.pricing_model === "subscription") {
      // Check if user's org has active subscription to provider
      const { data: subscription } = await supabase
        .from("organization_subscriptions")
        .select("id, status")
        .eq("subscriber_org_id", dataset.owner_organization)
        .eq("provider_org_id", dataset.owner_organization)
        .eq("status", "active")
        .maybeSingle();
      
      if (subscription) {
        return NextResponse.json({ error: "Organization has active subscription" }, { status: 400 });
      }
      // For subscription, we'd create a subscription payment
      return NextResponse.json({ error: "Subscription payments not yet implemented" }, { status: 501 });
    } else {
      return NextResponse.json({ error: "Invalid pricing model" }, { status: 400 });
    }
    
    // Create pending payment record
    const { data: payment, error: paymentError } = await supabase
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
    const timestamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0];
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
      await supabase
        .from("payments")
        .update({ status: "failed", metadata: { ...stkData, error: stkData.errorMessage } })
        .eq("id", payment.id);
      return NextResponse.json({ error: stkData.errorMessage || "STK Push failed" }, { status: 400 });
    }
    
    // Update payment with checkout request ID
    await supabase
      .from("payments")
      .update({ mpesa_checkout_request_id: stkData.CheckoutRequestID })
      .eq("id", payment.id);
    
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      checkoutRequestId: stkData.CheckoutRequestID,
      customerMessage: stkData.CustomerMessage,
    });
    
  } catch (error) {
    console.error("STK Push error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}