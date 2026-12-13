"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { datasetFormats, documentTypes, type DatasetFormat } from "../../features/datasets/catalogue";
import DatasetCard from "../../features/dashboard/DatasetCard";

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
  access_level: "open" | "restricted";
  access_conditions: Record<string, boolean>;
  file_name: string;
  storage_path: string;
  cover_image_path: string | null;
  version: string | null;
  publisher: string | null;
  preview_assets: any;
  preview_status: string;
  extent: any;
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
  geom?: GeoJSON.Geometry;
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: DatasetFormat;
};

type SpatialSearchResult = {
  results: Dataset[];
  total: number;
  limit: number;
  offset: number;
};

export default function SpatialSearchPage() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [loadError, setLoadError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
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
  const [spatialFilter, setSpatialFilter] = useState<GeoJSON.Polygon | GeoJSON.MultiPolygon | null>(null);
  const [drawMode, setDrawMode] = useState<"none" | "rectangle" | "polygon">("none");
  const [isSearching, setIsSearching] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(0);
  const router = useRouter();

  const performSpatialSearch = useCallback(async () => {
    if (!supabase || !userId) return;
    if (!spatialFilter) return;

    setIsSearching(true);
    setStatusMessage("Searching datasets in area...");

    try {
      const response = await fetch("/api/search/spatial", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          geometry: spatialFilter,
          filters: {
            documentType: filters.documentType || undefined,
            year: filters.year ? parseInt(filters.year) : undefined,
            county: filters.county || undefined,
            format: filters.format || undefined,
            organization: filters.organization || undefined,
            publisher: filters.publisher || undefined,
            access: filters.access || undefined,
            keyword: filters.keyword || undefined,
          },
          limit: 50,
          offset: searchPage * 50,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: "Search failed" }));
        throw new Error(error.error || "Spatial search failed");
      }

      const data: SpatialSearchResult = await response.json();
      setDatasets(data.results);
      setSearchTotal(data.total);
      setStatusMessage(`Found ${data.total} dataset(s) in the selected area.`);
    } catch (e) {
      setStatusMessage(`Search error: ${e instanceof Error ? e.message : "Unknown error"}`);
    } finally {
      setIsSearching(false);
    }
  }, [supabase, userId, spatialFilter, filters, searchPage]);

  useEffect(() => {
    if (spatialFilter) {
      performSpatialSearch();
    } else {
      setDatasets([]);
      setSearchTotal(0);
    }
  }, [performSpatialSearch]);

  useEffect(() => {
    let active = true;
    let requestRefreshTimer: number | undefined;
    const client = supabase;

    const loadCatalogue = async () => {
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
      const metadataOrganization = user.user_metadata?.organization_name;
      setOrganization(typeof metadataOrganization === "string" ? metadataOrganization : "");

      // Fetch user's account category
      const { data: userAuth } = await client
        .from("user_authorizations")
        .select("account_category")
        .eq("user_id", user.id)
        .single();
      setUserAccountCategory(userAuth?.account_category ?? "professional");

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
    };

    void loadCatalogue();
    return () => {
      active = false;
      if (requestRefreshTimer !== undefined) window.clearInterval(requestRefreshTimer);
    };
  }, [router]);

  const updateFilter = (key: keyof typeof filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setSearchPage(0);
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

  const requestForDataset = (datasetId: string) => requests.find((request) => request.dataset_id === datasetId);

  const clearSpatialFilter = () => {
    setSpatialFilter(null);
    setDrawMode("none");
    setSearchPage(0);
  };

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[#1E7A55]/20 pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Spatial search</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#0D3C25] text-balance">Search datasets by location</h1>
              <p className="mt-1 max-w-2xl text-sm text-[#0D3C25]/70 text-pretty">Draw an area on the map to find datasets that intersect with it. Combine with text and metadata filters for precise results.</p>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
            {/* Filters sidebar */}
            <aside className="space-y-4 overflow-y-auto max-h-[calc(100vh-8rem)] p-4 border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-xl sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0D3C25]">Filters</h2>
                <button
                  onClick={() => { setFilters({ keyword: "", documentType: "", year: "", county: "", format: "", organization: "", publisher: "", access: "" }); clearSpatialFilter(); }}
                  className="text-xs font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                >
                  Clear all
                </button>
              </div>

              <div className="space-y-3">
                <label htmlFor="search-keyword" className="text-xs font-semibold text-[#0D3C25]/70">
                  Keyword
                  <input
                    id="search-keyword"
                    value={filters.keyword}
                    onChange={(e) => updateFilter("keyword", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="Title, description, keyword"
                  />
                </label>
                <label htmlFor="search-documentType" className="text-xs font-semibold text-[#0D3C25]/70">
                  Document type
                  <select
                    id="search-documentType"
                    value={filters.documentType}
                    onChange={(e) => updateFilter("documentType", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                  >
                    <option value="">All document types</option>
                    {documentTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label htmlFor="search-year" className="text-xs font-semibold text-[#0D3C25]/70">
                  Year
                  <select
                    id="search-year"
                    value={filters.year}
                    onChange={(e) => updateFilter("year", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                  >
                    <option value="">All years</option>
                    {Array.from(new Set(datasets.map((d) => d.year))).sort((a, b) => b - a).map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label htmlFor="search-county" className="text-xs font-semibold text-[#0D3C25]/70">
                  County / location
                  <input
                    id="search-county"
                    value={filters.county}
                    onChange={(e) => updateFilter("county", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="e.g. Kisumu"
                  />
                </label>
                <label htmlFor="search-format" className="text-xs font-semibold text-[#0D3C25]/70">
                  Data format
                  <select
                    id="search-format"
                    value={filters.format}
                    onChange={(e) => updateFilter("format", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                  >
                    <option value="">All formats</option>
                    {datasetFormats.map((format) => <option key={format.value}>{format.value}</option>)}
                  </select>
                </label>
                <label htmlFor="search-organization" className="text-xs font-semibold text-[#0D3C25]/70">
                  Uploader / organization
                  <input
                    id="search-organization"
                    value={filters.organization}
                    onChange={(e) => updateFilter("organization", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="Organization name"
                  />
                </label>
                <label htmlFor="search-publisher" className="text-xs font-semibold text-[#0D3C25]/70">
                  Publisher
                  <input
                    id="search-publisher"
                    value={filters.publisher}
                    onChange={(e) => updateFilter("publisher", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                    placeholder="Publisher name"
                  />
                </label>
                <label htmlFor="search-access" className="text-xs font-semibold text-[#0D3C25]/70">
                  Access level
                  <select
                    id="search-access"
                    value={filters.access}
                    onChange={(e) => updateFilter("access", e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
                  >
                    <option value="">Open and Restricted</option>
                    <option value="open">Open</option>
                    <option value="restricted">Restricted</option>
                  </select>
                </label>
              </div>

              <div className="pt-4 border-t border-[#1E7A55]/20">
                <h3 className="text-sm font-bold text-[#0D3C25] mb-3">Spatial filter</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => setDrawMode("rectangle")}
                    disabled={drawMode !== "none"}
                    className={`flex-1 h-10 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] ${drawMode === "rectangle" ? "bg-[#0D3C25] text-[#F7F4EC] border-[#0D3C25]" : "text-[#0D3C25]/70 border-[#1E7A55]/30 hover:bg-[#0D3C25]/5"}`}
                    aria-pressed={drawMode === "rectangle"}
                  >
                    Draw rectangle
                  </button>
                  <button
                    onClick={() => setDrawMode("polygon")}
                    disabled={drawMode !== "none"}
                    className={`flex-1 h-10 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] ${drawMode === "polygon" ? "bg-[#0D3C25] text-[#F7F4EC] border-[#0D3C25]" : "text-[#0D3C25]/70 border-[#1E7A55]/30 hover:bg-[#0D3C25]/5"}`}
                    aria-pressed={drawMode === "polygon"}
                  >
                    Draw polygon
                  </button>
                </div>
                {drawMode !== "none" && (
                  <button
                    onClick={clearSpatialFilter}
                    className="mt-2 w-full h-10 rounded-lg border border-[#62F8B3]/40 bg-[#F7F4EC] text-[#1E7A55] text-xs font-semibold transition-colors duration-200 hover:bg-[#62F8B3]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                  >
                    Clear spatial filter
                  </button>
                )}
                {spatialFilter && (
                  <p className="mt-2 text-xs text-[#1E7A55]">Spatial filter active — {drawMode} drawn</p>
                )}
                <div className="mt-3 h-64 rounded-lg border border-[#1E7A55]/20 bg-[#F7F4EC] flex items-center justify-center text-[#0D3C25]/50 text-sm" aria-label="Map drawing area placeholder - Leaflet/MapLibre integration pending">
                  Map drawing area (map integration pending)
                </div>
              </div>
            </aside>

            {/* Results */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0D3C25]">Search results</h2>
                <span className="text-xs text-[#0D3C25]/50 tabular-nums">{searchTotal || datasets.length} record(s)</span>
              </div>
              {loadError && <p role="alert" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{loadError}</p>}
              {statusMessage && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{statusMessage}</p>}
              {isSearching && <div className="h-2 bg-[#62F8B3]/20 animate-pulse" aria-hidden="true" />}
              {datasets.map((dataset) => {
                const request = requestForDataset(dataset.id);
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
                  />
                );
              })}
              {datasets.length === 0 && !isSearching && (
                <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl px-4 py-10 text-center">
                  <p className="text-sm text-[#0D3C25]/70">{loadError ? "Catalogue data is unavailable until the database migration is applied." : spatialFilter ? "No datasets found in the selected area." : "Draw a spatial filter to search for datasets."}</p>
                  {!loadError && !spatialFilter && (
                    <button
                      type="button"
                      onClick={() => { setFilters({ keyword: "", documentType: "", year: "", county: "", format: "", organization: "", publisher: "", access: "" }); clearSpatialFilter(); }}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1E7A55] hover:text-[#0D3C25]"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      Clear filters
                    </button>
                  )}
                </div>
              )}
              {searchTotal > 50 && (
                <div className="flex items-center justify-center gap-2">
                  <Button variant="ghost" size="sm" disabled={searchPage === 0} onClick={() => setSearchPage(p => p - 1)}>Previous</Button>
                  <span className="text-xs text-[#0D3C25]/50">Page {searchPage + 1}</span>
                  <Button variant="ghost" size="sm" disabled={(searchPage + 1) * 50 >= searchTotal} onClick={() => setSearchPage(p => p + 1)}>Next</Button>
                </div>
              )}
            </section>
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}