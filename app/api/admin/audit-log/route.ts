import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";
import type { AdminDatabase } from "../../../../app/lib/admin-database";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { searchParams } = new URL(request.url);
  const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
  const offset = parseInt(searchParams.get("offset") || "0");
  const resourceType = searchParams.get("resource_type");
  const action = searchParams.get("action");
  const actorId = searchParams.get("actor_id");
  const resourceId = searchParams.get("resource_id");
  const fromDate = searchParams.get("from_date");
  const toDate = searchParams.get("to_date");

  let query = result.supabase
    .from("hub_audit_log")
    .select(`
      id,
      action,
      resource_type,
      resource_id,
      old_status,
      new_status,
      occurred_at,
      actor:user_authorizations!hub_audit_log_actor_id_fkey(
        user_id,
        registration_applications!inner(email, full_name)
      )
    `)
    .order("occurred_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (resourceType) query = query.eq("resource_type", resourceType);
  if (action) query = query.eq("action", action);
  if (actorId) query = query.eq("actor_id", actorId);
  if (resourceId) query = query.eq("resource_id", resourceId);
  if (fromDate) query = query.gte("occurred_at", fromDate);
  if (toDate) query = query.lte("occurred_at", toDate);

  const { data, error, count } = await query;

  if (error) {
    console.error("Admin audit log query failed:", error.message);
    return NextResponse.json({ error: "Could not load audit log." }, { status: 503 });
  }

  type AuditLogRow = AdminDatabase["public"]["Tables"]["hub_audit_log"]["Row"] & {
    actor: {
      user_id: string;
      registration_applications: { email: string; full_name: string }[];
    } | null;
  };

  const entries = ((data || []) as AuditLogRow[]).map((entry) => ({
    ...entry,
    actor_email: entry.actor?.registration_applications?.[0]?.email ?? null,
    actor_name: entry.actor?.registration_applications?.[0]?.full_name ?? null,
  }));

  return NextResponse.json({ entries, total: count ?? 0, limit, offset });
}