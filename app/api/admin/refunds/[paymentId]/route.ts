import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../../app/lib/admin-server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ paymentId: string }> },
) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { paymentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const action = body && typeof body === "object" && "action" in body
    ? body.action
    : null;
  if (action !== "approve" && action !== "reject" && action !== "mark_paid") {
    return NextResponse.json({ error: "Choose approve, reject, or mark_paid." }, { status: 400 });
  }

  const { data: payment, error: paymentError } = await result.supabase
    .from("payments")
    .select("id, status, refund_status")
    .eq("id", paymentId)
    .maybeSingle();
  if (paymentError) {
    console.error("Could not load refund payment:", paymentError.message);
    return NextResponse.json({ error: "Could not verify the payment." }, { status: 503 });
  }
  if (!payment || payment.status !== "completed") {
    return NextResponse.json({ error: "Only a completed payment can be reviewed." }, { status: 409 });
  }

  const now = new Date().toISOString();
  let update: {
    refund_status: string;
    refund_reviewed_by?: string;
    refund_reviewed_at?: string;
    refund_paid_at?: string;
    status?: string;
    refunded_at?: string;
  };
  if (action === "approve") {
    if (payment.refund_status !== "review_pending") {
      return NextResponse.json({ error: "This refund is no longer awaiting review." }, { status: 409 });
    }
    update = {
      refund_status: "approved",
      refund_reviewed_by: result.principal.userId,
      refund_reviewed_at: now,
    };
  } else if (action === "reject") {
    if (payment.refund_status !== "review_pending") {
      return NextResponse.json({ error: "This refund is no longer awaiting review." }, { status: 409 });
    }
    update = {
      refund_status: "rejected",
      refund_reviewed_by: result.principal.userId,
      refund_reviewed_at: now,
    };
  } else {
    if (payment.refund_status !== "approved") {
      return NextResponse.json({ error: "Approve the refund before recording that it was paid through the payment provider." }, { status: 409 });
    }
    update = {
      refund_status: "paid",
      refund_paid_at: now,
      status: "refunded",
      refunded_at: now,
    };
  }

  const expectedStatus = action === "mark_paid" ? "approved" : "review_pending";
  const { data: updated, error: updateError } = await result.supabase
    .from("payments")
    .update(update)
    .eq("id", paymentId)
    .eq("status", "completed")
    .eq("refund_status", expectedStatus)
    .select("id")
    .maybeSingle();
  if (updateError) {
    console.error("Could not update refund review state:", updateError.message);
    return NextResponse.json({ error: "Could not update refund review state." }, { status: 503 });
  }
  if (!updated) {
    return NextResponse.json({ error: "The payment changed during review. Refresh and try again." }, { status: 409 });
  }

  return NextResponse.json({ success: true, refundStatus: update.refund_status });
}
