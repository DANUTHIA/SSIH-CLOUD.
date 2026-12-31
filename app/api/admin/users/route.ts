import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

const pageSize = 25;

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? "0");
  const page = Number.isInteger(requestedPage) && requestedPage >= 0
    ? Math.min(requestedPage, 10_000)
    : 0;
  const { data, error, count } = await result.supabase
    .from("user_authorizations")
    .select(
      "user_id, role, account_category, portal, access_status, is_active, can_upload, can_publish, is_platform_admin, organization_id, org_role, granted_at, organizations(canonical_name), registration_applications!inner(email, full_name, portal)",
      { count: "exact" },
    )
    .order("granted_at", { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (error) {
    console.error("Admin user list query failed:", error.message);
    return NextResponse.json({ error: "Could not load user authorizations." }, { status: 503 });
  }

  return NextResponse.json({
    users: data ?? [],
    page,
    pageSize,
    total: count ?? 0,
  });
}
