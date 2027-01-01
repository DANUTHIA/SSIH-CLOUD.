import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminDatabase } from "../../../../../app/lib/admin-database";
import { requireAdmin } from "../../../../../app/lib/admin-server";

type PaymentRow = {
  id: string;
  dataset_id: string;
  amount_kes: number;
  pricing_model: string;
  status: string;
  refund_status: string;
  created_at: string;
  mpesa_checkout_request_id: string | null;
  completed_at: string | null;
  metadata: Record<string, unknown>;
};

type EarningsBucket = {
  key: string;
  label: string;
  gross: number;
  completed: number;
  pending: number;
  needsReview: number;
  refundReview: number;
};

const ACTIVE_CHECKOUT_WINDOW_MS = 24 * 60 * 60 * 1000;

function addPayment(bucket: EarningsBucket, payment: PaymentRow, now: number) {
  const amount = Number(payment.amount_kes || 0);
  if (payment.status === "completed" || payment.status === "refunded") bucket.gross += amount;
  if (payment.status === "completed" && payment.refund_status !== "approved" && payment.refund_status !== "paid") {
    bucket.completed += amount;
  }
  if (payment.status === "pending") {
    const ageMs = now - new Date(payment.created_at).getTime();
    if (
      payment.mpesa_checkout_request_id
      && Number.isFinite(ageMs)
      && ageMs >= 0
      && ageMs < ACTIVE_CHECKOUT_WINDOW_MS
    ) {
      bucket.pending += amount;
    } else {
      bucket.needsReview += amount;
    }
  }
  if (payment.status === "flagged") bucket.needsReview += amount;
  if (
    payment.status === "completed"
    && (payment.refund_status === "review_pending" || payment.refund_status === "approved")
  ) {
    bucket.refundReview += amount;
  }
}

async function loadAllPayments(
  supabase: SupabaseClient<AdminDatabase>,
) {
  const rows: PaymentRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .from("payments")
      .select("id, dataset_id, amount_kes, pricing_model, status, refund_status, created_at, mpesa_checkout_request_id, completed_at, metadata")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Admin payment summary requires the Supabase service role configuration.");
    return NextResponse.json({ error: "Could not load payment analytics." }, { status: 503 });
  }
  const adminData = createClient<AdminDatabase>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let payments: PaymentRow[];
  try {
    payments = await loadAllPayments(adminData);
  } catch (error) {
    console.error("Could not load admin payment analytics:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load payment analytics." }, { status: 503 });
  }

  const datasetIds = [...new Set(payments.map((payment) => payment.dataset_id))];
  const datasets = new Map<string, { id: string; title: string; owner_id: string; owner_organization_id: string | null }>();
  for (let offset = 0; offset < datasetIds.length; offset += 1000) {
    const { data, error } = await adminData
      .from("platform_datasets")
      .select("id, title, owner_id, owner_organization_id")
      .in("id", datasetIds.slice(offset, offset + 1000));
    if (error) {
      console.error("Could not load payment dataset owners:", error.message);
      return NextResponse.json({ error: "Could not load payment ownership details." }, { status: 503 });
    }
    for (const dataset of data ?? []) datasets.set(dataset.id, dataset);
  }

  const organizationIds = [...new Set([...datasets.values()]
    .map((dataset) => dataset.owner_organization_id)
    .filter((id): id is string => Boolean(id)))];
  const organizations = new Map<string, string>();
  for (let offset = 0; offset < organizationIds.length; offset += 1000) {
    const { data, error } = await adminData
      .from("organizations")
      .select("id, canonical_name")
      .in("id", organizationIds.slice(offset, offset + 1000));
    if (error) {
      console.error("Could not load payment owner organizations:", error.message);
      return NextResponse.json({ error: "Could not load payment organization details." }, { status: 503 });
    }
    for (const organization of data ?? []) organizations.set(organization.id, organization.canonical_name);
  }

  const professionalIds = [...new Set([...datasets.values()]
    .filter((dataset) => !dataset.owner_organization_id)
    .map((dataset) => dataset.owner_id))];
  const professionals = new Map<string, string>();
  for (let offset = 0; offset < professionalIds.length; offset += 1000) {
    const { data, error } = await adminData
      .from("registration_applications")
      .select("auth_user_id, full_name")
      .in("auth_user_id", professionalIds.slice(offset, offset + 1000));
    if (error) {
      console.error("Could not load payment professional names:", error.message);
      return NextResponse.json({ error: "Could not load payment professional details." }, { status: 503 });
    }
    for (const professional of data ?? []) {
      if (professional.auth_user_id) professionals.set(professional.auth_user_id, professional.full_name);
    }
  }

  const byOrganization = new Map<string, EarningsBucket>();
  const byProfessional = new Map<string, EarningsBucket>();
  const byDataset = new Map<string, EarningsBucket>();
  const bySubscriptionTier = new Map<string, number>();
  const totals: EarningsBucket = {
    key: "all",
    label: "All payments",
    gross: 0,
    completed: 0,
    pending: 0,
    needsReview: 0,
    refundReview: 0,
  };
  let subscriptionRevenue = 0;
  const now = Date.now();

  for (const payment of payments) {
    addPayment(totals, payment, now);
    const isSubscription = payment.pricing_model === "subscription"
      || payment.metadata?.payment_kind === "subscription";
    if (isSubscription) {
      if (payment.status === "completed" && payment.refund_status !== "approved" && payment.refund_status !== "paid") {
        subscriptionRevenue += Number(payment.amount_kes || 0);
        const tier = String(payment.metadata?.subscription_tier ?? "unknown");
        bySubscriptionTier.set(tier, (bySubscriptionTier.get(tier) ?? 0) + Number(payment.amount_kes || 0));
      }
      continue;
    }

    const dataset = datasets.get(payment.dataset_id);
    if (!dataset) continue;
    const datasetBucket = byDataset.get(dataset.id) ?? {
      key: dataset.id,
      label: dataset.title,
      gross: 0,
      completed: 0,
      pending: 0,
      needsReview: 0,
      refundReview: 0,
    };
    addPayment(datasetBucket, payment, now);
    byDataset.set(dataset.id, datasetBucket);

    if (dataset.owner_organization_id) {
      const ownerId = dataset.owner_organization_id;
      const ownerBucket = byOrganization.get(ownerId) ?? {
        key: ownerId,
        label: organizations.get(ownerId) ?? ownerId,
        gross: 0,
        completed: 0,
        pending: 0,
        needsReview: 0,
        refundReview: 0,
      };
      addPayment(ownerBucket, payment, now);
      byOrganization.set(ownerId, ownerBucket);
    } else {
      const ownerId = dataset.owner_id;
      const ownerBucket = byProfessional.get(ownerId) ?? {
        key: ownerId,
        label: professionals.get(ownerId) ?? `Professional ${ownerId.slice(0, 8)}`,
        gross: 0,
        completed: 0,
        pending: 0,
        needsReview: 0,
        refundReview: 0,
      };
      addPayment(ownerBucket, payment, now);
      byProfessional.set(ownerId, ownerBucket);
    }
  }

  const orderBuckets = (buckets: Map<string, EarningsBucket>) =>
    [...buckets.values()].sort((a, b) => b.gross - a.gross);
  return NextResponse.json({
    totals: { ...totals, subscriptionRevenue },
    byOrganization: orderBuckets(byOrganization),
    byProfessional: orderBuckets(byProfessional),
    byDataset: orderBuckets(byDataset),
    bySubscriptionTier: [...bySubscriptionTier].map(([tier, revenue]) => ({ tier, revenue })),
  }, { headers: { "Cache-Control": "no-store" } });
}
