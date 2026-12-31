import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { queryStkStatus, normalizePhone } from "../../../../app/lib/mpesa";
import { completePaymentAndCreateGrant, type PaymentRecord } from "../../../../app/lib/payment-grant";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

    // Authenticate user via bearer token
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
    const checkoutRequestId = body?.checkoutRequestId;
    if (!checkoutRequestId) {
      return NextResponse.json({ error: "Missing checkout request ID" }, { status: 400 });
    }

    // Find payment record for this user
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*")
      .eq("mpesa_checkout_request_id", checkoutRequestId)
      .eq("payer_id", user.id)
      .maybeSingle();

    if (paymentError || !payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    // Idempotency: an already-completed payment must not re-create a grant
    if (payment.status === "completed") {
      console.log(`STK status query for payment ${payment.id}: already completed (checkout ${checkoutRequestId.slice(-8)})`);
      return NextResponse.json({ status: "completed", alreadyCompleted: true });
    }

    // Query Daraja STK status
    const result = await queryStkStatus(checkoutRequestId);
    const resultCode = result.ResultCode;
    console.log(`STK status query result: checkout=${checkoutRequestId.slice(-8)} resultCode=${resultCode}`);

    // Verify amount / phone against the payment record
    const expectedAmount = Number(payment.amount_kes);
    const payerPhone = String(payment.metadata?.phone_number ?? "");
    const items = result.CallbackMetadata?.Item ?? [];
    const receiptNumber = items.find((i) => i.Name === "MpesaReceiptNumber")?.Value ?? null;
    const transactionDate = items.find((i) => i.Name === "TransactionDate")?.Value ?? null;
    const amount = items.find((i) => i.Name === "Amount")?.Value ?? null;
    const phoneNumber = items.find((i) => i.Name === "PhoneNumber")?.Value ?? null;

    const callbackAmount = amount == null ? NaN : Number(amount);
    const amountMatches = Number.isFinite(callbackAmount) && callbackAmount === expectedAmount;

    if (resultCode !== 0) {
      return NextResponse.json({ status: "pending_or_failed", resultCode, resultDesc: result.ResultDesc });
    }
    if (!amountMatches) {
      return NextResponse.json({ status: "verification_failed", reason: "amount_mismatch", resultCode });
    }
    const payerPhoneNorm = normalizePhone(payerPhone);
    const callbackPhoneNorm = normalizePhone(phoneNumber);
    const phoneMatches = Boolean(payerPhoneNorm) && Boolean(callbackPhoneNorm) && payerPhoneNorm === callbackPhoneNorm;
    if (!phoneMatches) {
      return NextResponse.json({ status: "verification_failed", reason: "phone_mismatch", resultCode });
    }

    // Verified success: idempotently complete payment + create grant
    const resultObj = await completePaymentAndCreateGrant(supabase, payment as PaymentRecord, {
      receiptNumber,
      transactionDate,
      amount: amount ? String(amount) : null,
      phoneNumber,
      resultCode: resultCode.toString(),
      resultDesc: result.ResultDesc ?? null,
    });

    if (!resultObj.ok) {
      return NextResponse.json({ status: "error", error: resultObj.paymentError ?? resultObj.grantError }, { status: 500 });
    }

    // Fetch dataset approval mode for response state
    const { data: dataset } = await supabase.from("platform_datasets").select("approval_mode").eq("id", payment.dataset_id).maybeSingle();
    const pendingOwnerApproval = dataset?.approval_mode !== "automatic";

    console.log(`Payment completed: ${payment.id}; grant created: ${Boolean(resultObj.grant)}; pendingOwnerApproval: ${pendingOwnerApproval}`);

    return NextResponse.json({
      status: "completed",
      grantCreated: true,
      pendingOwnerApproval,
    });
  } catch (error) {
    console.error("STK status query error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
