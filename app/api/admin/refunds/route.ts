import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { data: payments, error: paymentError } = await result.supabase
    .from("payments")
    .select("id, dataset_id, payer_id, payer_organization_id, amount_kes, status, refund_status, refund_reason, mpesa_receipt_number, completed_at, created_at")
    .in("refund_status", ["review_pending", "approved"])
    .order("created_at", { ascending: true });
  if (paymentError) {
    console.error("Could not load refund review queue:", paymentError.message);
    return NextResponse.json({ error: "Could not load the refund review queue." }, { status: 503 });
  }

  const rows = payments ?? [];
  const datasetIds = [...new Set(rows.map((payment) => payment.dataset_id))];
  const userIds = [...new Set(rows.map((payment) => payment.payer_id))];
  const organizationIds = [...new Set(rows.map((payment) => payment.payer_organization_id).filter((id): id is string => Boolean(id)))];
  const [datasetsResult, usersResult, organizationsResult] = await Promise.all([
    datasetIds.length
      ? result.supabase.from("platform_datasets").select("id, title, owner_id, owner_organization_id").in("id", datasetIds)
      : Promise.resolve({ data: [], error: null }),
    userIds.length
      ? result.supabase.from("user_authorizations")
        .select("user_id, registration_id, registration_applications!user_authorizations_registration_id_fkey(full_name, email)")
        .in("user_id", userIds)
      : Promise.resolve({ data: [], error: null }),
    organizationIds.length
      ? result.supabase.from("organizations").select("id, canonical_name").in("id", organizationIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const relatedError = datasetsResult.error ?? usersResult.error ?? organizationsResult.error;
  if (relatedError) {
    console.error("Could not load refund review details:", relatedError.message);
    return NextResponse.json({ error: "Could not load refund review details." }, { status: 503 });
  }

  const datasets = new Map((datasetsResult.data ?? []).map((dataset) => [dataset.id, dataset]));
  const users = new Map((usersResult.data ?? []).map((user) => [user.user_id, user]));
  const organizations = new Map((organizationsResult.data ?? []).map((organization) => [organization.id, organization.canonical_name]));
  const refunds = rows.map((payment) => {
    const user = users.get(payment.payer_id);
    const registration = user?.registration_applications;
    return {
      ...payment,
      dataset: datasets.get(payment.dataset_id) ?? null,
      buyer: {
        id: payment.payer_id,
        name: registration?.full_name ?? null,
        email: registration?.email ?? null,
        organization: payment.payer_organization_id
          ? organizations.get(payment.payer_organization_id) ?? null
          : null,
      },
    };
  });

  return NextResponse.json({ refunds }, { headers: { "Cache-Control": "no-store" } });
}
