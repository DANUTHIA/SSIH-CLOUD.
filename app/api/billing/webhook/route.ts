import { NextResponse, type NextRequest } from "next/server";
import { handleStripeWebhook } from "../../../../features/billing/stripeService";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const payload = await request.arrayBuffer();

  // We need to initialize Supabase with service role for webhook
  // For now, we'll use the anon key but in production use service_role
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(url, anonKey);

  const result = await handleStripeWebhook(Buffer.from(payload), signature, supabase);

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ received: true });
}