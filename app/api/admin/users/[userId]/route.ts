import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "../../../../../app/lib/admin-server";
import type { AdminDatabase } from "../../../../../app/lib/admin-database";

const allowedRoles = new Set(["student", "researcher", "professional", "organization", "administrator"]);
const allowedOrgRoles = new Set(["admin", "uploader", "member"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { userId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  if (userId === result.principal.userId) {
    return NextResponse.json({ error: "Administrators cannot change their own access here." }, { status: 403 });
  }

  // Service-role client for UPDATE operations on user_authorizations (RLS grants UPDATE to service_role only).
  const serviceSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceSupabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 503 });
  }
  const serviceSupabase = createClient<AdminDatabase>(serviceSupabaseUrl, serviceRoleKey);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid access update." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const updates: Partial<AdminDatabase["public"]["Tables"]["user_authorizations"]["Row"]> = {};
  if (body.role !== undefined) {
    if (typeof body.role !== "string" || !allowedRoles.has(body.role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }
    updates.role = body.role;
    updates.account_category = body.role;
    updates.portal = body.role;
  }
  if (body.organization_id !== undefined) {
    if (body.organization_id !== null && typeof body.organization_id !== "string") {
      return NextResponse.json({ error: "Invalid organization." }, { status: 400 });
    }
    if (body.organization_id !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.organization_id)) {
      return NextResponse.json({ error: "Invalid organization ID." }, { status: 400 });
    }
    if (body.organization_id !== null) {
      const { data: organization, error: organizationError } = await result.supabase
        .from("organizations")
        .select("id")
        .eq("id", body.organization_id)
        .maybeSingle();
      if (organizationError || !organization) {
        return NextResponse.json({ error: "Organization not found." }, { status: 400 });
      }
    }
    updates.organization_id = body.organization_id;
  }
  if (body.org_role !== undefined) {
    if (body.org_role !== null && typeof body.org_role !== "string") {
      return NextResponse.json({ error: "Invalid org role." }, { status: 400 });
    }
    if (body.org_role !== null && !allowedOrgRoles.has(body.org_role)) {
      return NextResponse.json({ error: "Invalid org role value." }, { status: 400 });
    }
    updates.org_role = body.org_role;
  }
  for (const field of ["is_active", "can_upload", "can_publish"] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        return NextResponse.json({ error: `Invalid ${field} value.` }, { status: 400 });
      }
      updates[field] = body[field];
    }
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No supported access changes were provided." }, { status: 400 });
  }
  if ((updates.can_upload === true || updates.can_publish === true) && body.verificationConfirmed !== true) {
    return NextResponse.json(
      { error: "Confirm that organization or practitioner verification is complete before granting write access." },
      { status: 400 },
    );
  }

  const { data, error } = await serviceSupabase
    .from("user_authorizations")
    .update(updates)
    .eq("user_id", userId)
    .select("user_id, role, account_category, portal, org_role, access_status, is_active, can_upload, can_publish, organization_id")
    .maybeSingle();

  if (error) {
    console.error("Admin authorization update failed:", error.message);
    return NextResponse.json({ error: error.message || "Could not update user authorization." }, { status: 503 });
  }
  if (!data) {
    return NextResponse.json({ error: "User authorization not found or update is not permitted." }, { status: 404 });
  }

  const oldValues: Record<string, unknown> = {};
  const newValues: Record<string, unknown> = {};
  if (updates.role !== undefined) {
    oldValues.role = data?.role ?? null;
    oldValues.account_category = data?.account_category ?? null;
    oldValues.portal = data?.portal ?? null;
    newValues.role = updates.role;
    newValues.account_category = updates.account_category;
    newValues.portal = updates.portal;
  }
  if (updates.org_role !== undefined) {
    oldValues.org_role = data?.org_role ?? null;
    newValues.org_role = updates.org_role;
  }

  await serviceSupabase.from("hub_audit_log").insert({
    actor_id: result.principal.userId,
    action: updates.role !== undefined ? "account_category_role_update" : "org_role_update",
    resource_type: "user_authorizations",
    resource_id: userId,
    old_status: JSON.stringify(oldValues),
    new_status: JSON.stringify(newValues),
  });

  return NextResponse.json({ user: data });
}
