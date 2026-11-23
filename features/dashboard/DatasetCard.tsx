"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { datasetFormats, type DatasetFormat, licences } from "../datasets/catalogue";
import DatasetPreview from "./DatasetPreview";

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

type DatasetCardProps = {
  dataset: Dataset;
  request: AccessRequest | undefined;
  userId: string;
  userAccountCategory: "student" | "researcher" | "professional" | null;
  organization: string;
  requestingDataset: Dataset | null;
  requestForm: { purpose: string; format: string; licenceAccepted: boolean };
  onRequestAccess: (event: FormEvent<HTMLFormElement>) => void;
  onAccess: (dataset: Dataset) => void;
  onSetRequestingDataset: (dataset: Dataset | null) => void;
  onSetRequestForm: (form: { purpose: string; format: string; licenceAccepted: boolean }) => void;
  onSetOrganization: (org: string) => void;
};

const buttonClass = "inline-flex min-h-9 items-center justify-center rounded bg-[#006194] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-50";

export default function DatasetCard({
  dataset,
  request,
  userId,
  userAccountCategory,
  organization,
  requestingDataset,
  requestForm,
  onRequestAccess,
  onAccess,
  onSetRequestingDataset,
  onSetRequestForm,
  onSetOrganization,
}: DatasetCardProps) {
  const compatible = request?.requested_format === dataset.format;
  const canAccess = dataset.access_level === "open" || request?.status === "approved" || dataset.owner_id === userId;
  const isStudentOrResearcher = userAccountCategory === "student" || userAccountCategory === "researcher";
  const licenceAccepted = requestForm.licenceAccepted === true;

  let accessAction: ReactNode;
  if (canAccess) {
    accessAction = <button type="button" onClick={() => void onAccess(dataset)} className={buttonClass}>Access / Download</button>;
  } else if (request?.status === "pending") {
    accessAction = <span className="rounded border border-[#f2d5a5] bg-[#fff8e9] px-3 py-2 text-xs font-semibold text-[#9a5c00]">Request pending</span>;
  } else if (request?.status === "denied") {
    accessAction = (
      <button
        type="button"
        onClick={() => {
          onSetRequestingDataset(dataset);
          onSetRequestForm({ purpose: "", format: dataset.format, licenceAccepted: false });
        }}
        className={buttonClass}
      >
        Request again
      </button>
    );
  } else {
    accessAction = (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            onSetRequestingDataset(dataset);
            onSetRequestForm({ purpose: "", format: dataset.format, licenceAccepted: false });
          }}
          className={buttonClass}
        >
          Request Access
        </button>
        {isStudentOrResearcher && dataset.access_level === "restricted" && (
          <button
            type="button"
            onClick={() => {
              window.location.href = `/messages?thread=provider-${dataset.owner_id}&dataset=${dataset.id}`;
            }}
            className="rounded border border-[#006194] bg-white px-3 py-2 text-xs font-semibold text-[#006194] hover:bg-sky-50"
          >
            Ask the provider
          </button>
        )}
      </div>
    );
  }

  return (
    <article className="border border-[#dbe3eb] bg-white p-4 sm:p-5">
      {/* Preview panel */}
      <DatasetPreview
        datasetId={dataset.id}
        previewAssets={dataset.preview_assets}
        previewStatus={dataset.preview_status}
        format={dataset.format}
        accessLevel={dataset.access_level}
        extent={dataset.extent}
        className="mb-4"
      />
      
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#0b1c30]">{dataset.title}</h3>
            <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${dataset.access_level === "open" ? "border-[#b8e3cc] bg-[#eef9f2] text-[#28704c]" : "border-[#f2d5a5] bg-[#fff8e9] text-[#9a5c00]"}`}>{dataset.access_level}</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#526174]">{dataset.description}</p>
        </div>
        <div className="flex shrink-0 items-start gap-2">
          {accessAction}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#e2e8f0] pt-3 text-xs sm:grid-cols-4 lg:grid-cols-10">
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Document type</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.document_type}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Year</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.year}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">County / location</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.county}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Data format</span><span className="mt-1 font-semibold text-[#00527c] block sm:mt-0">{dataset.format}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Uploader</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.owner_organization}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Version</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.version ?? "—"}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Publisher</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.publisher ?? "—"}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">Licence</span><span className="mt-1 text-[#334155] block sm:mt-0">{dataset.licence ?? "—"}</span></div>
        <div><span className="text-[10px] font-semibold uppercase text-[#718096]">File</span><span className="mt-1 truncate text-[#334155] block sm:mt-0">{dataset.file_name}</span></div>
      </div>

      {/* Quality panel */}
      {dataset.quality && (
        <details className="mt-4 border border-[#dbe3eb] bg-white rounded">
          <summary className="p-3 text-xs font-semibold text-[#334155] cursor-pointer flex items-center gap-2">
            <span>📋</span> Quality & Provenance
          </summary>
          <div className="px-3 pb-3 border-t border-[#e2e8f0] text-xs text-[#526174] space-y-2">
            <div><strong>Positional accuracy:</strong> {dataset.quality.positional_accuracy || "Not stated"}</div>
            <div><strong>Completeness:</strong> {dataset.quality.completeness || "Not stated"}</div>
            <div><strong>Collection method:</strong> {dataset.quality.collection_method || "Not stated"}</div>
            <div><strong>Source lineage:</strong> {dataset.quality.source_lineage || "Not stated"}</div>
            <div><strong>Collection date:</strong> {dataset.quality.collection_date || "Not stated"}</div>
          </div>
        </details>
      )}

      {/* Lineage history */}
      {dataset.lineage && dataset.lineage.length > 0 && (
        <details className="mt-2 border border-[#dbe3eb] bg-white rounded">
          <summary className="p-3 text-xs font-semibold text-[#334155] cursor-pointer flex items-center gap-2">
            <span>🔗</span> Lineage History
          </summary>
          <div className="px-3 pb-3 border-t border-[#e2e8f0] text-xs text-[#526174] space-y-2">
            {dataset.lineage.map((entry, i) => (
              <div key={i} className="border-l-2 border-sky-200 pl-2">
                <div className="font-semibold">{entry.action}</div>
                <div className="text-[10px] text-slate-500">{new Date(entry.date).toLocaleString()}</div>
                {entry.version && <div>Version: {entry.version}</div>}
                {entry.method && <div>Method: {entry.method}</div>}
                {entry.rmse && <div>RMSE: {entry.rmse}m</div>}
                {entry.control_points && <div>Control points: {entry.control_points}</div>}
                {entry.source_crs && <div>Source CRS: {entry.source_crs}</div>}
                {entry.transform && <div>Transform: {entry.transform}</div>}
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Problem reporting */}
      <div className="mt-3 border-t border-[#e2e8f0] pt-3">
        <ReportProblemButton datasetId={dataset.id} currentCount={dataset.problem_reports_count ?? 0} />
      </div>
      {request && dataset.access_level === "restricted" && dataset.owner_id !== userId && (
        <p className="mt-3 text-[11px] text-[#526174]">
          Your request is <strong className="capitalize">{request.status}</strong>
          {request.status === "approved" && ` · Format ${request.requested_format} is ${compatible ? "compatible" : "not an exact format match"} with this dataset (${dataset.format}).`}
        </p>
      )}
      {requestingDataset?.id === dataset.id && (
        <form onSubmit={onRequestAccess} className="mt-4 grid gap-3 border-t border-[#e2e8f0] pt-4 sm:grid-cols-2">
          <p className="text-xs text-[#526174] sm:col-span-2">Requesting access from <strong>{dataset.owner_organization}</strong> for <strong>{dataset.title}</strong> ({dataset.format}). The owner will review your organization, purpose, and any access conditions.</p>
          
          {/* Licence acceptance */}
          {dataset.licence && (
            <fieldset className="sm:col-span-2 space-y-2 border border-[#dbe3eb] bg-[#f8fafc] p-4 rounded">
              <legend className="text-xs font-semibold text-[#334155]">Licence terms · must accept to proceed</legend>
              <p className="text-xs text-[#526174"><strong>{dataset.licence}</strong>{dataset.custom_licence_terms && ` · ${dataset.custom_licence_terms}`}</p>
              <label className="flex items-center gap-2 text-xs text-[#334155]">
                <input type="checkbox" required onChange={(event) => onSetRequestForm({ ...requestForm, licenceAccepted: event.target.checked })} />
                I have read and accept the licence terms above
              </label>
            </fieldset>
          )}
          
          <label className="text-[11px] font-semibold text-[#334155]">Requesting organization
            <input required minLength={2} value={organization} onChange={(event) => onSetOrganization(event.target.value)} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Your organization or institution" />
          </label>
          <label className="text-[11px] font-semibold text-[#334155]">Format compatibility
            <select required value={requestForm.format} onChange={(event) => onSetRequestForm({ ...requestForm, format: event.target.value })} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]">
              {datasetFormats.map((format) => <option key={format.value}>{format.value}</option>)}
            </select>
            <span className="mt-1 block font-normal">{requestForm.format === dataset.format ? "Compatible: exact format match." : `Not an exact match; dataset is ${dataset.format}.`}</span>
          </label>
          <label className="text-[11px] font-semibold text-[#334155] sm:col-span-2">Intended use
            <textarea required minLength={5} value={requestForm.purpose} onChange={(event) => onSetRequestForm({ ...requestForm, purpose: event.target.value })} className="mt-1 min-h-20 w-full rounded border border-[#cbd5e1] p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Explain how you intend to use this dataset." />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={dataset.licence ? (licenceAccepted ? false : true) : false} className="rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:opacity-50 disabled:cursor-not-allowed">Send access request</button>
            <button type="button" onClick={() => onSetRequestingDataset(null)} className="rounded border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#475569]">Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
}

function ReportProblemButton({ datasetId, currentCount }: { datasetId: string; currentCount: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reportType, setReportType] = useState<"wrong_location" | "corrupt_file" | "outdated_data" | "other">("wrong_location");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/datasets/report-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId, type: reportType, description: description.trim() }),
      });
      if (!response.ok) throw new Error("Failed to submit report");
      setSuccess(true);
      setIsOpen(false);
      setDescription("");
    } catch (err) {
      alert("Failed to submit report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFlagged = currentCount >= 3;

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1 px-3 py-1.5 rounded border text-xs font-semibold transition ${
          isFlagged ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        {isFlagged ? "⚠️" : "📋"} Report problem
      </button>
      {isFlagged && (
        <span className="px-2 py-1 text-[9px] font-bold uppercase bg-rose-100 text-rose-700 rounded">Under review</span>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setIsOpen(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-slate-900 mb-3">Report a problem</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Problem type
                <select value={reportType} onChange={(e) => setReportType(e.target.value as any)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm">
                  <option value="wrong_location">Wrong location / misplaced data</option>
                  <option value="corrupt_file">Corrupt or unreadable file</option>
                  <option value="outdated_data">Outdated / superseded data</option>
                  <option value="other">Other issue</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Description
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} className="mt-1 min-h-24 w-full rounded border border-slate-300 px-3 py-2 text-sm" placeholder="Describe the problem in detail..." />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 text-sm font-semibold border border-slate-300 rounded hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={isSubmitting || !description.trim()} className="px-4 py-2 text-sm font-semibold bg-sky-600 text-white rounded hover:bg-sky-700 disabled:opacity-50">{isSubmitting ? "Submitting..." : "Submit report"}</button>
              </div>
            </form>
            {success && <p className="mt-3 text-center text-sm text-emerald-700">Report submitted. Thank you!</p>}
          </div>
        </div>
      )}
    </div>
  );
}