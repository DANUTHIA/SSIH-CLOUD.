import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import { createBillingPortalSession } from "../../../../features/billing/stripeService";

export async function POST(request: NextRequest) {
  const result = await requireVerifiedUser(request);
  if ("response" in result) return result.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const organizationId = body.organizationId as string;

  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required." }, { status: 400 });
  }

  // Verify user belongs to organization or is admin
  const { data: userAuth } = await result.supabase
    .from("user_authorizations")
    .select("organization_id, is_platform_admin")
    .eq("user_id", result.user.id)
    .maybeSingle();

  if (!userAuth?.is_platform_admin && userAuth?.organization_id !== organizationId) {
    return NextResponse.json({ error: "Not authorized for this organization." }, { status: 403 });
  }

  const { data: orgSub } = await result.supabase
    .from("organization_subscriptions")
    .select("stripe_customer_id")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (!orgSub?.stripe_customer_id) {
    return NextResponse.json({ error: "No Stripe customer found for this organization." }, { status: 404 });
  }

  const returnUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/org-dashboard/billing`;

  try {
    const session = await createBillingPortalSession(orgSub.stripe_customer_id, returnUrl);
    return NextResponse.json({ url: session.url });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to create billing portal session." }, { status: 503 });
  }
}