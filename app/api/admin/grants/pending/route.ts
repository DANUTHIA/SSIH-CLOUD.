import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import {
  canManageDatasetAccess,
  canViewOrganizationDatasetAccess,
  loadUserOrganizationAuthorization,
} from "@/app/lib/dataset-access-authorization";

export async function GET(request: NextRequest) {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Paid access request listing is missing Supabase server configuration.");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const anon = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: { user }, error: authError } = await anon.auth.getUser(accessToken);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const organizationId = request.nextUrl.searchParams.get("organizationId");
  if (!organizationId) return NextResponse.json({ error: "Missing organization ID" }, { status: 400 });

  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { authorization, error: authorizationError } = await loadUserOrganizationAuthorization(supabase, user.id);
  if (authorizationError) {
    console.error("Paid access request authorization lookup failed:", authorizationError.message);
    return NextResponse.json({ error: "Could not verify organization access" }, { status: 503 });
  }

  const canViewOrganization = canViewOrganizationDatasetAccess(organizationId, authorization);
  const { data: datasets, error: datasetsError } = await supabase
    .from("platform_datasets")
    .select("id, title, format, owner_id, owner_organization_id")
    .eq("owner_organization_id", organizationId);
  if (datasetsError) {
    console.error("Could not load datasets for paid access requests:", datasetsError.message);
    return NextResponse.json({ error: "Could not load paid access requests" }, { status: 503 });
  }

  const visibleDatasets = (datasets ?? []).filter((dataset) =>
    dataset.owner_id === user.id || canViewOrganization,
  );
  if (visibleDatasets.length === 0) {
    return NextResponse.json({ paidGrants: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const datasetById = new Map(visibleDatasets.map((dataset) => [dataset.id, dataset]));
  const { data: grants, error: grantsError } = await supabase
    .from("dataset_access_grants")
    .select("id, dataset_id, grantee_id, grantee_organization_id, payment_id, pending_owner_approval, created_at, revoked_at")
    .eq("pending_owner_approval", true)
    .is("revoked_at", null)
    .not("payment_id", "is", null)
    .in("dataset_id", visibleDatasets.map((dataset) => dataset.id))
    .order("created_at", { ascending: false });
  if (grantsError) {
    console.error("Could not load pending paid grants:", grantsError.message);
    return NextResponse.json({ error: "Could not load paid access requests" }, { status: 503 });
  }

  const grantRows = grants ?? [];
  const paymentIds = [...new Set(grantRows.map((grant) => grant.payment_id).filter((id): id is string => Boolean(id)))];
  if (paymentIds.length === 0) {
    return NextResponse.json({ paidGrants: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const { data: payments, error: paymentsError } = await supabase
    .from("payments")
    .select("id, payer_id, payer_organization_id, amount_kes, status, mpesa_receipt_number, mpesa_result_desc, created_at, completed_at, refund_reason, metadata")
    .in("id", paymentIds);
  if (paymentsError) {
    console.error("Could not load paid grant payment details:", paymentsError.message);
    return NextResponse.json({ error: "Could not load paid access payment details" }, { status: 503 });
  }

  const paymentById = new Map((payments ?? []).map((payment) => [payment.id, payment]));
  const buyerIds = [...new Set((payments ?? []).map((payment) => payment.payer_id))];
  const { data: buyers, error: buyersError } = buyerIds.length
    ? await supabase
      .from("user_authorizations")
      .select("user_id, organization_id, institution_name, registration_applications(full_name, email)")
      .in("user_id", buyerIds)
    : { data: [], error: null };
  if (buyersError) {
    console.error("Could not load paid grant buyer details:", buyersError.message);
    return NextResponse.json({ error: "Could not load paid access buyer details" }, { status: 503 });
  }

  const buyerById = new Map((buyers ?? []).map((buyer) => [buyer.user_id, buyer]));
  const organizationIds = [...new Set([
    ...(payments ?? []).map((payment) => payment.payer_organization_id),
    ...(buyers ?? []).map((buyer) => buyer.organization_id),
  ].filter((id): id is string => Boolean(id)))];
  const { data: organizations, error: organizationsError } = organizationIds.length
    ? await supabase.from("organizations").select("id, canonical_name").in("id", organizationIds)
    : { data: [], error: null };
  if (organizationsError) {
    console.error("Could not load buyer organization names:", organizationsError.message);
    return NextResponse.json({ error: "Could not load paid access organization details" }, { status: 503 });
  }
  const organizationById = new Map((organizations ?? []).map((organization) => [organization.id, organization]));

  const paidGrants = grantRows.map((grant) => {
    const dataset = datasetById.get(grant.dataset_id);
    const linkedPayment = grant.payment_id ? paymentById.get(grant.payment_id) : undefined;
    const payment = linkedPayment?.payer_id === grant.grantee_id ? linkedPayment : undefined;
    const buyer = payment ? buyerById.get(payment.payer_id) : undefined;
    const application = buyer?.registration_applications;
    const registration = Array.isArray(application) ? application[0] : application;
    const buyerOrganizationId = payment?.payer_organization_id ?? buyer?.organization_id ?? null;
    const isOwner = dataset?.owner_id === user.id;
    const canManage = Boolean(dataset && canManageDatasetAccess(user.id, dataset, authorization));
    const refundReview = payment?.metadata?.owner_denied_refund_review === true;

    return {
      id: grant.id,
      dataset: dataset ? { id: dataset.id, title: dataset.title, format: dataset.format } : null,
      buyer: {
        id: payment?.payer_id ?? grant.grantee_id,
        name: registration?.full_name ?? buyer?.institution_name ?? null,
        email: registration?.email ?? null,
        organization: buyerOrganizationId ? organizationById.get(buyerOrganizationId)?.canonical_name ?? null : null,
      },
      payment: payment ? {
        id: payment.id,
        amountKes: payment.amount_kes,
        status: payment.status,
        receiptReference: payment.mpesa_receipt_number ?? null,
        paidAt: payment.completed_at ?? payment.created_at,
        resultDescription: payment.mpesa_result_desc,
        refundReason: payment.refund_reason,
        refundReview,
      } : null,
      canApprove: canManage && payment?.status === "completed",
      canDeny: canManage && (payment?.status === "completed" || refundReview),
      isOwner,
    };
  });

  return NextResponse.json({ paidGrants }, { headers: { "Cache-Control": "no-store" } });
}
