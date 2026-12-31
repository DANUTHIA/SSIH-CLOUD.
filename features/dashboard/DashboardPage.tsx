"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import { loadAck, saveAck, clearAck, type AckRecord } from "../../app/lib/ack-store";
import { AckStatus } from "../../components/ui/AckStatus";
import WorkspaceShell from "../../components/WorkspaceShell";
import { documentTypes, type DatasetFormat } from "../datasets/catalogue";
import DatasetFormatPicker from "../datasets/DatasetFormatPicker";
import DatasetCard from "./DatasetCard";
import { loadAccessFlags } from "../../app/lib/access-flags";
import { useDatasetBookmarks } from "./useDatasetBookmarks";
import { Card, SkeletonCard } from "@/components/ui";
import { EarningsSection } from "./EarningsSection";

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
  tags?: string[] | null;
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: DatasetFormat;
};

export default function Dashboard() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [activeSection, setActiveSection] = useState<"all" | "open">("all");
  const [filters, setFilters] = useState({
    keyword: "",
    documentType: "",
    year: "",
    county: "",
    format: "",
    organization: "",
    publisher: "",
    access: "",
  });
  const [requestingDataset, setRequestingDataset] = useState<Dataset | null>(null);
  const [requestForm, setRequestForm] = useState({ purpose: "", format: "", licenceAccepted: false });
  const [userAccountCategory, setUserAccountCategory] = useState<"student" | "researcher" | "professional" | "organization" | null>(null);
  const [ackRecord, setAckRecord] = useState<AckRecord | null>(null);

  const [accessFlags, setAccessFlags] = useState<Map<string, { hasActiveGrant: boolean; hasActiveSubscription: boolean }>>(new Map());
  const { bookmarkedIds, bookmarkError, bookmarkLoading, setBookmarkStatus } = useDatasetBookmarks(
    datasets.map((dataset) => dataset.id),
    userId,
  );
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    let active = true;
    const stored = loadAck("access-request");
    void Promise.resolve().then(() => {
      if (stored && active) setAckRecord(stored);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ackRecord) return;
    const request = requests.find((r) => r.id === ackRecord.id);
    if (request && request.status !== "pending") {
      clearAck("access-request");
      void Promise.resolve().then(() => setAckRecord(null));
    }
  }, [requests, ackRecord]);

  // Handle notice from route guard redirects (e.g. student bounced from /dashboard/upload)
  const noticeParam = searchParams.get("notice");

  useEffect(() => {
    let active = true;
    let requestRefreshTimer: number | undefined;
    const client = supabase;

    const loadCatalogue = async () => {
      try {
        const demoSession = getDemoSession();
        if (demoSession) {
          if (active) {
            setUserEmail(demoSession.email);
            setOrganization(demoSession.name);
            setLoadError("Sign in with an approved account to browse the live catalogue and request restricted data.");
          }
          return;
        }

        if (!client) {
          if (active) setLoadError("The catalogue is unavailable because Supabase is not configured.");
          return;
        }

        const { data: { user }, error: userError } = await client.auth.getUser();
        if (!active) return;
        if (userError) {
          setLoadError(`Could not verify your account: ${userError.message}`);
          return;
        }
        if (!user) {
          router.replace("/login");
          return;
        }

        setUserId(user.id);
        setUserEmail(user.email ?? "Authenticated user");

        const { data: userAuth, error: authError } = await client
          .from("user_authorizations")
          .select("account_category, organization_id, institution_name")
          .eq("user_id", user.id)
          .single();
        if (authError) {
          setLoadError(`Could not load your account authorization: ${authError.message}`);
          return;
        }
        setUserAccountCategory(userAuth.account_category as typeof userAccountCategory);
        setOrganization(userAuth.institution_name ?? "");

        const [datasetResult, requestResult] = await Promise.all([
          client.from("platform_datasets").select("*").order("created_at", { ascending: false }),
          client.from("dataset_access_requests").select("id, dataset_id, status, requested_format").eq("requester_id", user.id).order("created_at", { ascending: false }),
        ]);
        if (!active) return;
        if (datasetResult.error) {
          setLoadError(`Could not load the dataset catalogue: ${datasetResult.error.message}. Apply the dataset interoperability migration if it has not been installed.`);
          return;
        }
        if (requestResult.error) {
          setLoadError(`Could not load your access request statuses: ${requestResult.error.message}`);
          return;
        }

        setDatasets((datasetResult.data ?? []) as Dataset[]);
        setRequests((requestResult.data ?? []) as AccessRequest[]);

        const datasetRows = (datasetResult.data ?? []) as Dataset[];
        void loadAccessFlags(datasetRows, user.id, userAuth.organization_id ?? "").then((flags) => {
          if (active) setAccessFlags(flags);
        });
        requestRefreshTimer = window.setInterval(() => {
          void client.from("dataset_access_requests")
            .select("id, dataset_id, status, requested_format")
            .eq("requester_id", user.id)
            .order("created_at", { ascending: false })
            .then(({ data, error }) => {
              if (!active) return;
              if (error) {
                setLoadError(`Could not refresh your access request statuses: ${error.message}`);
                return;
              }
              setRequests((data ?? []) as AccessRequest[]);
            });
        }, 8000);
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Could not load the dataset catalogue.");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadCatalogue();
    return () => {
      active = false;
      if (requestRefreshTimer !== undefined) window.clearInterval(requestRefreshTimer);
    };
  }, [router]);

  const filteredDatasets = useMemo(() => datasets.filter((dataset) => {
    const keyword = filters.keyword.trim().toLowerCase();
    const matchesKeyword = !keyword || [
      dataset.title,
      dataset.document_type,
      dataset.year,
      dataset.county,
      dataset.format,
      dataset.owner_organization,
      dataset.publisher,
      dataset.description,
      ...(dataset.tags ?? []),
    ].join(" ").toLowerCase().includes(keyword);
    return matchesKeyword
      && (!filters.documentType || dataset.document_type === filters.documentType)
      && (!filters.year || String(dataset.year) === filters.year)
      && (!filters.county || dataset.county.toLowerCase().includes(filters.county.trim().toLowerCase()))
      && (!filters.format || dataset.format === filters.format)
      && (!filters.organization || dataset.owner_organization.toLowerCase().includes(filters.organization.trim().toLowerCase()))
      && (!filters.publisher || (dataset.publisher?.toLowerCase().includes(filters.publisher.trim().toLowerCase()) ?? false))
      && (!filters.access || dataset.access_level === filters.access)
      && (activeSection !== "open" || dataset.access_level === "open");
  }), [activeSection, datasets, filters]);

  const requestForDataset = (datasetId: string) => requests.find((request) => request.dataset_id === datasetId);

  const updateFilter = (key: keyof typeof filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const handleRequestAccess = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !requestingDataset || !userId) return;

    setStatusMessage("Sending access request...");
    const { data, error } = await supabase.from("dataset_access_requests").insert({
      dataset_id: requestingDataset.id,
      requester_id: userId,
      requester_organization: organization.trim(),
      requested_format: requestForm.format,
      intended_use: requestForm.purpose.trim(),
    }).select("id, dataset_id, status, requested_format").single();

    if (error) {
      setStatusMessage(`Request failed: ${error.message}`);
      return;
    }

    setRequests((current) => [...current.filter((request) => request.dataset_id !== requestingDataset.id), data as AccessRequest]);
    setStatusMessage(`Access request sent to ${requestingDataset.owner_organization}.`);
    const record: AckRecord = {
      kind: "access-request",
      id: data.id,
      summary: `Access request sent to ${requestingDataset.owner_organization}.`,
      receivedAt: new Date().toISOString(),
      whatNext: [
        "Your access request is pending review by the dataset owner.",
        "You will see the decision in this dashboard once it is reviewed.",
      ],
      datasetId: requestingDataset.id,
    };
    saveAck(record);
    setAckRecord(record);
    setRequestingDataset(null);
    setRequestForm({ purpose: "", format: "", licenceAccepted: false });
  };

  const handleAccess = async (dataset: Dataset) => {
    if (!supabase) return;
    setStatusMessage(`Preparing ${dataset.file_name}...`);

    // Server is the source of truth for access and signs the download URL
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
      setStatusMessage(message);
      return;
    }

    const { downloadUrl } = await response.json();
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
    setStatusMessage(`Opened ${dataset.file_name}. Download link valid for 1 hour.`);
  };

  const handleLogout = async () => {
    clearDemoSession();
    if (supabase) await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[var(--color-pin)]/20 pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">National spatial data infrastructure</p>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Dataset catalogue</h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--color-ink)]/70 text-pretty">Browse open public data or request owner approval for restricted datasets. Metadata and format are shown for every record.</p>
            </div>
            {userAccountCategory !== null && userAccountCategory !== "student" && userAccountCategory !== "researcher" && (
              <Link href="/dashboard/upload" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[var(--color-ink)]">
                Upload data · Manage requests
              </Link>
            )}
          </section>

          {userAccountCategory === "professional" && <EarningsSection />}

          <Card>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dataset catalogue sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "all"}
                aria-controls="all-panel"
                id="all-tab"
                onClick={() => setActiveSection("all")}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${activeSection === "all" ? "bg-[var(--color-ink)] text-[var(--color-cream)]" : "bg-[var(--color-cream)] text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"}`}
              >
                All datasets
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "open"}
                aria-controls="open-panel"
                id="open-tab"
                onClick={() => setActiveSection("open")}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${activeSection === "open" ? "bg-[var(--color-pin)] text-[var(--color-cream)]" : "bg-[var(--color-cream)] text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"}`}
              >
                Open Data · Public documents
              </button>
            </div>
            {activeSection === "open" && (
              <p className="mt-3 text-sm text-[var(--color-ink)]/70 text-pretty">
                Open government plans, CIDPs, reports, and public datasets are available to everyone without an access request or fee.
              </p>
            )}
          </Card>

          {loadError && (
            <p role="alert" className="rounded-md border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{loadError}</p>
          )}
          {(statusMessage || noticeParam) && (
            <p role="status" className="rounded-md border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{statusMessage ? statusMessage : decodeURIComponent(noticeParam ?? "")}</p>
            )}
          {ackRecord && <AckStatus record={ackRecord} onDismiss={() => { clearAck("access-request"); setAckRecord(null); }} />}
          {bookmarkError && <p role="alert" className="rounded-md border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{bookmarkError}</p>}

          <section aria-label="Catalogue filters" className="grid gap-3 border border-[var(--color-pin)]/20 bg-[var(--color-cream)] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label htmlFor="filter-keyword" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Keyword
              <input
                id="filter-keyword"
                value={filters.keyword}
                onChange={(event) => updateFilter("keyword", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
                placeholder="Title, description, keyword"
              />
            </label>
            <label htmlFor="filter-documentType" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Document type
              <select
                id="filter-documentType"
                value={filters.documentType}
                onChange={(event) => updateFilter("documentType", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
              >
                <option value="">All document types</option>
                {documentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label htmlFor="filter-year" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Year
              <select
                id="filter-year"
                value={filters.year}
                onChange={(event) => updateFilter("year", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
              >
                <option value="">All years</option>
                {Array.from(new Set(datasets.map((dataset) => dataset.year))).sort((a, b) => b - a).map((year) => <option key={year}>{year}</option>)}
              </select>
            </label>
            <label htmlFor="filter-county" className="text-xs font-semibold text-[var(--color-ink)]/70">
              County / location
              <input
                id="filter-county"
                value={filters.county}
                onChange={(event) => updateFilter("county", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
                placeholder="e.g. Kisumu"
              />
            </label>
            <DatasetFormatPicker
              id="filter-format"
              label="Data format"
              value={filters.format}
              onChange={(format) => updateFilter("format", format)}
              placeholder="All formats"
            />
            <label htmlFor="filter-organization" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Uploader / organization
              <input
                id="filter-organization"
                value={filters.organization}
                onChange={(event) => updateFilter("organization", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
                placeholder="Organization name"
              />
            </label>
            <label htmlFor="filter-publisher" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Publisher
              <input
                id="filter-publisher"
                value={filters.publisher}
                onChange={(event) => updateFilter("publisher", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
                placeholder="Publisher name"
              />
            </label>
            <label htmlFor="filter-access" className="text-xs font-semibold text-[var(--color-ink)]/70">
              Access level
              <select
                id="filter-access"
                value={filters.access}
                onChange={(event) => updateFilter("access", event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
              >
                <option value="">Open and Restricted</option>
                <option value="open">Open</option>
                <option value="restricted">Restricted</option>
              </select>
            </label>
          </section>

          <section className="space-y-3" aria-label={activeSection === "open" ? "Open datasets" : "All datasets"}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">{activeSection === "open" ? "Open Data" : "All datasets"}</h2>
              <span className="text-xs text-[var(--color-ink)]/50 tabular-nums">{isLoading ? "Loading…" : `${filteredDatasets.length} records`}</span>
            </div>
            {isLoading ? (
              <div className="space-y-3" aria-label="Loading dataset catalogue">
                <SkeletonCard lines={3} />
                <SkeletonCard lines={3} />
              </div>
            ) : filteredDatasets.map((dataset) => {
              const request = requestForDataset(dataset.id);
              const flags = accessFlags.get(dataset.id);
              return (
                <DatasetCard
                  key={dataset.id}
                  dataset={dataset}
                  request={request}
                  userId={userId}
                  userAccountCategory={userAccountCategory}
                  organization={organization}
                  requestingDataset={requestingDataset}
                  requestForm={requestForm}
                  onRequestAccess={handleRequestAccess}
                  onAccess={handleAccess}
                  onSetRequestingDataset={setRequestingDataset}
                  onSetRequestForm={setRequestForm}
                  onSetOrganization={setOrganization}
                  hasActiveGrant={flags?.hasActiveGrant ?? false}
                  hasActiveSubscription={flags?.hasActiveSubscription ?? false}
                  isBookmarked={bookmarkedIds.has(dataset.id)}
                  bookmarkLoading={bookmarkLoading}
                  onBookmarkChange={setBookmarkStatus}
                />
              );
            })}
            {!isLoading && filteredDatasets.length === 0 && (
              <div className="border border-dashed border-[var(--color-pin)]/30 bg-[var(--color-cream)] rounded-xl px-4 py-10 text-center">
                <p className="text-sm text-[var(--color-ink)]/70">
                  {loadError ? "Catalogue data is unavailable until the database migration is applied." : "No datasets match the selected filters."}
                </p>
                {!loadError && (
                  <button
                    type="button"
                    onClick={() => setFilters({ keyword: "", documentType: "", year: "", county: "", format: "", organization: "", publisher: "", access: "" })}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)]"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}