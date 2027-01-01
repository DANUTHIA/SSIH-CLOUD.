import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function getGrantExpiry(duration: string | null | undefined): string | null {
  if (!duration || duration === "permanent") return null;
  const days = duration === "30_days" ? 30 : duration === "90_days" ? 90 : 365;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const authHeader = request.headers.get("authorization");
    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });
    const { data: { user }, error: authError } = await anon.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      console.error("Free access grant server configuration is incomplete.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const [{ data: dataset, error: datasetError }, { data: userAuth, error: userAuthError }] = await Promise.all([
      supabase
        .from("platform_datasets")
        .select("id, owner_id, access_level, pricing_model, approval_mode, auto_approval_duration, free_category_policy")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("user_authorizations")
        .select("account_category, category_verified, organization_id, access_status, is_active")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    if (datasetError || !dataset) return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    if (userAuthError || !userAuth || userAuth.access_status !== "approved" || !userAuth.is_active) {
      return NextResponse.json({ error: "An active approved account is required." }, { status: 403 });
    }
    if (
      dataset.access_level !== "restricted"
      || dataset.pricing_model !== "free"
      || dataset.approval_mode !== "automatic"
      || dataset.owner_id === user.id
    ) {
      return NextResponse.json({ error: "This dataset does not offer automatic free access." }, { status: 400 });
    }

    const freePolicy = (dataset.free_category_policy ?? {}) as Record<string, unknown>;
    const policyRequiresVerification = (
      userAuth.account_category === "student"
      && freePolicy.verified_students === true
    ) || (
      userAuth.account_category === "researcher"
      && freePolicy.verified_researchers === true
    );
    if (policyRequiresVerification && !userAuth.category_verified) {
      return NextResponse.json({
        error: "This dataset's free-category policy requires verified account status.",
      }, { status: 403 });
    }

    const { data: existingGrant, error: existingGrantError } = await supabase
      .from("dataset_access_grants")
      .select("id, revoked_at, expires_at, pending_owner_approval, revocation_reason")
      .eq("dataset_id", id)
      .eq("grantee_id", user.id)
      .maybeSingle();
    if (existingGrantError) {
      console.error("Could not check existing free access grant:", existingGrantError.message);
      return NextResponse.json({ error: "Could not verify existing access." }, { status: 503 });
    }

    if (
      existingGrant
      && existingGrant.revocation_reason?.startsWith("Paid access denied by dataset owner")
    ) {
      return NextResponse.json({
        error: "The dataset owner denied the paid access request. Its payment is under refund review.",
      }, { status: 409 });
    }
    if (
      existingGrant
      && !existingGrant.revoked_at
      && (!existingGrant.expires_at || new Date(existingGrant.expires_at) > new Date())
    ) {
      return NextResponse.json({
        success: true,
        pendingOwnerApproval: existingGrant.pending_owner_approval,
      });
    }

    const grantValues = {
      dataset_id: id,
      grantee_id: user.id,
      grantee_organization_id: userAuth.organization_id,
      payment_id: null,
      request_id: null,
      grant_type: "full",
      access_duration: dataset.auto_approval_duration ?? "90_days",
      expires_at: getGrantExpiry(dataset.auto_approval_duration),
      auto_granted: true,
      pending_owner_approval: false,
      free_category_policy_applied: policyRequiresVerification,
      owner_exception: false,
      revoked_at: null,
      revoked_by: null,
      revocation_reason: null,
    };
    const grantWrite = existingGrant
      ? await supabase.from("dataset_access_grants").update(grantValues).eq("id", existingGrant.id)
      : await supabase.from("dataset_access_grants").insert(grantValues);
    if (grantWrite.error) {
      console.error("Could not create automatic free access grant:", grantWrite.error.message);
      return NextResponse.json({ error: "Could not create free access grant." }, { status: 503 });
    }

    return NextResponse.json({ success: true, pendingOwnerApproval: false });
  } catch (error) {
    console.error("Automatic free access error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
