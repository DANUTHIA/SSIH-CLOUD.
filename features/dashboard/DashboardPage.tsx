"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { datasetFormats, documentTypes, type DatasetFormat } from "../datasets/catalogue";
import DatasetCard from "./DatasetCard";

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

const fieldClass = "h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]";
const buttonClass = "inline-flex min-h-9 items-center justify-center rounded bg-[#006194] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-50";

export default function Dashboard() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [organization, setOrganization] = useState("");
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
  const [userAccountCategory, setUserAccountCategory] = useState<"student" | "researcher" | "professional" | null>(null);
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
    setRequestingDataset(null);
    setRequestForm({ purpose: "", format: "", licenceAccepted: false });
  };

  const handleAccess = async (dataset: Dataset) => {
    if (!supabase) return;
    setStatusMessage(`Preparing ${dataset.file_name}...`);
    const { data, error } = await supabase.storage
      .from("spatial-uploads")
      .createSignedUrl(dataset.storage_path, 86400); // 24 hours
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
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">National spatial data infrastructure</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#0b1c30]">Dataset catalogue</h1>
              <p className="mt-1 max-w-2xl text-sm text-[#526174]">Browse open public data or request owner approval for restricted datasets. Metadata and format are shown for every record.</p>
            </div>
            <Link href="/dashboard/upload" className={buttonClass}>Upload data · Manage requests</Link>
          </section>

          <section className="border border-[#b8d8e9] bg-[#eff8fd] p-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dataset catalogue sections">
              <button type="button" role="tab" aria-selected={activeSection === "all"} onClick={() => setActiveSection("all")} className={`rounded px-4 py-2 text-xs font-semibold ${activeSection === "all" ? "bg-[#006194] text-white" : "bg-white text-[#334155]"}`}>All datasets</button>
              <button type="button" role="tab" aria-selected={activeSection === "open"} onClick={() => setActiveSection("open")} className={`rounded px-4 py-2 text-xs font-semibold ${activeSection === "open" ? "bg-[#28704c] text-white" : "bg-white text-[#334155]"}`}>Open Data · Public documents</button>
            </div>
            {activeSection === "open" && <p className="mt-3 text-xs leading-5 text-[#334155]">Open government plans, CIDPs, reports, and public datasets are available to everyone without an access request or fee.</p>}
          </section>

          {loadError && <p role="alert" className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-900">{loadError}</p>}
          {statusMessage && <p role="status" className="border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]">{statusMessage}</p>}

          <section aria-label="Catalogue filters" className="grid gap-3 border border-[#dbe3eb] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-[11px] font-semibold text-[#334155]">Keyword
              <input value={filters.keyword} onChange={(event) => updateFilter("keyword", event.target.value)} className={`${fieldClass} mt-1`} placeholder="Title, description, keyword" />
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Document type
              <select value={filters.documentType} onChange={(event) => updateFilter("documentType", event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">All document types</option>
                {documentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Year
              <select value={filters.year} onChange={(event) => updateFilter("year", event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">All years</option>
                {Array.from(new Set(datasets.map((dataset) => dataset.year))).sort((a, b) => b - a).map((year) => <option key={year}>{year}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">County / location
              <input value={filters.county} onChange={(event) => updateFilter("county", event.target.value)} className={`${fieldClass} mt-1`} placeholder="e.g. Kisumu" />
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Data format
              <select value={filters.format} onChange={(event) => updateFilter("format", event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">All formats</option>
                {datasetFormats.map((format) => <option key={format.value}>{format.value}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Uploader / organization
              <input value={filters.organization} onChange={(event) => updateFilter("organization", event.target.value)} className={`${fieldClass} mt-1`} placeholder="Organization name" />
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Publisher
              <input value={filters.publisher} onChange={(event) => updateFilter("publisher", event.target.value)} className={`${fieldClass} mt-1`} placeholder="Publisher name" />
            </label>
            <label className="text-[11px] font-semibold text-[#334155]">Access level
              <select value={filters.access} onChange={(event) => updateFilter("access", event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">Open and Restricted</option>
                <option value="open">Open</option>
                <option value="restricted">Restricted</option>
              </select>
            </label>
          </section>

          <section className="space-y-3" aria-label={activeSection === "open" ? "Open datasets" : "All datasets"}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0b1c30]">{activeSection === "open" ? "Open Data" : "All datasets"}</h2>
              <span className="text-xs text-[#64748b]">{filteredDatasets.length} records</span>
            </div>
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
        </div>
      </main>
    </WorkspaceShell>
  );
}