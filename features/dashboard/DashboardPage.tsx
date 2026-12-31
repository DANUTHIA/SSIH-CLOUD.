"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent, ReactElement } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import { loadAck, saveAck, clearAck, type AckRecord } from "../../app/lib/ack-store";
import { AckStatus } from "../../components/ui/AckStatus";
import WorkspaceShell from "../../components/WorkspaceShell";
import { documentTypes, type DatasetFormat } from "../datasets/catalogue";
import DatasetFormatPicker from "../datasets/DatasetFormatPicker";
import SearchResultCard from "./SearchResultCard";
import { useDatasetBookmarks } from "./useDatasetBookmarks";
import { Modal } from "@/components/ui/Modal";
import { loadAccessFlags } from "../../app/lib/access-flags";
import { SkeletonCard } from "@/components/ui";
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
    themeId: "",
    subThemeId: "",
    year: "",
    county: "",
    format: "",
    organization: "",
    publisher: "",
    access: "",
    pricing: "",
  });
  const [requestingDataset, setRequestingDataset] = useState<Dataset | null>(null);
  const [requestForm, setRequestForm] = useState({ purpose: "", format: "", licenceAccepted: false });
  const [userAccountCategory, setUserAccountCategory] = useState<"student" | "researcher" | "professional" | "organization" | null>(null);
  const [ackRecord, setAckRecord] = useState<AckRecord | null>(null);
  const [showFilters, setShowFilters] = useState(false);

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
      && (!filters.pricing || dataset.pricing_model === filters.pricing)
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

  const hasActiveFilters = Object.values(filters).some((v) => v !== "");
  const activeFilterCount = Object.values(filters).filter((value) => value !== "").length;

  const pillChipClasses = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-full px-4 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] motion-reduce:transition-none ${
      active ? "bg-[#62F8B3] text-[#0D3C25]" : "bg-[#F7F4EC] text-[#0D3C25] hover:bg-[#F7F4EC]/10"
    }`;

  const quickFilterChip = (key: "access" | "pricing", value: string, label: string) => {
    const active = filters[key] === value;
    return (
      <button
        key={`${key}-${value}`}
        type="button"
        aria-pressed={active}
        onClick={() => { updateFilter(key, value); }}
        className={pillChipClasses(active)}
      >
        {label}
      </button>
    );
  };

  const activeFilterChips = () => {
    const labelMap: Record<string, string> = {
      keyword: "Keyword",
      documentType: "Document type",
      themeId: "Theme",
      subThemeId: "Sub-theme",
      access: "Access",
      pricing: "Pricing",
      county: "County",
      format: "Format",
      year: "Year",
      organization: "Organization",
      publisher: "Publisher",
    };
    return Object.entries(filters).reduce((acc, [key, value]) => {
      if (!value) return acc;
      acc.push(
        <div
          key={key}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25] transition-colors duration-200 motion-reduce:transition-none"
        >
          <span>{labelMap[key] ?? key}: {value}</span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              updateFilter(key as keyof typeof filters, "");
            }}
            aria-label={`Remove ${labelMap[key] ?? key} filter`}
            className="self-stretch min-h-[44px] min-w-[44px] flex items-center justify-center px-1 text-[#0D3C25]/60 hover:text-[#0D3C25] transition-colors"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      );
      return acc;
    }, [] as ReactElement[]);
  };

  const clearAllFilters = () => {
    setFilters({ keyword: "", documentType: "", themeId: "", subThemeId: "", year: "", county: "", format: "", organization: "", publisher: "", access: "", pricing: "" });
  };

  const closeFilters = () => setShowFilters(false);

  const filterField = (label: string, id: string, element: ReactElement) => (
    <label htmlFor={id} className="block text-xs font-semibold text-[var(--color-ink)]">
      {label}
      {element}
    </label>
  );

  const filterSelect = (
    id: string,
    value: string,
    onChange: (e: ChangeEvent<HTMLSelectElement>) => void,
    options: Array<{ value: string; label: string }>,
    placeholder: string
  ) => (
    <select
      id={id}
      value={value}
      onChange={onChange}
      className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 min-h-[44px]"
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  );

  const filterInput = (id: string, value: string, onChange: (e: ChangeEvent<HTMLInputElement>) => void, placeholder?: string) => (
    <input
      id={id}
      value={value}
      onChange={onChange}
      className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 min-h-[44px]"
      placeholder={placeholder}
    />
  );

  const renderFilterFields = (prefix: string) => (
    <>
      {filterField("Keyword", `${prefix}-keyword`, filterInput(`${prefix}-keyword`, filters.keyword, (e) => updateFilter("keyword", e.target.value), "Title, description, keyword"))}
      {filterField("Document type", `${prefix}-documentType`, filterSelect(
        `${prefix}-documentType`,
        filters.documentType,
        (e) => updateFilter("documentType", e.target.value),
        documentTypes.map((t) => ({ value: t, label: t })),
        "All document types"
      ))}
      {filterField("Access level", `${prefix}-access`, filterSelect(`${prefix}-access`, filters.access, (e) => updateFilter("access", e.target.value), [{ value: "open", label: "Open" }, { value: "restricted", label: "Restricted" }], "Open and restricted"))}
      {filterField("Pricing", `${prefix}-pricing`, filterSelect(`${prefix}-pricing`, filters.pricing, (e) => updateFilter("pricing", e.target.value), [{ value: "free", label: "Free" }, { value: "fixed", label: "Fixed price" }, { value: "subscription", label: "Subscription" }], "All pricing"))}
      {filterField("County / location", `${prefix}-county`, filterInput(`${prefix}-county`, filters.county, (e) => updateFilter("county", e.target.value), "e.g. Kisumu"))}
      <DatasetFormatPicker
        id={`${prefix}-format`}
        label="Data format"
        value={filters.format}
        onChange={(format) => updateFilter("format", format)}
        placeholder="All formats"
      />
      {filterField("Year", `${prefix}-year`, filterSelect(`${prefix}-year`, filters.year, (e) => updateFilter("year", e.target.value), Array.from(new Set(datasets.map((d) => d.year))).sort((a, b) => b - a).map((year) => ({ value: String(year), label: String(year) })), "All years"))}
      {filterField("Uploaded by", `${prefix}-organization`, filterInput(`${prefix}-organization`, filters.organization, (e) => updateFilter("organization", e.target.value), "Organization name"))}
      {filterField("Publisher", `${prefix}-publisher`, filterInput(`${prefix}-publisher`, filters.publisher, (e) => updateFilter("publisher", e.target.value), "Publisher name"))}
    </>
  );

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100dvh-4rem)] px-4 py-5 sm:px-6 lg:px-8 bg-[#0D3C25] text-[#F7F4EC]">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">

          {/* Hero search */}
          <section className="rounded-3xl border border-[#F7F4EC]/10 bg-[#F7F4EC]/[0.06] px-5 py-7 sm:px-10 sm:py-9">
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.18em] text-[#F7F4EC]/80">
                SSIH CATALOGUE · {filteredDatasets.length} DATASETS
              </p>
              <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif" }} className="text-[#F7F4EC] text-3xl sm:text-5xl text-balance">
                Find Kenya&apos;s data.
              </h1>
              <form role="search" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); }} className="relative mt-5">
                <label className="sr-only" htmlFor="search-keyword">Search title, description, county…</label>
                <input
                  id="search-keyword"
                  value={filters.keyword}
                  onChange={(e) => updateFilter("keyword", e.target.value)}
                  placeholder="Search title, description, county..."
                  className="h-12 w-full rounded-full bg-[#F7F4EC] pl-12 pr-14 text-base text-[#0D3C25] placeholder:text-[#0D3C25]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#62F8B3]"
                />
                <svg aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#0D3C25]/60" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M21 21l-4.3-4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <button type="submit" aria-label="Search catalogue" className="relative z-10 absolute right-2 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#62F8B3] text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none">
                  <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </form>
              <p className="text-xs text-[#F7F4EC]/70 text-pretty">Browse open public data or request owner approval for restricted datasets.</p>
            </div>
            {userAccountCategory !== null && userAccountCategory !== "student" && userAccountCategory !== "researcher" && (
              <div className="mt-4">
                <Link href="/dashboard/upload" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#62F8B3] px-4 text-xs font-semibold uppercase tracking-wide text-[#0D3C25] transition-colors duration-200 hover:bg-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                  Upload data · Manage requests
                </Link>
              </div>
            )}
          </section>

          {/* Filter chips */}
          <div className="flex flex-wrap items-center gap-2">
            {quickFilterChip("access", "open", "Open")}
            {quickFilterChip("access", "restricted", "Restricted")}
            {quickFilterChip("pricing", "free", "Free")}
            {quickFilterChip("pricing", "fixed", "Fixed price")}
            {quickFilterChip("pricing", "subscription", "Subscription")}
            <button
              type="button"
              onClick={() => setShowFilters(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#62F8B3]/40 bg-[#F7F4EC] px-4 text-xs font-semibold text-[#0D3C25] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
              aria-expanded={showFilters}
              aria-label={`More filters${activeFilterCount ? `, ${activeFilterCount} active` : ""}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-2 2v-6.586a1 1 0 00-.293-.707L4.293 7.293A1 1 0 014 6.586V4z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              More filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {activeFilterChips()}
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-11 min-w-[44px] items-center justify-center gap-1 rounded-full border border-[#F7F4EC]/30 px-4 text-xs font-semibold text-[#F7F4EC] hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Dataset catalogue sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === "all"}
              aria-controls="all-panel"
              id="all-tab"
              onClick={() => setActiveSection("all")}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] motion-reduce:transition-none ${activeSection === "all" ? "bg-[#62F8B3] text-[#0D3C25]" : "border border-[#F7F4EC]/30 text-[#F7F4EC] hover:bg-[#F7F4EC]/10"}`}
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
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] motion-reduce:transition-none ${activeSection === "open" ? "bg-[#62F8B3] text-[#0D3C25]" : "border border-[#F7F4EC]/30 text-[#F7F4EC] hover:bg-[#F7F4EC]/10"}`}
            >
              Open Data · Public documents
            </button>
          </div>
          {activeSection === "open" && (
            <p className="text-xs text-[#F7F4EC]/70 text-pretty">
              Open government plans, CIDPs, reports, and public datasets are available to everyone without an access request or fee.
            </p>
          )}

          {userAccountCategory === "professional" && <EarningsSection />}

          {loadError && (
            <p role="alert" className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#F7F4EC]">{loadError}</p>
          )}
          {(statusMessage || noticeParam) && (
            <p role="status" className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#F7F4EC]">{statusMessage ? statusMessage : decodeURIComponent(noticeParam ?? "")}</p>
            )}
          {ackRecord && <AckStatus record={ackRecord} onDismiss={() => { clearAck("access-request"); setAckRecord(null); }} />}
          {bookmarkError && <p role="alert" className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#F7F4EC]">{bookmarkError}</p>}

          {/* Results */}
          <section aria-label="Catalogue results" className="space-y-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F7F4EC]/70">{activeSection === "open" ? "Open Data" : "All datasets"}</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#F7F4EC]/70 tabular-nums">{isLoading ? "Loading…" : `${filteredDatasets.length} records`}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 min-w-0">
            {isLoading ? (
              <div className="space-y-3" aria-label="Loading dataset catalogue">
                <SkeletonCard lines={3} />
                <SkeletonCard lines={3} />
              </div>
            ) : filteredDatasets.map((dataset) => {
              const request = requestForDataset(dataset.id);
              const flags = accessFlags.get(dataset.id);
              const hasAccess = (flags?.hasActiveGrant ?? false) || (flags?.hasActiveSubscription ?? false) || request?.status === "approved";
              const isBookmarked = bookmarkedIds.has(dataset.id);
              const canRequest = dataset.access_level === "restricted" && !hasAccess && request?.status !== "pending";

              return (
                <div key={dataset.id} className="grid grid-cols-1 gap-1">
                  <SearchResultCard dataset={dataset} />
                  <div className="flex flex-wrap items-center gap-2 px-1">
                    {canRequest && (
                      <button
                        type="button"
                        onClick={() => setRequestingDataset(dataset)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 text-[10px] font-semibold uppercase tracking-wide text-[#62F8B3] hover:bg-[#62F8B3]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
                        aria-label={`Request access to ${dataset.title}`}
                      >
                        Request access
                      </button>
                    )}
                    {hasAccess && (
                      <button
                        type="button"
                        onClick={() => void handleAccess(dataset)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#62F8B3] px-3 text-[10px] font-semibold uppercase tracking-wide text-[#0D3C25] hover:bg-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
                        aria-label={`Access or download ${dataset.title}`}
                      >
                        Access / Download
                      </button>
                    )}
                    {request?.status === "pending" && (
                      <span className="inline-flex min-h-9 items-center rounded-full border border-[#F7F4EC]/30 bg-[#0D3C25] px-3 text-[10px] font-semibold text-[#F7F4EC]/70" aria-live="polite">
                        Request pending
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setBookmarkStatus(dataset.id, !isBookmarked)}
                      disabled={bookmarkLoading}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[#F7F4EC]/30 bg-transparent px-1 text-[#F7F4EC]/70 hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={isBookmarked ? `Remove bookmark for ${dataset.title}` : `Bookmark ${dataset.title}`}
                      aria-pressed={isBookmarked}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
            {!isLoading && filteredDatasets.length === 0 && (
              <div className="rounded-xl border border-[#F7F4EC]/10 bg-[#F7F4EC]/[0.04] px-4 py-10 text-center space-y-4">
                <p className="text-sm text-[#F7F4EC]/70">{loadError ? "Catalogue data is unavailable until the database migration is applied." : "No datasets match the selected filters."}</p>
                {!loadError && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-3 min-h-[44px] min-w-[44px] inline-flex items-center gap-1 text-xs font-semibold text-[#F7F4EC]/70 hover:text-[#F7F4EC] transition-colors"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </section>

          {/* More filters panel — retains every filter with its current selection */}
          <Modal
            isOpen={showFilters}
            onClose={closeFilters}
            title="More filters"
            description="Results update as you change filters."
            size="full"
            showCloseButton={false}
            className="!fixed !inset-y-0 !right-0 !left-auto !top-0 !h-[100dvh] !w-[min(360px,92vw)] !max-w-[92vw] !overflow-y-auto !rounded-none"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                {renderFilterFields("mobile")}
              </div>
              <div className="sticky bottom-0 -mx-5 border-t border-[var(--color-pin)]/20 bg-[#F7F4EC] px-5 py-3">
                <button
                  type="button"
                  onClick={closeFilters}
                  className="min-h-[44px] w-full rounded-lg bg-[#0D3C25] px-4 text-sm font-semibold text-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                >
                  Done
                </button>
              </div>
            </div>
          </Modal>

          {/* Access request modal */}
          {requestingDataset && (
            <Modal
              isOpen={true}
              onClose={() => { setRequestingDataset(null); setRequestForm({ purpose: "", format: "", licenceAccepted: false }); }}
              title="Request access"
              description={`Requesting access from ${requestingDataset.owner_organization} for ${requestingDataset.title} (${requestingDataset.format}). The owner will review your organization, purpose, and any access conditions.`}
              size="lg"
              showCloseButton={true}
            >
              <form onSubmit={handleRequestAccess} className="space-y-4">
                {/* Licence acceptance */}
                {requestingDataset.licence && (
                  <fieldset className="space-y-2 border border-[#F7F4EC]/20 p-4 rounded-lg" aria-describedby="licence-desc">
                    <legend className="text-xs font-semibold text-[#F7F4EC]">Licence terms · must accept to proceed</legend>
                    <p id="licence-desc" className="text-xs text-[#F7F4EC]"><strong>{requestingDataset.licence}</strong>{requestingDataset.custom_licence_terms && ` · ${requestingDataset.custom_licence_terms}`}</p>
                    <label className="flex items-center gap-2 text-xs text-[#F7F4EC]">
                      <input
                        type="checkbox"
                        required
                        checked={requestForm.licenceAccepted}
                        onChange={(event) => setRequestForm({ ...requestForm, licenceAccepted: event.target.checked })}
                        className="h-4 w-4 rounded border-[#F7F4EC]/30 text-[#0D3C25] focus:ring-2 focus:ring-[#62F8B3]/20"
                        aria-describedby="licence-desc"
                      />
                      I have read and accept the licence terms above
                    </label>
                  </fieldset>
                )}

                <label htmlFor="org-modal" className="block text-xs font-semibold text-[#F7F4EC]">
                  Requesting organization
                  <input
                    id="org-modal"
                    required
                    minLength={2}
                    value={organization}
                    onChange={(event) => setOrganization(event.target.value)}
                    className="mt-1 h-11 w-full rounded-lg border border-[#F7F4EC]/30 bg-[#0D3C25] px-3 text-xs text-[#F7F4EC] placeholder:text-[#F7F4EC]/50 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="Your organization or institution"
                  />
                </label>

                <div>
                  <DatasetFormatPicker
                    id="format-modal"
                    label="Format compatibility"
                    required
                    value={requestForm.format}
                    onChange={(format) => setRequestForm({ ...requestForm, format })}
                    placeholder="Choose a format"
                  />
                  <span className="mt-1 block font-normal text-xs text-[#F7F4EC]/70">{requestForm.format === requestingDataset.format ? "Compatible: exact format match." : `Not an exact match; dataset is ${requestingDataset.format}.`}</span>
                </div>

                <label htmlFor="purpose-modal" className="block text-xs font-semibold text-[#F7F4EC]">
                  Intended use
                  <textarea
                    id="purpose-modal"
                    required
                    minLength={5}
                    value={requestForm.purpose}
                    onChange={(event) => setRequestForm({ ...requestForm, purpose: event.target.value })}
                    className="mt-1 min-h-20 w-full rounded-lg border border-[#F7F4EC]/30 bg-[#0D3C25] p-3 text-xs text-[#F7F4EC] placeholder:text-[#F7F4EC]/50 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="Explain how you intend to use this dataset."
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={requestingDataset.licence ? (requestForm.licenceAccepted ? false : true) : false}
                    className="min-h-11 flex-1 items-center justify-center rounded-lg bg-[#62F8B3] px-4 text-xs font-semibold uppercase tracking-wide text-[#0D3C25] transition-colors duration-200 hover:bg-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#62F8B3]"
                  >
                    Send access request
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRequestingDataset(null); setRequestForm({ purpose: "", format: "", licenceAccepted: false }); }}
                    className="min-h-11 flex-1 items-center justify-center rounded-lg border border-[#F7F4EC]/30 bg-transparent px-4 text-xs font-semibold text-[#F7F4EC] hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </Modal>
          )}
        </div>
      </main>
    </WorkspaceShell>
  );
}