import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";
import type { AdminDatabase } from "../../../../app/lib/admin-database";
import { nairobiStartOfDay } from "../../../../app/lib/nairobi-time";

function parseNairobiDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year
    || calendarDate.getUTCMonth() !== month - 1
    || calendarDate.getUTCDate() !== day
  ) {
    return null;
  }
  return nairobiStartOfDay(new Date(`${value}T12:00:00+03:00`));
}

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { searchParams } = new URL(request.url);
  const requestedLimit = Number.parseInt(searchParams.get("limit") || "100", 10);
  const requestedOffset = Number.parseInt(searchParams.get("offset") || "0", 10);
  const limit = Number.isFinite(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 500)
    : 100;
  const offset = Number.isFinite(requestedOffset) && requestedOffset >= 0
    ? requestedOffset
    : 0;
  const resourceType = searchParams.get("resource_type");
  const action = searchParams.get("action");
  const actorId = searchParams.get("actor_id");
  const resourceId = searchParams.get("resource_id");
  const fromDate = searchParams.get("from_date");
  const toDate = searchParams.get("to_date");
  const fromStart = fromDate ? parseNairobiDate(fromDate) : null;
  const toStart = toDate ? parseNairobiDate(toDate) : null;
  if ((fromDate && !fromStart) || (toDate && !toStart)) {
    return NextResponse.json({ error: "Dates must be valid YYYY-MM-DD values." }, { status: 400 });
  }
  if (fromDate && toDate && fromDate > toDate) {
    return NextResponse.json({ error: "From date must be on or before the to date." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Admin audit-log service role configuration is missing.");
    return NextResponse.json({ error: "Could not load audit log." }, { status: 503 });
  }
  const adminData = createClient<AdminDatabase>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let query = adminData
    .from("hub_audit_log")
    .select(`
      id,
      action,
      resource_type,
      resource_id,
      old_status,
      new_status,
      occurred_at,
      actor_id
    `, { count: "exact" })
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1);

  if (resourceType) query = query.eq("resource_type", resourceType);
  if (action) query = query.eq("action", action);
  if (actorId) query = query.eq("actor_id", actorId);
  if (resourceId) query = query.eq("resource_id", resourceId);
  if (fromStart) query = query.gte("occurred_at", fromStart.toISOString());
  if (toStart) {
    const toExclusive = nairobiStartOfDay(toStart, -1);
    query = query.lt("occurred_at", toExclusive.toISOString());
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Admin audit log query failed:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return NextResponse.json({ error: "Could not load audit log." }, { status: 503 });
  }

  const entries = (data ?? []).map((entry) => ({
    id: entry.id,
    action: entry.action,
    resource_type: entry.resource_type,
    resource_id: entry.resource_id,
    old_status: entry.old_status,
    new_status: entry.new_status,
    occurred_at: entry.occurred_at,
    actor_email: null,
    actor_name: entry.actor_id ? `User ${entry.actor_id.slice(0, 8)}` : null,
  }));

  return NextResponse.json({ entries, total: count ?? 0, limit, offset });
}