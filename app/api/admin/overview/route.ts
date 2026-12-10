import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const now = new Date();
  const currentWeekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  currentWeekStart.setUTCDate(currentWeekStart.getUTCDate() - ((currentWeekStart.getUTCDay() + 6) % 7));
  const uploadsStart = new Date(currentWeekStart);
  uploadsStart.setUTCDate(uploadsStart.getUTCDate() - 7 * 7);

  const [
    approvals,
    users,
    datasets,
    activeGrants,
    failedPreviews,
    pendingOrganizations,
    documents,
    auditLog,
    uploads,
    themedDatasets,
    categories,
    accessRequests,
    activity,
  ] = await Promise.all([
    result.supabase
      .from("registration_applications")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    result.supabase
      .from("user_authorizations")
      .select("id", { count: "exact", head: true })
      .eq("access_status", "approved")
      .eq("is_active", true),
    result.supabase
      .from("platform_datasets")
      .select("id", { count: "exact", head: true }),
    result.supabase
      .from("dataset_access_grants")
      .select("id", { count: "exact", head: true })
      .is("revoked_at", null)
      .lte("starts_at", now.toISOString())
      .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`),
    result.supabase
      .from("platform_datasets")
      .select("id", { count: "exact", head: true })
      .eq("preview_status", "failed"),
    result.supabase
      .from("organizations")
      .select("id", { count: "exact", head: true })
      .eq("verification_status", "pending"),
    result.supabase
      .from("documents")
      .select("id", { count: "exact", head: true }),
    result.supabase
      .from("hub_audit_log")
      .select("id", { count: "exact", head: true }),
    result.supabase
      .from("platform_datasets")
      .select("created_at")
      .gte("created_at", uploadsStart.toISOString())
      .order("created_at", { ascending: true }),
    result.supabase
      .from("platform_datasets")
      .select("id, theme_id, sub_theme_id"),
    result.supabase
      .from("dataset_categories")
      .select("id, name, parent_id"),
    result.supabase
      .from("dataset_access_requests")
      .select("status"),
    result.supabase
      .from("hub_audit_log")
      .select("id, action, resource_type, resource_id, old_status, new_status, occurred_at, actor_id")
      .order("occurred_at", { ascending: false })
      .limit(10),
  ]);

  const queryError = [
    approvals.error,
    users.error,
    datasets.error,
    activeGrants.error,
    failedPreviews.error,
    pendingOrganizations.error,
    documents.error,
    auditLog.error,
    uploads.error,
    themedDatasets.error,
    categories.error,
    accessRequests.error,
    activity.error,
  ].find(Boolean);
  if (queryError) {
    console.error("Admin overview query failed:", queryError.message);
    return NextResponse.json({ error: "Could not load administrative overview." }, { status: 503 });
  }

  const weeks = Array.from({ length: 8 }, (_, index) => {
    const start = new Date(uploadsStart);
    start.setUTCDate(start.getUTCDate() + index * 7);
    return {
      start,
      label: start.toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" }),
      count: 0,
    };
  });
  for (const dataset of uploads.data ?? []) {
    const createdAt = new Date(dataset.created_at);
    const weekStart = new Date(Date.UTC(createdAt.getUTCFullYear(), createdAt.getUTCMonth(), createdAt.getUTCDate()));
    weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
    const week = weeks.find((item) => item.start.getTime() === weekStart.getTime());
    if (week) week.count += 1;
  }

  const categoryById = new Map<string, { name: string; parent_id: string | null }>();
  for (const category of categories.data ?? []) {
    categoryById.set(category.id, { name: category.name, parent_id: category.parent_id });
  }

  const themeOf = (theme_id: string | null, sub_theme_id: string | null): string => {
    if (sub_theme_id) {
      const subTheme = categoryById.get(sub_theme_id);
      if (subTheme) {
        const parent = subTheme.parent_id ? categoryById.get(subTheme.parent_id) : undefined;
        return parent ? parent.name : subTheme.name;
      }
    }
    if (theme_id) {
      const theme = categoryById.get(theme_id);
      if (theme) return theme.name;
    }
    return "Uncategorized";
  };

  const themeCounts = new Map<string, number>();
  for (const dataset of themedDatasets.data ?? []) {
    const themeName = themeOf(dataset.theme_id, dataset.sub_theme_id);
    themeCounts.set(themeName, (themeCounts.get(themeName) ?? 0) + 1);
  }

  const bucketedTotal = [...themeCounts.values()].reduce((sum, count) => sum + count, 0);
  if (bucketedTotal !== (datasets.count ?? 0)) {
    console.error(
      `Admin overview theme buckets (${bucketedTotal}) do not sum to total datasets (${datasets.count ?? 0}).`,
    );
  }

  const requestCounts = new Map<string, number>();
  for (const request of accessRequests.data ?? []) {
    requestCounts.set(request.status, (requestCounts.get(request.status) ?? 0) + 1);
  }

  const actionLabels: Record<string, string> = {
    insert: "Added",
    update: "Updated",
    delete: "Removed",
    approve: "Approved",
    reject: "Rejected",
    request_changes: "Requested changes for",
    ban: "Suspended",
    unban: "Restored",
  };
  const resourceLabels: Record<string, string> = {
    platform_datasets: "dataset",
    dataset_access_requests: "access request",
    dataset_access_grants: "access grant",
    user_authorizations: "user authorization",
    registration_applications: "registration",
    organizations: "organization",
    documents: "document",
  };
  const entries = (activity.data ?? []).map((entry) => {
    const action = entry.action.toLowerCase();
    const actionText = actionLabels[action] ?? action.replace(/_/g, " ");
    const resource = resourceLabels[entry.resource_type] ?? entry.resource_type.replace(/_/g, " ");
    const statusChange = entry.new_status
      ? entry.old_status
        ? ` (${entry.old_status} → ${entry.new_status})`
        : ` (${entry.new_status})`
      : "";

    return {
      id: entry.id,
      occurredAt: entry.occurred_at,
      actor: entry.actor_id ? `User ${entry.actor_id.slice(0, 8)}` : "System",
      description: `${actionText} ${resource}${statusChange}`,
    };
  });

  return NextResponse.json({
    pendingApplications: approvals.count ?? 0,
    activeAuthorizations: users.count ?? 0,
    totalDatasets: datasets.count ?? 0,
    activeGrants: activeGrants.count ?? 0,
    failedPreviews: failedPreviews.count ?? 0,
    pendingOrganizations: pendingOrganizations.count ?? 0,
    visibleDocuments: documents.count ?? 0,
    auditLogCount: auditLog.count ?? 0,
    uploadsPerWeek: weeks.map(({ label, count }) => ({ label, count })),
    datasetsByTheme: [...themeCounts].map(([theme, count]) => ({ theme, count })).sort((a, b) => b.count - a.count),
    accessRequestsByStatus: [...requestCounts].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    activity: entries,
    monitoring: { available: false, reason: "A backend health and queue metrics API is not configured." },
  });
}