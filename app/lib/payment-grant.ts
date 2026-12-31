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
};

export type DatasetRecord = {
  id: string;
  approval_mode: string;
  auto_approval_duration: string | null;
  access_level: string;
  pricing_model: string;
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
  // Idempotently mark payment as completed (if not already)
  if (payment.status !== "completed") {
    const { error: paymentError } = await supabase.from("payments").update({
      status: "completed",
      mpesa_receipt_number: completedDetails?.receiptNumber ?? null,
      mpesa_result_code: completedDetails?.resultCode ?? null,
      mpesa_result_desc: completedDetails?.resultDesc ?? null,
      completed_at: new Date().toISOString(),
      metadata: { ...(payment.metadata ?? {}), ...(completedDetails ?? {}) },
    }).eq("id", payment.id);
    if (paymentError) {
      return { ok: false, paymentError: `Failed to complete payment: ${paymentError.message}` };
    }
  }

  // Fetch dataset
  const { data: dataset } = await supabase.from("platform_datasets")
    .select("id, approval_mode, auto_approval_duration, access_level, pricing_model")
    .eq("id", payment.dataset_id)
    .maybeSingle();

  if (!dataset) {
    return { ok: false, grantError: "Dataset not found for payment" };
  }

  // Determine access duration
  let accessDuration = "90_days";
  if (dataset.auto_approval_duration) accessDuration = dataset.auto_approval_duration;

  let expiresAt: string | null = null;
  if (accessDuration !== "permanent") {
    const days = accessDuration === "30_days" ? 30 : accessDuration === "90_days" ? 90 : 365;
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  const grantType = "full";

  // Upsert grant idempotently
  const { data: grant, error: grantError } = await supabase
    .from("dataset_access_grants")
    .upsert(
      {
        dataset_id: payment.dataset_id,
        grantee_id: payment.payer_id,
        grantee_organization_id: payment.payer_organization_id ?? null,
        payment_id: payment.id,
        grant_type: grantType,
        access_duration: accessDuration,
        expires_at: expiresAt,
        auto_granted: dataset.approval_mode === "automatic",
        pending_owner_approval: dataset.approval_mode !== "automatic",
        free_category_policy_applied: false,
        owner_exception: false,
        revoked_at: null,
        revoked_by: null,
        revocation_reason: null,
      },
      { onConflict: "dataset_id, grantee_id" },
    )
    .select("id")
    .single();

  if (grantError) {
    console.error("Failed to create access grant:", grantError.message);
    return { ok: false, grantError: `Failed to create access grant: ${grantError.message}` };
  }

  console.log(
    `Access grant created for payment ${payment.id} on dataset ${payment.dataset_id} (pendingOwnerApproval: ${dataset.approval_mode !== "automatic"})`,
  );
  return { ok: true, grant };
}
