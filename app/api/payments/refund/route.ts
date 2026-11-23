import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const { paymentId, reason } = await req.json();
    
    if (!paymentId || !reason) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get payment
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*")
      .eq("id", paymentId)
      .single();
    
    if (paymentError || !payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }
    
    // Check if user is the payer or dataset owner
    const { data: dataset } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", payment.dataset_id)
      .single();
    
    if (payment.payer_id !== user.id && dataset?.owner_id !== user.id) {
      return NextResponse.json({ error: "Not authorized to refund this payment" }, { status: 403 });
    }
    
    // Check if payment is completed and within 7 days
    if (payment.status !== "completed") {
      return NextResponse.json({ error: "Only completed payments can be refunded" }, { status: 400 });
    }
    
    const paymentDate = new Date(payment.completed_at);
    const daysSincePayment = (Date.now() - paymentDate.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSincePayment > 7) {
      return NextResponse.json({ error: "Refund period (7 days) has expired" }, { status: 400 });
    }
    
    // Update payment as refunded
    await supabase
      .from("payments")
      .update({
        status: "refunded",
        refunded_at: new Date().toISOString(),
        refund_reason: reason,
      })
      .eq("id", paymentId);
    
    // Revoke associated access grant
    await supabase
      .from("dataset_access_grants")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_by: user.id,
        revocation_reason: `Payment refunded: ${reason}`,
      })
      .eq("payment_id", paymentId);
    
    return NextResponse.json({ success: true });
    
  } catch (error) {
    console.error("Refund error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}