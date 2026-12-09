import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request, "approvals");
  if ("response" in result) return result.response;

  const [approvals, users, documents, auditLog] = await Promise.all([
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
      .from("documents")
      .select("id", { count: "exact", head: true }),
    result.supabase
      .from("hub_audit_log")
      .select("id", { count: "exact", head: true }),
  ]);

  const queryError = approvals.error ?? users.error ?? documents.error ?? auditLog.error;
  if (queryError) {
    console.error("Admin overview query failed:", queryError.message);
    return NextResponse.json({ error: "Could not load administrative overview." }, { status: 503 });
  }

  return NextResponse.json({
    pendingApplications: approvals.count ?? 0,
    activeAuthorizations: users.count ?? 0,
    visibleDocuments: documents.count ?? 0,
    auditLogCount: auditLog.count ?? 0,
    monitoring: { available: false, reason: "A backend health and queue metrics API is not configured." },
  });
}