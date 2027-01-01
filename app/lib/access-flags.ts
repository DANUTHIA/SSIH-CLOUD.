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
  approval_mode?: string;
  owner_organization_id: string | null;
  subscription_tier: string | null;
};

export async function loadAccessFlags(
  datasets: HasRequiredFields[],
  userId: string,
  subscriberOrganizationId: string,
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
    .select("id, dataset_id, revoked_at, expires_at, pending_owner_approval")
    .eq("grantee_id", userId)
    .in("dataset_id", datasetIds);

  if (grantError) {
    return flags; // fail closed: no grants considered active
  }

  const activeGrantByDataset = new Set<string>();
  for (const row of (grantRows ?? []) as Array<{ dataset_id: string; revoked_at: string | null; expires_at: string | null; pending_owner_approval: boolean | null | undefined }>) {
    if (row.revoked_at) continue;
    if (row.pending_owner_approval === true) continue;
    if (row.expires_at && new Date(row.expires_at) <= new Date()) continue;
    activeGrantByDataset.add(row.dataset_id);
  }

  // Subscription coverage is keyed only by organization foreign keys.
  const providerOrgIds = [...new Set(datasets.map((d) => d.owner_organization_id).filter(Boolean))];
  const subByProviderId = new Map<string, { tier: string | null }>();

  if (subscriberOrganizationId && providerOrgIds.length > 0) {
    const { data: subRows, error: subError } = await supabase
      .from("organization_subscriptions")
      .select("id, provider_org_id, tier_id, current_period_end")
      .eq("subscriber_org_id", subscriberOrganizationId)
      .eq("status", "active")
      .gte("current_period_end", new Date().toISOString())
      .in("provider_org_id", providerOrgIds);

    if (!subError) {
      for (const row of (subRows ?? []) as Array<{ provider_org_id: string; tier_id: string | null }>) {
        if (!subByProviderId.has(row.provider_org_id)) {
          subByProviderId.set(row.provider_org_id, { tier: row.tier_id });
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
    if (
      dataset.pricing_model === "subscription"
      && dataset.access_level === "restricted"
      && dataset.approval_mode === "automatic"
      && !isOwner
      && subscriberOrganizationId
    ) {
      const sub = dataset.owner_organization_id ? subByProviderId.get(dataset.owner_organization_id) : null;
      const tierMet = Boolean(sub && sub.tier && dataset.subscription_tier && tierRank(sub.tier) >= tierRank(dataset.subscription_tier));
      flags.get(dataset.id)!.hasActiveSubscription = Boolean(sub && tierMet);
    }
  }

  return flags;
}
