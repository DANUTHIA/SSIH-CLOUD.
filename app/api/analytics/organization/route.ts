import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { nairobiPeriodStart } from "@/app/lib/nairobi-time";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export interface OrgAnalyticsSummary {
  totalDatasets: number;
  revenue: number;
  pendingRevenue: number;
  refundReviewRevenue: number;
  requests: number;
  approvals: number;
  downloads: number;
  views: null;
  viewsAvailable: boolean;
}

const PERIOD_DAYS: Record<string, number | null> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "1y": 365,
  all: null,
};

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify organization membership server-side via the user's own authorization row.
    const { data: authRow, error: authRowError } = await supabase
      .from("user_authorizations")
      .select("organization_id, access_status, is_active, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    if (authRowError) {
      console.error("Organization authorization lookup failed:", authRowError.message);
      return NextResponse.json({ error: "Unable to resolve organization authorization." }, { status: 503 });
    }

    // Platform admin preview: read the preview organization from the ssih_preview cookie,
    // validated server-side against is_platform_admin.
    let orgId: string | null = null;
    if (authRow?.is_platform_admin === true) {
      const previewCookie = req.cookies.get("ssih_preview");
      if (previewCookie) {
        try {
          const parsed = JSON.parse(previewCookie.value) as { organizationId?: string | null };
          if (parsed.organizationId) {
            const { data: previewOrg, error: previewOrgError } = await supabase
              .from("organizations")
              .select("id")
              .eq("id", parsed.organizationId)
              .maybeSingle();
            if (!previewOrgError && previewOrg) {
              orgId = parsed.organizationId;
            }
          }
        } catch {
          // Ignore malformed preview cookie.
        }
      }
    }

    if (!orgId) {
      if (!authRow?.organization_id || authRow.access_status !== "approved" || !authRow.is_active) {
        return NextResponse.json({ error: "Forbidden: no approved organization membership." }, { status: 403 });
      }
      orgId = authRow.organization_id;
    }

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "30d";
    if (!(period in PERIOD_DAYS)) {
      return NextResponse.json({ error: "Invalid period. Use 7d, 30d, 90d, 1y or all." }, { status: 400 });
    }
    const periodStartIso = nairobiPeriodStart(period).toISOString();

    // Datasets owned by this organization (org-scoped; RLS applies under the user's token).
    const { data: datasets, error: datasetsError } = await supabase
      .from("platform_datasets")
      .select("id")
      .eq("owner_organization_id", orgId);
    if (datasetsError) throw datasetsError;

    const datasetIds = (datasets ?? []).map((d) => d.id);
    const totalDatasets = datasetIds.length;

    if (totalDatasets === 0) {
      const emptySummary: OrgAnalyticsSummary = {
        totalDatasets: 0,
        revenue: 0,
        pendingRevenue: 0,
        refundReviewRevenue: 0,
        requests: 0,
        approvals: 0,
        downloads: 0,
        views: null,
        viewsAvailable: false,
      };
      return NextResponse.json({ summary: emptySummary });
    }

    // Source-table queries with period filter, all under the user's auth token (RLS applies).
    const [requestsResult, grantsResult, paymentsResult, pendingPaymentsResult] = await Promise.all([
      supabase
        .from("dataset_access_requests")
        .select("id, dataset_id, status")
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
      supabase
        .from("dataset_access_grants")
        .select("id, dataset_id")
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
      supabase
        .from("payments")
        .select("id, dataset_id, amount_kes, refund_status, completed_at, created_at, metadata")
        .eq("status", "completed")
        .in("dataset_id", datasetIds)
        .gte("completed_at", periodStartIso),
      supabase
        .from("payments")
        .select("id, dataset_id, amount_kes, metadata")
        .in("status", ["pending", "flagged"])
        .in("dataset_id", datasetIds)
        .gte("created_at", periodStartIso),
    ]);

    if (requestsResult.error) throw requestsResult.error;
    if (grantsResult.error) throw grantsResult.error;
    if (paymentsResult.error) throw paymentsResult.error;
    if (pendingPaymentsResult.error) throw pendingPaymentsResult.error;

    const requests = requestsResult.data ?? [];
    const grants = grantsResult.data ?? [];
    const payments = (paymentsResult.data ?? []).filter((payment) =>
      payment.metadata?.payment_kind !== "subscription"
    );
    const pendingPayments = (pendingPaymentsResult.data ?? []).filter((payment) =>
      payment.metadata?.payment_kind !== "subscription"
    );
    const refundReviewPayments = payments.filter((payment) =>
      payment.refund_status === "review_pending" || payment.refund_status === "approved"
    );

    const requestsCount = requests.length;
    const approvalsCount = requests.filter((r) => r.status === "approved").length;
    // dataset_access_grants has no download_count column; count grant rows within the period.
    const downloadsCount = grants.length;
    const revenueSum = payments
      .filter((payment) => payment.refund_status !== "approved" && payment.refund_status !== "paid")
      .reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0);

    const summary: OrgAnalyticsSummary = {
      totalDatasets,
      revenue: revenueSum,
      pendingRevenue: pendingPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
      refundReviewRevenue: refundReviewPayments.reduce((sum, payment) => sum + Number(payment.amount_kes || 0), 0),
      requests: requestsCount,
      approvals: approvalsCount,
      downloads: downloadsCount,
      views: null,
      viewsAvailable: false,
    };

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Organization analytics error:", error);
    const message = (error as { message?: string } | null | undefined)?.message;
    return NextResponse.json({ error: message ?? "Internal server error" }, { status: 500 });
  }
}
