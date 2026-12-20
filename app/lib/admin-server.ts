import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { AdminDatabase } from "./admin-database";
import { hasVerifiedEmail } from "./supabase";

export type AdminRole = "admin" | "reviewer";

export type AdminPrincipal = {
  userId: string;
  role: AdminRole;
  email: string | null;
};

type AuthorizationResult =
  | { principal: AdminPrincipal; supabase: SupabaseClient<AdminDatabase> }
  | { response: NextResponse };

/**
 * Server-side admin gate.
 * Exact logic: the user must (1) present a valid bearer session, (2) have a
 * verified email, (3) have a user_authorizations row with is_platform_admin =
 * true, access_status = "approved" and is_active = true, and (4) have the
 * required role ("admin" for all admin routes; "admin" | "reviewer" for
 * approvals). The hardcoded single-email allowlist is removed; admin access is
 * driven entirely by the user_authorizations row, so an existing row such as
 * Joseph's (is_platform_admin = true) keeps working.
 */
export async function requireAdmin(
  request: NextRequest,
  permission: "admin" | "approvals" = "admin",
): Promise<AuthorizationResult> {
  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { response: NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }) };
  }

  const supabase = createClient<AdminDatabase>(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return { response: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }
  if (!hasVerifiedEmail(user)) {
    return { response: NextResponse.json({ error: "This account is not permitted to access administration." }, { status: 403 }) };
  }

  const { data: authorizationRow, error: authorizationError } = await supabase
    .from("user_authorizations")
    .select("role, access_status, is_active, is_platform_admin")
    .eq("user_id", user.id)
    .maybeSingle();

  if (authorizationError) {
    console.error("Admin authorization lookup failed:", authorizationError.message);
    return { response: NextResponse.json({ error: "Unable to verify administrative access." }, { status: 503 }) };
  }

  const storedRole = authorizationRow?.role;
  const role: AdminRole | undefined = storedRole === "administrator" || storedRole === "admin"
    ? "admin"
    : storedRole === "reviewer"
      ? "reviewer"
      : undefined;
  const allowed =
    authorizationRow?.is_platform_admin === true
    && authorizationRow.access_status === "approved"
    && authorizationRow.is_active === true
    && (permission === "approvals"
      ? role === "admin" || role === "reviewer"
      : role === "admin");

  if (!allowed) {
    return { response: NextResponse.json({ error: "Administrative permission required." }, { status: 403 }) };
  }

  return {
    principal: { userId: user.id, role: role as AdminRole, email: user.email ?? null },
    supabase,
  };
}
