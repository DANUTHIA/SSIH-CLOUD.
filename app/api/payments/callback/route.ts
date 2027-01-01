import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { normalizePhone } from "@/app/lib/mpesa";
import { completePaymentAndCreateGrant, type PaymentRecord } from "@/app/lib/payment-grant";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

type CallbackItem = { Name: string; Value?: string | number };

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const stkCallback = body?.Body?.stkCallback ?? body?.stkCallback;
    if (!stkCallback) {
      console.error("M-Pesa callback: unrecognized payload shape");
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    const checkoutRequestId = stkCallback.CheckoutRequestID;
    if (typeof checkoutRequestId !== "string" || !checkoutRequestId) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*")
      .eq("mpesa_checkout_request_id", checkoutRequestId)
      .maybeSingle();

    if (paymentError || !payment) {
      console.error("M-Pesa callback payment lookup failed:", paymentError?.message ?? "Payment not found");
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    if (payment.status === "flagged" && payment.metadata?.owner_denied_refund_review === true) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    const resultCode = Number(stkCallback.ResultCode);
    if (resultCode === 0) {
      const items = (stkCallback.CallbackMetadata?.Item ?? []) as CallbackItem[];
      const receiptNumber = items.find((item) => item.Name === "MpesaReceiptNumber")?.Value;
      const transactionDate = items.find((item) => item.Name === "TransactionDate")?.Value;
      const amount = items.find((item) => item.Name === "Amount")?.Value;
      const phoneNumber = items.find((item) => item.Name === "PhoneNumber")?.Value;
      const expectedPhone = normalizePhone(String(payment.metadata?.phone_number ?? ""));
      const confirmedPhone = normalizePhone(String(phoneNumber ?? ""));

      if (
        amount == null
        || Number(amount) !== Number(payment.amount_kes)
        || !expectedPhone
        || !confirmedPhone
        || expectedPhone !== confirmedPhone
      ) {
        const { error } = await supabase
          .from("payments")
          .update({
            status: "flagged",
            mpesa_result_code: String(resultCode),
            mpesa_result_desc: "Daraja payment details could not be verified.",
            metadata: {
              ...(payment.metadata ?? {}),
              callback_flagged: true,
              callback_amount: amount ?? null,
              verification_error: "Amount or phone number mismatch",
            },
          })
          .eq("id", payment.id)
          .eq("status", "pending");
        if (error) console.error("M-Pesa callback verification flag failed:", error.message);
        return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
      }

      const completion = await completePaymentAndCreateGrant(supabase, payment as PaymentRecord, {
        receiptNumber: receiptNumber == null ? null : String(receiptNumber),
        transactionDate: transactionDate == null ? null : String(transactionDate),
        amount: String(amount),
        phoneNumber: String(phoneNumber),
        resultCode: String(resultCode),
        resultDesc: typeof stkCallback.ResultDesc === "string" ? stkCallback.ResultDesc : null,
      });
      if (!completion.ok) {
        console.error("M-Pesa callback completion failed:", completion.paymentError ?? completion.grantError);
      }
    } else if (Number.isFinite(resultCode) && payment.status === "pending") {
      const resultDesc = typeof stkCallback.ResultDesc === "string"
        ? stkCallback.ResultDesc
        : "M-Pesa did not complete the payment.";
      const { error } = await supabase
        .from("payments")
        .update({
          status: "failed",
          mpesa_result_code: String(resultCode),
          mpesa_result_desc: resultDesc,
          metadata: { ...(payment.metadata ?? {}), failure_reason: resultDesc },
        })
        .eq("id", payment.id)
        .eq("status", "pending");
      if (error) console.error("M-Pesa callback failure update failed:", error.message);
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    console.error("M-Pesa callback error:", error);
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
}
