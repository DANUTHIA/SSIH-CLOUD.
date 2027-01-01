import type { SupabaseClient } from "@supabase/supabase-js";

export type DatasetOwner = {
  owner_id: string;
  owner_organization_id: string | null;
};

export type UserOrganizationAuthorization = {
  organization_id: string | null;
  org_role: string | null;
  access_status: string;
  is_active: boolean;
  is_platform_admin: boolean;
};

export async function loadUserOrganizationAuthorization(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ authorization: UserOrganizationAuthorization | null; error: Error | null }> {
  const { data, error } = await supabase
    .from("user_authorizations")
    .select("organization_id, org_role, access_status, is_active, is_platform_admin")
    .eq("user_id", userId)
    .maybeSingle();
  return {
    authorization: data as UserOrganizationAuthorization | null,
    error: error ? new Error(error.message) : null,
  };
}

export function canManageDatasetAccess(
  userId: string,
  dataset: DatasetOwner,
  authorization: UserOrganizationAuthorization | null,
): boolean {
  if (dataset.owner_id === userId) return true;
  return Boolean(
    authorization &&
    !authorization.is_platform_admin &&
    authorization.access_status === "approved" &&
    authorization.is_active &&
    authorization.organization_id === dataset.owner_organization_id &&
    (authorization.org_role === "admin" || authorization.org_role === "uploader"),
  );
}

export function canViewOrganizationDatasetAccess(
  organizationId: string,
  authorization: UserOrganizationAuthorization | null,
): boolean {
  return Boolean(
    authorization &&
    !authorization.is_platform_admin &&
    authorization.access_status === "approved" &&
    authorization.is_active &&
    authorization.organization_id === organizationId,
  );
}
