import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AdminDatabase } from "./admin-database";

export function createMessageProvidersAdminClient(): SupabaseClient<AdminDatabase> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return null;

  return createClient<AdminDatabase>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export async function getApprovedMessageProviderAuthorizations(
  supabase: SupabaseClient<AdminDatabase>,
  providerId?: string,
) {
  let query = supabase
    .from("user_authorizations")
    .select("user_id, organization_id, registration_id, account_category")
    .in("account_category", ["professional", "organization"])
    .eq("access_status", "approved");

  if (providerId) query = query.eq("user_id", providerId);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
