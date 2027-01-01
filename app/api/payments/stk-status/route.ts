import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { queryStkStatus, normalizePhone, MpesaError } from "../../../../app/lib/mpesa";
import { completePaymentAndCreateGrant, type PaymentRecord } from "../../../../app/lib/payment-grant";

const DARAJA_VALIDITY_MS = 24 * 60 * 60 * 1000;

function supportReference(paymentId: string): string {
  return `PAY-${paymentId.slice(-8).toUpperCase()}`;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anonSupabase = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: authHeader || "" } },
    });
    const { data: { user }, error: userError } = await anonSupabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const body = await req.json();
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId : null;
    const checkoutRequestId = typeof body?.checkoutRequestId === "string" ? body.checkoutRequestId : null;
    if (!paymentId && !checkoutRequestId) {
      return NextResponse.json({ error: "Missing payment reference" }, { status: 400 });
    }

    let paymentQuery = supabase
      .from("payments")
      .select("*")
      .eq("payer_id", user.id);
    paymentQuery = paymentId
      ? paymentQuery.eq("id", paymentId)
      : paymentQuery.eq("mpesa_checkout_request_id", checkoutRequestId);
    const { data: payment, error: paymentError } = await paymentQuery.maybeSingle();
    if (paymentError || !payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const reference = supportReference(payment.id);
    const completedResponse = async (record: PaymentRecord) => {
      if (record.status === "refunded" || record.refund_status === "paid") {
        return NextResponse.json({ status: "refunded", supportReference: reference });
      }
      if (record.refund_status === "review_pending" || record.refund_status === "approved" || record.refund_status === "rejected") {
        return NextResponse.json({
          status: "needs_review",
          supportReference: reference,
          ownerDenied: record.metadata?.owner_denied_refund_review === true,
          refundStatus: record.refund_status,
        });
      }
      const completion = await completePaymentAndCreateGrant(supabase, record);
      if (!completion.ok) {
        return NextResponse.json({ status: "error", error: completion.paymentError ?? completion.grantError }, { status: 500 });
      }
      const { data: dataset, error: datasetError } = await supabase
        .from("platform_datasets")
        .select("approval_mode")
        .eq("id", record.dataset_id)
        .maybeSingle();
      if (datasetError || !dataset) {
        return NextResponse.json({ error: "Could not load dataset approval settings" }, { status: 500 });
      }
      return NextResponse.json({
        status: "completed",
        pendingOwnerApproval: dataset.approval_mode !== "automatic",
      });
    };
    const latestPaymentResponse = async () => {
      const { data: latestPayment, error } = await supabase
        .from("payments")
        .select("*")
        .eq("id", payment.id)
        .eq("payer_id", user.id)
        .maybeSingle();
      if (error || !latestPayment) {
        return NextResponse.json({ error: "Could not reload payment status" }, { status: 500 });
      }
      if (latestPayment.status === "refunded" || latestPayment.refund_status === "paid") {
        return NextResponse.json({ status: "refunded", supportReference: reference });
      }
      if (latestPayment.refund_status === "review_pending" || latestPayment.refund_status === "approved" || latestPayment.refund_status === "rejected") {
        return NextResponse.json({
          status: "needs_review",
          supportReference: reference,
          ownerDenied: latestPayment.metadata?.owner_denied_refund_review === true,
          refundStatus: latestPayment.refund_status,
        });
      }
      if (latestPayment.status === "completed") return await completedResponse(latestPayment as PaymentRecord);
      if (latestPayment.status === "flagged") {
        return NextResponse.json({
          status: "needs_review",
          supportReference: reference,
          ownerDenied: latestPayment.metadata?.owner_denied_refund_review === true,
        });
      }
      if (latestPayment.status === "failed" || latestPayment.status === "timeout") {
        return NextResponse.json({
          status: "failed",
          resultCode: latestPayment.mpesa_result_code,
          resultDesc: latestPayment.mpesa_result_desc,
        });
      }
      return NextResponse.json({ status: "polling_retry", retryable: true });
    };

    if (payment.status === "flagged") {
      return NextResponse.json({
        status: "needs_review",
        supportReference: reference,
        ownerDenied: payment.metadata?.owner_denied_refund_review === true,
      });
    }
    if (payment.status === "failed" || payment.status === "timeout") {
      return NextResponse.json({
        status: "failed",
        resultCode: payment.mpesa_result_code,
        resultDesc: payment.mpesa_result_desc,
      });
    }
    if (payment.status !== "pending" && payment.status !== "completed") {
      return NextResponse.json({ status: "needs_review", supportReference: reference });
    }

    if (payment.status === "completed") {
      return await completedResponse(payment as PaymentRecord);
    }

    const createdAt = new Date(payment.created_at).getTime();
    const isStale = !Number.isFinite(createdAt) || Date.now() - createdAt >= DARAJA_VALIDITY_MS;
    const markForReview = async (reason: string) => {
      const { data: flaggedPayment, error } = await supabase
        .from("payments")
        .update({
          status: "flagged",
          mpesa_result_desc: reason,
          metadata: { ...(payment.metadata ?? {}), recovery_status: "needs_review", recovery_checked_at: new Date().toISOString() },
        })
        .eq("id", payment.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (error) {
        console.error("Could not flag unresolved payment for review:", error.message);
        return NextResponse.json({ error: "Could not save payment review state" }, { status: 500 });
      }
      if (!flaggedPayment) return await latestPaymentResponse();
      return NextResponse.json({ status: "needs_review", supportReference: reference });
    };

    if (!payment.mpesa_checkout_request_id) {
      if (isStale) return await markForReview("No Daraja checkout reference was saved before payment confirmation expired.");
      return NextResponse.json({ status: "polling_retry", retryable: true });
    }

    const result = await queryStkStatus(payment.mpesa_checkout_request_id);
    const resultCode = Number(result.ResultCode);
    if (!Number.isFinite(resultCode)) {
      if (isStale) return await markForReview("Daraja returned no final result for this payment.");
      return NextResponse.json({ status: "polling_retry", retryable: true });
    }

    if (resultCode !== 0) {
      const resultDesc = result.ResultDesc ?? "M-Pesa did not complete the payment.";
      const { data: failedPayment, error } = await supabase
        .from("payments")
        .update({
          status: "failed",
          mpesa_result_code: String(resultCode),
          mpesa_result_desc: resultDesc,
          metadata: { ...(payment.metadata ?? {}), failure_reason: resultDesc },
        })
        .eq("id", payment.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (error) {
        console.error("Could not save Daraja payment failure:", error.message);
        return NextResponse.json({ error: "Could not save payment result" }, { status: 500 });
      }
      if (!failedPayment) return await latestPaymentResponse();
      return NextResponse.json({ status: "failed", resultCode: String(resultCode), resultDesc });
    }

    const items = result.CallbackMetadata?.Item ?? [];
    const receiptNumber = items.find((item) => item.Name === "MpesaReceiptNumber")?.Value ?? null;
    const transactionDate = items.find((item) => item.Name === "TransactionDate")?.Value ?? null;
    const amount = items.find((item) => item.Name === "Amount")?.Value ?? null;
    const phoneNumber = items.find((item) => item.Name === "PhoneNumber")?.Value ?? null;

    if (amount != null && Number(amount) !== Number(payment.amount_kes)) {
      return await markForReview("Daraja confirmed payment but its amount could not be verified.");
    }
    if (phoneNumber != null) {
      const expectedPhone = normalizePhone(String(payment.metadata?.phone_number ?? ""));
      const confirmedPhone = normalizePhone(String(phoneNumber));
      if (!expectedPhone || !confirmedPhone || expectedPhone !== confirmedPhone) {
        return await markForReview("Daraja confirmed payment but its payer phone could not be verified.");
      }
    }

    const completion = await completePaymentAndCreateGrant(supabase, payment as PaymentRecord, {
      receiptNumber: receiptNumber == null ? null : String(receiptNumber),
      transactionDate: transactionDate == null ? null : String(transactionDate),
      amount: amount == null ? null : String(amount),
      phoneNumber: phoneNumber == null ? null : String(phoneNumber),
      resultCode: String(resultCode),
      resultDesc: result.ResultDesc ?? null,
    });
    if (!completion.ok) {
      return NextResponse.json({ status: "error", error: completion.paymentError ?? completion.grantError }, { status: 500 });
    }

    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("approval_mode")
      .eq("id", payment.dataset_id)
      .maybeSingle();
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Could not load dataset approval settings" }, { status: 500 });
    }

    console.log(`Payment recovered: ${payment.id}; pendingOwnerApproval: ${dataset.approval_mode !== "automatic"}`);
    return NextResponse.json({
      status: "completed",
      pendingOwnerApproval: dataset.approval_mode !== "automatic",
    });
  } catch (error) {
    if (error instanceof MpesaError) {
      console.warn(`STK status transient M-Pesa failure (${error.kind}): ${error.message}`);
      return NextResponse.json({
        status: "polling_retry",
        retryable: true,
        message: "Payment confirmation is temporarily unavailable. Retrying.",
      });
    }
    console.error("STK status query error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
