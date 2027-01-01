import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  canManageDatasetAccess,
  loadUserOrganizationAuthorization,
} from "@/app/lib/dataset-access-authorization";

const denialReason = "Paid access denied by dataset owner; refund review required.";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ grantId: string }> },
) {
  try {
    const { grantId } = await context.params;
    const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error("Paid grant denial is missing Supabase server configuration.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    const anon = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await anon.auth.getUser(accessToken);
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: grant, error: grantError } = await supabase
      .from("dataset_access_grants")
      .select("id, dataset_id, payment_id, pending_owner_approval, revoked_at, revocation_reason")
      .eq("id", grantId)
      .maybeSingle();
    if (grantError) {
      console.error("Could not load paid access grant for denial:", grantError.message);
      return NextResponse.json({ error: "Could not load access grant" }, { status: 503 });
    }
    if (!grant) return NextResponse.json({ error: "Grant not found." }, { status: 404 });
    if (!grant.payment_id) return NextResponse.json({ error: "This grant is not a paid access request." }, { status: 400 });

    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("owner_id, owner_organization_id")
      .eq("id", grant.dataset_id)
      .maybeSingle();
    if (datasetError || !dataset) return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    const { authorization, error: authorizationError } = await loadUserOrganizationAuthorization(supabase, user.id);
    if (authorizationError) {
      console.error("Could not verify paid grant denier:", authorizationError.message);
      return NextResponse.json({ error: "Could not verify dataset ownership" }, { status: 503 });
    }
    if (!canManageDatasetAccess(user.id, dataset, authorization)) {
      return NextResponse.json({ error: "Only the dataset owner or its active organization admin/uploader can deny this grant." }, { status: 403 });
    }

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("status, refund_status, refund_reason, mpesa_result_desc, metadata")
      .eq("id", grant.payment_id)
      .maybeSingle();
    if (paymentError) {
      console.error("Could not load paid grant payment for denial:", paymentError.message);
      return NextResponse.json({ error: "Could not verify payment status" }, { status: 503 });
    }
    if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });

    if (!grant.pending_owner_approval && grant.revoked_at &&
      grant.revocation_reason?.startsWith("Paid access denied by dataset owner")) {
      return NextResponse.json({ success: true, alreadyDenied: true, refundStatus: payment.refund_status });
    }

    const existingMetadata = (payment.metadata ?? {}) as Record<string, unknown>;
    const alreadyDeniedForReview = payment.status === "completed" &&
      payment.refund_status === "review_pending" &&
      existingMetadata.owner_denied_refund_review === true;
    if (
      payment.status !== "completed"
      || (payment.refund_status !== "none" && payment.refund_status !== "review_pending")
    ) {
      return NextResponse.json({ error: "Only a completed paid grant can be denied." }, { status: 409 });
    }
    if (!grant.pending_owner_approval && !grant.revoked_at) {
      return NextResponse.json({ error: "This grant has already been approved." }, { status: 409 });
    }

    if (!alreadyDeniedForReview) {
      const deniedAt = new Date().toISOString();
      const { data: flaggedPayment, error: flagError } = await supabase
        .from("payments")
        .update({
          refund_status: "review_pending",
          refund_reason: denialReason,
          metadata: {
            ...existingMetadata,
            owner_denied_refund_review: true,
            owner_denied_at: deniedAt,
            owner_denied_by: user.id,
            owner_denied_grant_id: grant.id,
          },
        })
        .eq("id", grant.payment_id)
        .eq("status", "completed")
        .eq("refund_status", "none")
        .select("id")
        .maybeSingle();
      if (flagError) {
        console.error("Could not mark denied payment for refund review:", flagError.message);
        return NextResponse.json({ error: "Could not record refund review state" }, { status: 500 });
      }
      if (!flaggedPayment) {
        const { data: latestPayment, error: latestPaymentError } = await supabase
          .from("payments")
          .select("status, refund_status, metadata")
          .eq("id", grant.payment_id)
          .maybeSingle();
        if (latestPaymentError) {
          return NextResponse.json({ error: "Could not verify the latest payment state" }, { status: 503 });
        }
        const latestMetadata = (latestPayment?.metadata ?? {}) as Record<string, unknown>;
        if (
          latestPayment?.status !== "completed"
          || latestPayment.refund_status !== "review_pending"
          || latestMetadata.owner_denied_refund_review !== true
        ) {
          return NextResponse.json({ error: "Payment is no longer eligible for denial." }, { status: 409 });
        }
      }
    }

    const { data: deniedGrant, error: denyError } = await supabase
      .from("dataset_access_grants")
      .update({
        pending_owner_approval: false,
        revoked_at: new Date().toISOString(),
        revoked_by: user.id,
        revocation_reason: `${denialReason} Payment ${grant.payment_id}.`,
      })
      .eq("id", grant.id)
      .eq("pending_owner_approval", true)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();
    if (denyError) {
      console.error("Could not deny paid access grant:", denyError.message);
      return NextResponse.json({ error: "Payment is marked for refund review, but access denial did not finish. Retry this action." }, { status: 500 });
    }
    if (deniedGrant) return NextResponse.json({ success: true, refundReview: true });

    const { data: latestGrant, error: latestGrantError } = await supabase
      .from("dataset_access_grants")
      .select("pending_owner_approval, revoked_at, revocation_reason")
      .eq("id", grant.id)
      .maybeSingle();
    if (latestGrantError) {
      return NextResponse.json({ error: "Could not verify the latest grant state." }, { status: 503 });
    }
    if (latestGrant?.revoked_at && latestGrant.revocation_reason?.startsWith("Paid access denied by dataset owner")) {
      return NextResponse.json({ success: true, alreadyDenied: true, refundReview: true });
    }

    if (latestGrant && !latestGrant.pending_owner_approval && !latestGrant.revoked_at) {
      const { error: restoreError } = await supabase
        .from("payments")
        .update({
          refund_status: "none",
          refund_reason: payment.refund_reason,
          metadata: existingMetadata,
        })
        .eq("id", grant.payment_id)
        .eq("status", "completed")
        .eq("refund_status", "review_pending");
      if (restoreError) {
        console.error("Could not restore payment after concurrent grant approval:", restoreError.message);
        return NextResponse.json({ error: "Grant was approved concurrently; payment state needs review." }, { status: 503 });
      }
      return NextResponse.json({ error: "This grant has already been approved." }, { status: 409 });
    }

    return NextResponse.json({ error: "This grant is no longer awaiting approval." }, { status: 409 });
  } catch (error) {
    console.error("Paid grant denial error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
