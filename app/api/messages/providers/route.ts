import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import {
  createMessageProvidersAdminClient,
  getApprovedMessageProviderAuthorizations,
} from "../../../../app/lib/message-providers";

export async function GET(request: NextRequest) {
  const result = await requireVerifiedUser(request);
  if ("response" in result) return result.response;

  const supabase = createMessageProvidersAdminClient();
  if (!supabase) {
    console.error("Message providers service client is not configured.");
    return NextResponse.json({ error: "Provider list is temporarily unavailable." }, { status: 503 });
  }

  try {
    const authorizations = await getApprovedMessageProviderAuthorizations(supabase);
    const providerIds = authorizations
      .map((authorization) => authorization.user_id)
      .filter((id) => id !== result.user.id);
    if (providerIds.length === 0) return NextResponse.json({ providers: [] });

    const datasetOrganizations = new Map<string, string | null>();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from("platform_datasets")
        .select("owner_id, owner_organization_id")
        .in("owner_id", providerIds)
        .neq("owner_id", result.user.id)
        .order("owner_id")
        .order("owner_organization_id")
        .range(offset, offset + 999);

      if (error) throw error;
      for (const dataset of data ?? []) {
        const existingOrganizationId = datasetOrganizations.get(dataset.owner_id);
        if (!datasetOrganizations.has(dataset.owner_id) || (!existingOrganizationId && dataset.owner_organization_id)) {
          datasetOrganizations.set(dataset.owner_id, dataset.owner_organization_id);
        }
      }
      if (!data || data.length < 1000) break;
    }

    if (datasetOrganizations.size === 0) return NextResponse.json({ providers: [] });

    const owners = [...new Map(
      authorizations
        .filter((authorization) => datasetOrganizations.has(authorization.user_id))
        .map((authorization) => [authorization.user_id, authorization]),
    ).values()];
    const organizationIds = [...new Set([
      ...owners.map((owner) => owner.organization_id),
      ...owners.map((owner) => datasetOrganizations.get(owner.user_id) ?? null),
    ].filter((id): id is string => Boolean(id)))];
    const registrationIds = [...new Set(owners.map((owner) => owner.registration_id))];
    const organizationNames = new Map<string, string>();
    const canonicalNamesByText = new Map<string, string>();

    if (organizationIds.length > 0) {
      const { data, error } = await supabase
        .from("organizations")
        .select("id, canonical_name")
        .in("id", organizationIds);
      if (error) throw error;
      for (const organization of data ?? []) organizationNames.set(organization.id, organization.canonical_name);
    }

    const registrationNames = new Map<string, string>();
    if (registrationIds.length > 0) {
      const { data, error } = await supabase
        .from("registration_applications")
        .select("id, organization_name")
        .in("id", registrationIds);
      if (error) throw error;
      for (const registration of data ?? []) {
        const name = registration.organization_name?.trim();
        if (name) registrationNames.set(registration.id, name);
      }
    }

    const registrationNamesToResolve = [...new Set(registrationNames.values())];
    if (registrationNamesToResolve.length > 0) {
      const { data, error } = await supabase
        .from("organizations")
        .select("canonical_name")
        .in("canonical_name", registrationNamesToResolve);
      if (error) throw error;
      for (const organization of data ?? []) {
        canonicalNamesByText.set(organization.canonical_name.toLowerCase(), organization.canonical_name);
      }
    }

    const providers = owners.map((owner) => ({
      id: owner.user_id,
      label: organizationNames.get(owner.organization_id ?? "")
        || organizationNames.get(datasetOrganizations.get(owner.user_id) ?? "")
        || registrationNames.get(owner.registration_id)
        || canonicalNamesByText.get(registrationNames.get(owner.registration_id)?.toLowerCase() ?? "")
        || (owner.account_category === "professional" ? "Professional provider" : "Organization provider"),
    }));

    return NextResponse.json({ providers });
  } catch (error) {
    console.error("Failed to load message providers:", error);
    return NextResponse.json({ error: "Provider list is temporarily unavailable." }, { status: 503 });
  }
}
