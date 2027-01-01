import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  canManageDatasetAccess,
  loadUserOrganizationAuthorization,
} from "@/app/lib/dataset-access-authorization";

function grantExpiry(duration: string | null | undefined): string | null {
  if (!duration || duration === "permanent") return null;
  const days = duration === "30_days" ? 30 : duration === "90_days" ? 90 : 365;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const { requestId } = await context.params;
    const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error("Access request approval is missing Supabase server configuration.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await anon.auth.getUser(accessToken);
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: requestData, error: requestError } = await supabase
      .from("dataset_access_requests")
      .select("id, dataset_id, requester_id, status, platform_datasets(owner_id, owner_organization_id, access_level, pricing_model, approval_mode, auto_approval_duration, free_category_policy)")
      .eq("id", requestId)
      .maybeSingle();
    if (requestError || !requestData) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    const dataset = Array.isArray(requestData.platform_datasets)
      ? requestData.platform_datasets[0]
      : requestData.platform_datasets;
    const { authorization, error: authorizationError } = await loadUserOrganizationAuthorization(supabase, user.id);
    if (authorizationError) {
      console.error("Could not verify access request approver:", authorizationError.message);
      return NextResponse.json({ error: "Could not verify dataset ownership." }, { status: 503 });
    }
    if (!dataset || !canManageDatasetAccess(
      user.id,
      dataset,
      authorization,
    )) {
      return NextResponse.json({ error: "Only the dataset owner or its active organization admin/uploader can approve this request." }, { status: 403 });
    }
    if (
      dataset.access_level !== "restricted"
      || dataset.pricing_model !== "free"
      || dataset.approval_mode !== "manual"
    ) {
      return NextResponse.json({
        error: "Access requests can only approve restricted, free, manual-approval datasets.",
      }, { status: 409 });
    }

    const { data: requesterAuth, error: requesterError } = await supabase
      .from("user_authorizations")
      .select("organization_id, account_category, category_verified, access_status, is_active")
      .eq("user_id", requestData.requester_id)
      .maybeSingle();
    if (requesterError || !requesterAuth || requesterAuth.access_status !== "approved" || !requesterAuth.is_active) {
      return NextResponse.json({ error: "The requester is not an active approved account." }, { status: 409 });
    }

    const freePolicy = (dataset.free_category_policy ?? {}) as Record<string, unknown>;
    const policyRequiresVerification = (
      requesterAuth.account_category === "student"
      && freePolicy.verified_students === true
    ) || (
      requesterAuth.account_category === "researcher"
      && freePolicy.verified_researchers === true
    );
    if (policyRequiresVerification && !requesterAuth.category_verified) {
      return NextResponse.json({ error: "This dataset's free-category policy requires verified account status." }, { status: 403 });
    }

    const { data: existingGrant, error: existingGrantError } = await supabase
      .from("dataset_access_grants")
      .select("id, request_id, payment_id, revoked_at, expires_at, pending_owner_approval")
      .eq("dataset_id", requestData.dataset_id)
      .eq("grantee_id", requestData.requester_id)
      .maybeSingle();
    if (existingGrantError) {
      console.error("Could not verify an existing dataset grant:", existingGrantError.message);
      return NextResponse.json({ error: "Could not verify existing access." }, { status: 503 });
    }
    if (
      existingGrant
      && existingGrant.request_id === requestId
      && !existingGrant.revoked_at
      && !existingGrant.pending_owner_approval
    ) {
      await supabase.from("dataset_access_requests")
        .update({ status: "approved", reviewed_at: new Date().toISOString() })
        .eq("id", requestId)
        .eq("status", "pending");
      return NextResponse.json({ success: true, alreadyApproved: true });
    }
    if (existingGrant && existingGrant.payment_id) {
      return NextResponse.json({ error: "A paid grant already exists for this buyer and dataset." }, { status: 409 });
    }
    if (
      existingGrant
      && !existingGrant.revoked_at
      && (!existingGrant.expires_at || new Date(existingGrant.expires_at) > new Date())
    ) {
      return NextResponse.json({ error: "An active grant already exists for this buyer and dataset." }, { status: 409 });
    }
    if (requestData.status !== "pending" && requestData.status !== "approved") {
      return NextResponse.json({ error: "This request is no longer pending." }, { status: 409 });
    }

    const duration = dataset.auto_approval_duration ?? "90_days";
    const grantValues = {
      dataset_id: requestData.dataset_id,
      grantee_id: requestData.requester_id,
      grantee_organization_id: requesterAuth.organization_id,
      request_id: requestId,
      payment_id: null,
      grant_type: "full",
      access_duration: duration,
      starts_at: new Date().toISOString(),
      expires_at: grantExpiry(duration),
      auto_granted: false,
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
      console.error("Failed to create free access grant:", grantWrite.error.message);
      return NextResponse.json({ error: "Could not create access grant." }, { status: 500 });
    }

    const { data: approvedRequest, error: requestUpdateError } = await supabase
      .from("dataset_access_requests")
      .update({ status: "approved", reviewed_at: new Date().toISOString() })
      .eq("id", requestId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (requestUpdateError) {
      console.error("Failed to update free access request:", requestUpdateError.message);
      return NextResponse.json({ error: "Grant was created but the request status did not update. Retry approval." }, { status: 500 });
    }
    if (!approvedRequest) {
      const { data: latestRequest, error: latestError } = await supabase
        .from("dataset_access_requests")
        .select("status")
        .eq("id", requestId)
        .maybeSingle();
      if (latestError || latestRequest?.status !== "approved") {
        return NextResponse.json({ error: "The request was not approved; retry this action." }, { status: 409 });
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Access request approval error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
