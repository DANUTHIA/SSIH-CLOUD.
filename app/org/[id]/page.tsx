"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { datasetFormats, type DatasetFormat } from "@/features/datasets/catalogue";
import { supabase } from "@/app/lib/supabase";
import WorkspaceShell from "@/components/WorkspaceShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import VerifiedBadge from "@/features/ui/VerifiedBadge";
import DatasetCard from "@/features/dashboard/DatasetCard";
import { useDatasetBookmarks } from "@/features/dashboard/useDatasetBookmarks";

type Organization = {
  id: string;
  canonical_name: string;
  organization_type: string;
  verification_status: string;
  verified_at: string | null;
  badge_asset_url: string | null;
  created_at: string;
};

type Dataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: DatasetFormat;
  description: string;
  owner_id: string;
  owner_organization: string;
  owner_organization_id: string | null;
  access_level: "open" | "restricted";
  access_conditions: Record<string, boolean>;
  file_name: string;
  storage_path: string;
  cover_image_path: string | null;
  version: string | null;
  publisher: string | null;
  preview_assets: unknown;
  preview_status: string;
  extent: unknown;
  licence: string | null;
  custom_licence_terms: string | null;
  quality: {
    positional_accuracy: string;
    completeness: string;
    collection_method: string;
    source_lineage: string;
    collection_date: string | null;
  } | null;
  lineage: Array<{
    action: string;
    version: string;
    publisher: string;
    date: string;
    method?: string;
    control_points?: number;
    rmse?: number;
    source_crs?: string;
    transform?: string;
  }> | null;
  problem_reports_count: number;
  pricing_model: string;
  fixed_price_kes: number | null;
  subscription_tier: string | null;
  coverage: string | null;
  theme_id: string | null;
  sub_theme_id: string | null;
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: string;
};

const TYPE_LABELS: Record<string, string> = {
  government: "Government agency",
  academic: "Academic institution",
  ngo: "NGO / Non-profit",
  commercial: "Commercial",
  approved_organization: "Approved organization",
  other: "Other",
};

export default function OrgProfilePage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.id as string;

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [userOrgId, setUserOrgId] = useState<string | null>(null);
  const { bookmarkedIds, bookmarkError, bookmarkLoading, setBookmarkStatus } = useDatasetBookmarks(
    datasets.map((dataset) => dataset.id),
    userId,
  );

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: userAuth } = await supabase
          .from("user_authorizations")
          .select("organization_id")
          .eq("user_id", user.id)
          .single();
        setUserOrgId(userAuth?.organization_id ?? null);
      }

      // Load organization (only verified fields public)
      const { data: org, error: orgError } = await supabase
        .from("organizations")
        .select("id, canonical_name, organization_type, verification_status, verified_at, badge_asset_url, created_at")
        .eq("id", orgId)
        .single();

      if (!active) return;
      if (orgError || !org) {
        setError("Organization not found.");
        setLoading(false);
        return;
      }

      // Only show verified organizations publicly
      if (org.verification_status !== "verified") {
        setError("Organization not found.");
        setLoading(false);
        return;
      }

      setOrganization(org);

      // Load organization's datasets
      const { data: ds, error: dsError } = await supabase
        .from("platform_datasets")
        .select("*")
        .eq("owner_organization_id", orgId)
        .order("created_at", { ascending: false });

      if (!active) return;
      if (dsError) {
        setError(`Failed to load datasets: ${dsError.message}`);
        setLoading(false);
        return;
      }

      setDatasets((ds ?? []) as Dataset[]);
      setLoading(false);
    };

    void loadData();
    return () => { active = false; };
  }, [orgId]);

  const handleAccess = async (dataset: Dataset) => {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch(`/api/datasets/${dataset.id}/download`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
    });

    if (!response.ok) {
      const message = await response.text().catch(() => `Could not access ${dataset.file_name}.`);
      alert(message);
      return;
    }

    const { downloadUrl } = await response.json();
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
  };

  const handleRequestAccess = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !userId) return;
    
    // This is a placeholder - the actual request form is in DatasetCard
    // The DatasetCard component handles its own request form
  };

  if (loading) {
    return (
      <WorkspaceShell>
        <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1500px]">
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--color-ink)]"></div>
            </div>
          </div>
        </main>
      </WorkspaceShell>
    );
  }

  if (error || !organization) {
    return (
      <WorkspaceShell>
        <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1500px]">
            <div className="flex flex-col items-center justify-center min-h-[40vh] px-4 text-center">
              <div className="mb-4 text-[var(--color-ink)]/30 text-4xl">🏢</div>
              <h2 className="text-xl font-bold text-[var(--color-ink)] mb-2">Organization not found</h2>
              <p className="text-[var(--color-ink)]/70 max-w-md mb-6">This organization does not exist or is not publicly visible.</p>
              <Button asChild>
                <Link href="/search" className="min-h-[44px] min-w-[44px]">Browse catalogue</Link>
              </Button>
            </div>
          </div>
        </main>
      </WorkspaceShell>
    );
  }

  const isOwner = userOrgId === organization.id;

  return (
    <WorkspaceShell>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1500px] space-y-6">
          {/* Organization Header */}
          <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              {organization.badge_asset_url && (
                <img
                  src={organization.badge_asset_url}
                  alt=""
                  className="h-16 w-16 rounded-lg object-cover"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-[var(--color-ink)] text-balance">
                    {organization.canonical_name}
                  </h1>
                  <VerifiedBadge 
                    organizationId={organization.id}
                    verificationStatus={organization.verification_status}
                    badgeAssetUrl={organization.badge_asset_url ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/spatial-uploads/${organization.badge_asset_url}` : null}
                  />
                </div>
                <p className="mt-1 text-sm text-[var(--color-ink)]/70">
                  {TYPE_LABELS[organization.organization_type] || organization.organization_type}
                </p>
                <p className="text-xs text-[var(--color-ink)]/50">
                  Member since {new Date(organization.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            {isOwner && (
              <Button asChild>
                <Link href="/org-dashboard">Manage organization</Link>
              </Button>
            )}
          </section>

          {/* Datasets */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">
                Datasets ({datasets.length})
              </h2>
            </div>
            {bookmarkError && (
              <p role="alert" className="mt-3 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
                {bookmarkError}
              </p>
            )}

            {datasets.length === 0 ? (
              <div className="mt-4 border border-dashed border-[var(--color-pin)]/30 bg-[var(--color-surface)] rounded-xl px-4 py-10 text-center">
                <div className="mb-3 text-[var(--color-ink)]/30 text-3xl">📁</div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] mb-1">No datasets yet</h3>
                <p className="text-[var(--color-ink)]/70">This organization hasn't published any datasets.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3" role="list">
                {datasets.map((dataset) => {
                  // Find if current user has a request for this dataset
                  // This would come from the search page context in real usage
                  return (
                    <DatasetCard
                      key={dataset.id}
                      dataset={dataset}
                      request={undefined}
                      userId={userId}
                      userAccountCategory={null}
                      organization=""
                      requestingDataset={null}
                      requestForm={{ purpose: "", format: "", licenceAccepted: false }}
                      onRequestAccess={handleRequestAccess}
                      onAccess={handleAccess}
                      onSetRequestingDataset={() => {}}
                      onSetRequestForm={() => {}}
                      onSetOrganization={() => {}}
                      hasActiveGrant={false}
                      hasActiveSubscription={false}
                      isBookmarked={bookmarkedIds.has(dataset.id)}
                      bookmarkLoading={bookmarkLoading}
                      onBookmarkChange={setBookmarkStatus}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}