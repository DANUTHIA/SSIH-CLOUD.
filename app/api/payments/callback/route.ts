import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    // Redacted terminal log: never dump the full M-Pesa callback payload (may contain phone numbers).
    const summaryBody = body && typeof body === "object" ? Object.keys(body) : [];
    console.log("M-Pesa callback received: payload keys =", summaryBody.map((k) => String(k)));
    
    const stkCallback = body?.Body?.stkCallback ?? body?.stkCallback;
    if (!stkCallback) {
      console.error("M-Pesa callback: unrecognized payload shape", Object.keys(body ?? {}));
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
    
    const checkoutRequestId = stkCallback.CheckoutRequestID;
    const resultCode = stkCallback.ResultCode;
    const resultDesc = stkCallback.ResultDesc;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // Find payment record
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*")
      .eq("mpesa_checkout_request_id", checkoutRequestId)
      .single();
    
    if (paymentError || !payment) {
      console.error("Payment not found for checkout request:", checkoutRequestId);
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    // Idempotency: an already-completed payment must not re-create a grant
    if (payment.status === "completed") {
      console.log("Callback for already-completed payment:", payment.id, "checkout:", checkoutRequestId);
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    if (resultCode === 0) {
      // Payment successful
      const callbackMetadata = stkCallback.CallbackMetadata?.Item || [];
      const receiptNumber = callbackMetadata.find((item: any) => item.Name === "MpesaReceiptNumber")?.Value;
      const transactionDate = callbackMetadata.find((item: any) => item.Name === "TransactionDate")?.Value;
      const amount = callbackMetadata.find((item: any) => item.Name === "Amount")?.Value;
      const phoneNumber = callbackMetadata.find((item: any) => item.Name === "PhoneNumber")?.Value;

      // Hardening: verify callback amount and payer phone against the payment record
      const expectedAmount = Number(payment.amount_kes);
      const callbackAmount = Number(amount);
      const payerPhone = normalizePhone(String(payment.metadata?.phone_number ?? ""));
      const callbackPhone = normalizePhone(String(phoneNumber ?? ""));

      const amountMatches = Number.isFinite(callbackAmount) && callbackAmount === expectedAmount;
      const phoneMatches = Boolean(payerPhone) && Boolean(callbackPhone) && payerPhone === callbackPhone;

      if (!amountMatches || !phoneMatches) {
        console.error(
          "M-Pesa callback verification FAILED - payment flagged, no grant created:",
          JSON.stringify({
            paymentId: payment.id,
            checkoutRequestId,
            expectedAmount,
            callbackAmount,
            amountMatches,
            phoneMatches,
            resultDesc,
          }, null, 2),
        );
        const { error: flaggedError } = await supabase
          .from("payments")
          .update({
            status: "flagged",
            mpesa_result_code: resultCode.toString(),
            mpesa_result_desc: resultDesc,
            metadata: {
              ...payment.metadata,
              callback_flagged: true,
              callback_amount: amount,
              callback_phone: phoneNumber,
              expected_amount: expectedAmount,
              expected_phone: payerPhone,
              verification_error: "Amount or phone number mismatch",
            },
          })
          .eq("id", payment.id);
        if (flaggedError) {
          console.error("M-Pesa callback: failed to flag payment:", flaggedError);
        }
        return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
      }
      
      // Update payment as completed
      await supabase
        .from("payments")
        .update({
          status: "completed",
          mpesa_receipt_number: receiptNumber,
          mpesa_result_code: resultCode.toString(),
          mpesa_result_desc: resultDesc,
          completed_at: new Date().toISOString(),
          metadata: {
            ...payment.metadata,
            mpesa_receipt_number: receiptNumber,
            transaction_date: transactionDate,
            amount,
            phone_number: phoneNumber,
          },
        })
        .eq("id", payment.id);
      
      // Create access grant
      await createAccessGrant(supabase, payment);
      
      // Check if dataset has automatic approval mode
      const { data: dataset } = await supabase
        .from("platform_datasets")
        .select("approval_mode, auto_approval_duration")
        .eq("id", payment.dataset_id)
        .single();
      
      if (dataset?.approval_mode === "automatic") {
        // Grant is already created above with auto_granted = true
        // Notify uploader
        await notifyUploader(supabase, payment, dataset);
      }
      
    } else {
      // Payment failed
      await supabase
        .from("payments")
        .update({
          status: "failed",
          mpesa_result_code: resultCode.toString(),
          mpesa_result_desc: resultDesc,
          metadata: { ...payment.metadata, failure_reason: resultDesc },
        })
        .eq("id", payment.id);
    }
    
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    
  } catch (error) {
    console.error("M-Pesa callback error:", error);
    // Always return success to M-Pesa to avoid retries
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
}

async function createAccessGrant(supabase: any, payment: any) {
  // Determine access duration
  let accessDuration = "90_days"; // default
  const { data: dataset } = await supabase
    .from("platform_datasets")
    .select("auto_approval_duration, access_level, pricing_model, free_category_policy, approval_mode")
    .eq("id", payment.dataset_id)
    .single();
  
  if (dataset?.auto_approval_duration) {
    accessDuration = dataset.auto_approval_duration;
  }
  
  // Calculate expiry
  let expiresAt: string | null = null;
  if (accessDuration !== "permanent") {
    const days = accessDuration === "30_days" ? 30 : accessDuration === "90_days" ? 90 : 365;
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }
  
  // Determine grant type (full vs preview_only)
  // For paid grants, always full
  const grantType = "full";
  
  // Check if free-category policy applies (this is a paid grant, so it's full anyway)
  // The free-category policy is handled in the request approval flow, not here
  
  const { data: grant, error } = await supabase
    .from("dataset_access_grants")
    .upsert(
      {
        dataset_id: payment.dataset_id,
        grantee_id: payment.payer_id,
        grantee_organization_id: payment.payer_organization_id,
        payment_id: payment.id,
        grant_type: grantType,
        access_duration: accessDuration,
        expires_at: expiresAt,
        auto_granted: dataset?.approval_mode === "automatic",
        pending_owner_approval: dataset?.approval_mode !== "automatic",
        free_category_policy_applied: false,
        owner_exception: false,
        revoked_at: null,
        revoked_by: null,
        revocation_reason: null,
      },
      { onConflict: "dataset_id, grantee_id" },
    )
    .select("id")
    .single();
  
  if (error) {
    console.error("Failed to create access grant:", error);
  }
  
  return grant;
}

async function notifyUploader(supabase: any, payment: any, dataset: any) {
  // In production, would send notification via notification system
  // For now, just log
  console.log(`Auto-grant created for payment ${payment.id} on dataset ${dataset.id}`);
}

function normalizePhone(phone: string): string | null {
  const cleaned = phone.replace(/\D/g, "");
  if (!cleaned) return null;
  let normalized = cleaned.startsWith("0") ? "254" + cleaned.slice(1) : cleaned;
  if (normalized.startsWith("7") || normalized.startsWith("1")) normalized = "254" + normalized;
  if (!normalized.startsWith("254")) normalized = "254" + normalized;
  return /^254[71]\d{8}$/.test(normalized) ? normalized : null;
}