import { supabase } from "@/app/lib/supabase";

export type AccessFlags = {
  hasActiveGrant: boolean;
  hasActiveSubscription: boolean;
};

const tierRank = (tier: string | null): number => {
  if (tier === "small") return 1;
  if (tier === "medium") return 2;
  if (tier === "large") return 3;
  return 0;
};

type HasRequiredFields = {
  id: string;
  owner_id: string;
  access_level: "open" | "restricted";
  pricing_model: string;
  owner_organization: string;
  owner_organization_id: string | null;
  subscription_tier: string | null;
};

export async function loadAccessFlags(
  datasets: HasRequiredFields[],
  userId: string,
  organization: string,
): Promise<Map<string, AccessFlags>> {
  const flags = new Map<string, AccessFlags>();
  for (const dataset of datasets) {
    flags.set(dataset.id, { hasActiveGrant: false, hasActiveSubscription: false });
  }

  if (!supabase || !userId) {
    return flags;
  }

  const datasetIds = datasets.map((d) => d.id);

  // One query: all active grants for my user across the visible dataset IDs
  const { data: grantRows, error: grantError } = await supabase
    .from("dataset_access_grants")
    .select("id, dataset_id, revoked_at, expires_at")
    .eq("grantee_id", userId)
    .in("dataset_id", datasetIds);

  if (grantError) {
    return flags; // fail closed: no grants considered active
  }

  const activeGrantByDataset = new Set<string>();
  for (const row of (grantRows ?? []) as Array<{ dataset_id: string; revoked_at: string | null; expires_at: string | null }>) {
    if (row.revoked_at) continue;
    if (row.expires_at && new Date(row.expires_at) <= new Date()) continue;
    activeGrantByDataset.add(row.dataset_id);
  }

  // One query: subscription coverage for my organization against any provider org
  // Use owner_organization_id (FK) when available, fallback to owner_organization text for legacy datasets
  const providerOrgIds = [...new Set(datasets.map((d) => d.owner_organization_id).filter(Boolean))];
  const legacyProviderNames = [...new Set(datasets.filter((d) => !d.owner_organization_id).map((d) => d.owner_organization))];

  const subByProviderId = new Map<string, { tier: string | null }>();
  const subByProviderName = new Map<string, { tier: string | null }>();

  if (providerOrgIds.length > 0) {
    const { data: subRows, error: subError } = await supabase
      .from("organization_subscriptions")
      .select("id, provider_org_id, tier, current_period_end")
      .eq("subscriber_org_id", organization)
      .eq("status", "active")
      .gte("current_period_end", new Date().toISOString())
      .in("provider_org_id", providerOrgIds);

    if (!subError) {
      for (const row of (subRows ?? []) as Array<{ provider_org_id: string; tier: string | null }>) {
        if (!subByProviderId.has(row.provider_org_id)) {
          subByProviderId.set(row.provider_org_id, { tier: row.tier });
        }
      }
    }
  }

  if (legacyProviderNames.length > 0) {
    const { data: subRows, error: subError } = await supabase
      .from("organization_subscriptions")
      .select("id, provider_org_id, tier, current_period_end, organizations!provider_org_id(canonical_name)")
      .eq("subscriber_org_id", organization)
      .eq("status", "active")
      .gte("current_period_end", new Date().toISOString())
      .in("organizations.canonical_name", legacyProviderNames);

    if (!subError) {
      for (const row of (subRows ?? []) as Array<{ provider_org_id: string; tier: string | null; organizations: Array<{ canonical_name: string }> }>) {
        const canonicalName = row.organizations?.[0]?.canonical_name;
        if (canonicalName && !subByProviderName.has(canonicalName)) {
          subByProviderName.set(canonicalName, { tier: row.tier });
        }
      }
    }
  }

  for (const dataset of datasets) {
    const isOwner = dataset.owner_id === userId;

    // Mirror card fail-closed conditions: grant check only for restricted non-owner datasets
    if (dataset.access_level === "restricted" && !isOwner) {
      flags.get(dataset.id)!.hasActiveGrant = activeGrantByDataset.has(dataset.id);
    }

    // Subscription check only for subscription-priced, restricted, non-owner datasets with an org
    if (dataset.pricing_model === "subscription" && dataset.access_level === "restricted" && !isOwner && organization) {
      let sub = null;
      if (dataset.owner_organization_id) {
        sub = subByProviderId.get(dataset.owner_organization_id);
      } else {
        sub = subByProviderName.get(dataset.owner_organization);
      }
      const tierMet = Boolean(sub && sub.tier && dataset.subscription_tier && tierRank(sub.tier) >= tierRank(dataset.subscription_tier));
      flags.get(dataset.id)!.hasActiveSubscription = Boolean(sub && tierMet);
    }
  }

  return flags;
}
