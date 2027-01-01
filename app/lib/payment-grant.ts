import type { SupabaseClient } from "@supabase/supabase-js";

export type PaymentRecord = {
  id: string;
  dataset_id: string;
  payer_id: string;
  payer_organization_id: string | null;
  amount_kes: number;
  status: string;
  metadata: Record<string, unknown>;
  mpesa_checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  mpesa_result_code: string | null;
  mpesa_result_desc: string | null;
  completed_at: string | null;
  refund_status?: string | null;
};

export type DatasetRecord = {
  id: string;
  approval_mode: string;
  auto_approval_duration: string | null;
  access_level: string;
  pricing_model: string;
  owner_organization_id: string | null;
  subscription_tier: string | null;
};

export async function completePaymentAndCreateGrant(
  supabase: SupabaseClient,
  payment: PaymentRecord,
  completedDetails?: {
    receiptNumber?: string | null;
    transactionDate?: string | null;
    amount?: string | null;
    phoneNumber?: string | null;
    resultCode?: string | null;
    resultDesc?: string | null;
  },
): Promise<{ ok: boolean; grant?: unknown; grantError?: string; paymentError?: string }> {
  if (payment.status !== "completed") {
    const { data: completedPayment, error: paymentError } = await supabase.from("payments").update({
      status: "completed",
      mpesa_receipt_number: completedDetails?.receiptNumber ?? null,
      mpesa_result_code: completedDetails?.resultCode ?? null,
      mpesa_result_desc: completedDetails?.resultDesc ?? null,
      completed_at: new Date().toISOString(),
      metadata: { ...(payment.metadata ?? {}), ...(completedDetails ?? {}) },
    }).eq("id", payment.id).eq("status", "pending").select("id").maybeSingle();
    if (paymentError) {
      return { ok: false, paymentError: `Failed to complete payment: ${paymentError.message}` };
    }
    if (!completedPayment) {
      const { data: latestPayment, error: latestPaymentError } = await supabase
        .from("payments")
        .select("status")
        .eq("id", payment.id)
        .maybeSingle();
      if (latestPaymentError || latestPayment?.status !== "completed") {
        return { ok: false, paymentError: "Payment is no longer pending or completed." };
      }
    }
  }

  const { data: dataset, error: datasetError } = await supabase.from("platform_datasets")
    .select("id, approval_mode, auto_approval_duration, access_level, pricing_model, owner_organization_id, subscription_tier")
    .eq("id", payment.dataset_id)
    .maybeSingle();

  if (datasetError || !dataset) {
    return { ok: false, grantError: datasetError?.message ?? "Dataset not found for payment" };
  }

  if (payment.metadata?.payment_kind === "subscription") {
    const { error: subscriptionError } = await supabase.rpc("activate_subscription_for_payment", {
      p_payment_id: payment.id,
    });
    if (subscriptionError) {
      return { ok: false, grantError: `Failed to activate paid subscription: ${subscriptionError.message}` };
    }
    const { data: subscription, error: subscriptionLookupError } = await supabase
      .from("organization_subscriptions")
      .select("id, current_period_end, tier_id")
      .eq("subscriber_org_id", payment.payer_organization_id)
      .eq("provider_org_id", dataset.owner_organization_id)
      .eq("tier_id", dataset.subscription_tier)
      .eq("status", "active")
      .gt("current_period_end", new Date().toISOString())
      .maybeSingle();
    if (subscriptionLookupError || !subscription) {
      return {
        ok: false,
        grantError: subscriptionLookupError?.message ?? "The paid subscription is not active for the dataset tier.",
      };
    }
  }

  const { data: existingGrant, error: existingGrantError } = await supabase
    .from("dataset_access_grants")
    .select("id, payment_id")
    .eq("dataset_id", payment.dataset_id)
    .eq("grantee_id", payment.payer_id)
    .maybeSingle();
  if (existingGrantError) {
    return { ok: false, grantError: `Failed to load existing access grant: ${existingGrantError.message}` };
  }
  if (existingGrant) return { ok: true, grant: existingGrant };

  let accessDuration = "90_days";
  if (dataset.auto_approval_duration) accessDuration = dataset.auto_approval_duration;

  let expiresAt: string | null = null;
  const pendingOwnerApproval = dataset.approval_mode !== "automatic";
  if (
    !pendingOwnerApproval
    && payment.metadata?.payment_kind !== "subscription"
    && accessDuration !== "permanent"
  ) {
    const days = accessDuration === "30_days" ? 30 : accessDuration === "90_days" ? 90 : 365;
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  const { data: grant, error: grantError } = await supabase
    .from("dataset_access_grants")
    .insert({
      dataset_id: payment.dataset_id,
      grantee_id: payment.payer_id,
      grantee_organization_id: payment.payer_organization_id ?? null,
      payment_id: payment.id,
      grant_type: "full",
      access_duration: accessDuration,
      expires_at: expiresAt,
      auto_granted: !pendingOwnerApproval,
      pending_owner_approval: pendingOwnerApproval,
      free_category_policy_applied: false,
      owner_exception: false,
      revoked_at: null,
      revoked_by: null,
      revocation_reason: null,
    })
    .select("id")
    .maybeSingle();

  if (grantError) {
    if (grantError.code === "23505") {
      const { data: racedGrant, error: racedGrantError } = await supabase
        .from("dataset_access_grants")
        .select("id")
        .eq("dataset_id", payment.dataset_id)
        .eq("grantee_id", payment.payer_id)
        .maybeSingle();
      if (!racedGrantError && racedGrant) return { ok: true, grant: racedGrant };
    }
    console.error("Failed to create access grant:", grantError.message);
    return { ok: false, grantError: `Failed to create access grant: ${grantError.message}` };
  }

  console.log(
    `Access grant created for payment ${payment.id} on dataset ${payment.dataset_id} (pendingOwnerApproval: ${pendingOwnerApproval})`,
  );
  return { ok: true, grant };
}
