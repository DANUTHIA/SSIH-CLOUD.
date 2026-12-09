import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import { createSubscriptionForOrganization } from "../../../../features/billing/stripeService";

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
  const tierId = body.tierId as string;
  const billingCycle = body.billingCycle as "monthly" | "yearly";

  if (!organizationId || !tierId || !billingCycle) {
    return NextResponse.json({ error: "organizationId, tierId, and billingCycle are required." }, { status: 400 });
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

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const successUrl = `${baseUrl}/org-dashboard/billing?success=true&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${baseUrl}/org-dashboard/billing?canceled=true`;

  const result_sub = await createSubscriptionForOrganization(
    result.supabase,
    organizationId,
    tierId,
    billingCycle,
    successUrl,
    cancelUrl
  );

  if ("error" in result_sub) {
    return NextResponse.json({ error: result_sub.error }, { status: 400 });
  }

  return NextResponse.json({ url: result_sub.url });
}