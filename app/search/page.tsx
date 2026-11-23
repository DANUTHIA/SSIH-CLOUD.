"use client";

import { useEffect, useMemo, useState } from "react";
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
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: DatasetFormat;
};

const fieldClass = "mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]";
const buttonClass = "inline-flex min-h-9 items-center justify-center rounded bg-[#006194] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-50";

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
  const [userAccountCategory, setUserAccountCategory] = useState<"student" | "researcher" | "professional" | null>(null);
  const [spatialFilter, setSpatialFilter] = useState<GeoJSON.Polygon | null>(null);
  const [drawMode, setDrawMode] = useState<"none" | "rectangle" | "polygon">("none");
  const router = useRouter();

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

  const filteredDatasets = useMemo(() => {
    return datasets.filter((dataset) => {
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
      ].join(" ").toLowerCase().includes(keyword);
      
      // Spatial filter placeholder - would use PostGIS ST_Intersects in production
      let matchesSpatial = true;
      if (spatialFilter && dataset.extent) {
        matchesSpatial = true;
      }
      
      return matchesKeyword
        && matchesSpatial
        && (!filters.documentType || dataset.document_type === filters.documentType)
        && (!filters.year || String(dataset.year) === filters.year)
        && (!filters.county || dataset.county.toLowerCase().includes(filters.county.trim().toLowerCase()))
        && (!filters.format || dataset.format === filters.format)
        && (!filters.organization || dataset.owner_organization.toLowerCase().includes(filters.organization.trim().toLowerCase()))
        && (!filters.publisher || (dataset.publisher?.toLowerCase().includes(filters.publisher.trim().toLowerCase()) ?? false))
        && (!filters.access || dataset.access_level === filters.access);
    });
  }, [datasets, filters, spatialFilter]);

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
    setRequestingDataset(null);
    setRequestForm({ purpose: "", format: "", licenceAccepted: false });
  };

  const handleAccess = async (dataset: Dataset) => {
    if (!supabase) return;
    setStatusMessage(`Preparing ${dataset.file_name}...`);
    const { data, error } = await supabase.storage
      .from("spatial-uploads")
      .createSignedUrl(dataset.storage_path, 86400);
    if (error) {
      setStatusMessage(`Could not access this file: ${error.message}`);
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    setStatusMessage(`Opened ${dataset.file_name}. Download link valid for 24 hours.`);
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
          <section className="flex flex-col justify-between gap-4 border-b border-[#dbe3eb] pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Spatial search</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#0b1c30]">Search datasets by location</h1>
              <p className="mt-1 max-w-2xl text-sm text-[#526174]">Draw an area on the map to find datasets that intersect with it. Combine with text and metadata filters for precise results.</p>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
            {/* Filters sidebar */}
            <aside className="space-y-4 overflow-y-auto max-h-[calc(100vh-8rem)] p-4 border border-[#dbe3eb] bg-white rounded-lg sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0b1c30]">Filters</h2>
                <button onClick={() => { setFilters({ keyword: "", documentType: "", year: "", county: "", format: "", organization: "", publisher: "", access: "" }); setSpatialFilter(null); }} className="text-xs text-[#006194] hover:underline">Clear all</button>
              </div>

              <div className="space-y-3">
                <label className="text-[11px] font-semibold text-[#334155]">Keyword
                  <input value={filters.keyword} onChange={(e) => updateFilter("keyword", e.target.value)} className={fieldClass} placeholder="Title, description, keyword" />
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Document type
                  <select value={filters.documentType} onChange={(e) => updateFilter("documentType", e.target.value)} className={fieldClass}>
                    <option value="">All document types</option>
                    {documentTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Year
                  <select value={filters.year} onChange={(e) => updateFilter("year", e.target.value)} className={fieldClass}>
                    <option value="">All years</option>
                    {Array.from(new Set(datasets.map((d) => d.year))).sort((a, b) => b - a).map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">County / location
                  <input value={filters.county} onChange={(e) => updateFilter("county", e.target.value)} className={fieldClass} placeholder="e.g. Kisumu" />
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Data format
                  <select value={filters.format} onChange={(e) => updateFilter("format", e.target.value)} className={fieldClass}>
                    <option value="">All formats</option>
                    {datasetFormats.map((format) => <option key={format.value}>{format.value}</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Uploader / organization
                  <input value={filters.organization} onChange={(e) => updateFilter("organization", e.target.value)} className={fieldClass} placeholder="Organization name" />
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Publisher
                  <input value={filters.publisher} onChange={(e) => updateFilter("publisher", e.target.value)} className={fieldClass} placeholder="Publisher name" />
                </label>
                <label className="text-[11px] font-semibold text-[#334155]">Access level
                  <select value={filters.access} onChange={(e) => updateFilter("access", e.target.value)} className={fieldClass}>
                    <option value="">Open and Restricted</option>
                    <option value="open">Open</option>
                    <option value="restricted">Restricted</option>
                  </select>
                </label>
              </div>

              <div className="pt-4 border-t border-[#e2e8f0]">
                <h3 className="text-sm font-bold text-[#0b1c30] mb-3">Spatial filter</h3>
                <div className="flex gap-2">
                  <button onClick={() => setDrawMode("rectangle")} disabled={drawMode !== "none"} className={`flex-1 h-10 rounded border text-xs font-semibold ${drawMode === "rectangle" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] border-[#cbd5e1] hover:bg-white"}`}>Draw rectangle</button>
                  <button onClick={() => setDrawMode("polygon")} disabled={drawMode !== "none"} className={`flex-1 h-10 rounded border text-xs font-semibold ${drawMode === "polygon" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] border-[#cbd5e1] hover:bg-white"}`}>Draw polygon</button>
                </div>
                {drawMode !== "none" && (
                  <button onClick={() => { setDrawMode("none"); setSpatialFilter(null); }} className="mt-2 w-full h-10 rounded border border-[#fecaca] bg-white text-rose-700 text-xs font-semibold hover:bg-rose-50">Clear spatial filter</button>
                )}
                {spatialFilter && (
                  <p className="mt-2 text-xs text-[#28704c]">Spatial filter active — {drawMode} drawn</p>
                )}
                <div className="mt-3 h-64 rounded border border-[#dbe3eb] bg-slate-50 flex items-center justify-center text-slate-500 text-sm">
                  Map drawing area (Leaflet/MapLibre integration)
                </div>
              </div>
            </aside>

            {/* Results */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0b1c30]">Search results</h2>
                <span className="text-xs text-[#64748b]">{filteredDatasets.length} records</span>
              </div>
              {loadError && <p role="alert" className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-900">{loadError}</p>}
              {statusMessage && <p role="status" className="border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]">{statusMessage}</p>}
              {filteredDatasets.map((dataset) => {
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
              {filteredDatasets.length === 0 && <p className="border border-dashed border-[#cbd5e1] bg-white px-4 py-10 text-center text-sm text-[#64748b]">{loadError ? "Catalogue data is unavailable until the database migration is applied." : "No datasets match the selected filters."}</p>}
            </section>
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}