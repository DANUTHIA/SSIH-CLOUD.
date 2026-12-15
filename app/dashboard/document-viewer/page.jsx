"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import WorkspaceShell from "../../../components/WorkspaceShell";

const documents = {
  "2": { title: "Kisumu County Integrated Development Plan (CIDP)", type: "Report", location: "Kisumu County", date: "2024-01-15", author: "County Government", status: "Approved" },
  "3": { title: "Ahero Flood Vulnerability Brief", type: "Planning Brief", location: "Ahero", date: "2026-02-10", author: "Danuthia & Associates", status: "Under Review" },
};

function DocumentViewerContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const record = documents[id] || { title: "Statutory Land Document", type: "Form", location: "Unlinked", date: "N/A", author: "Unknown", status: "Pending" };
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const handleDownload = () => {
    const file = new Blob([JSON.stringify({ id, ...record }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `spatial-record-${id ?? "unknown"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const previewTitle = !id ? "No document selected" : !documents[id] ? "Document not found" : "No source file is attached";
  const previewDetail = !id
    ? "Open this viewer with a document id to see its record."
    : !documents[id]
      ? "No record matches this id. The metadata below is a placeholder and should not be relied on."
      : "This record currently contains metadata only. An uploaded document preview will appear here when a source file is linked.";

  return (
    <WorkspaceShell compact>
      <main className="min-h-[calc(100vh-4rem)] bg-[#F7F4EC] px-4 py-5 text-[#0D3C25] sm:px-6 lg:px-8">
        {!isOnline && (
          <p role="status" className="mx-auto mb-4 max-w-[1400px] border border-[#1E7A55]/30 bg-[#62F8B3]/15 px-3 py-2 text-xs font-medium text-[#0D3C25]">
            Offline. Metadata is shown from this page; the JSON download remains available.
          </p>
        )}
        <div className="mx-auto grid max-w-[1400px] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.8fr)]">
          <section className="flex min-h-[420px] min-w-0 flex-col border border-[#1E7A55]/20 bg-[#F7F4EC] lg:min-h-[calc(100vh-8rem)]">
            <header className="flex items-center justify-between gap-4 border-b border-[#1E7A55]/20 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-[#0D3C25]">{record.title}</h1>
                <p className="mt-1 text-xs text-[#0D3C25]/60">{record.type}</p>
              </div>
              <span className="shrink-0 border border-[#1E7A55]/30 bg-[#1E7A55]/10 px-2 py-1 text-[11px] font-semibold text-[#0D3C25]">Preview only</span>
            </header>
            <div className="flex flex-1 flex-col items-center justify-center bg-[#0D3C25]/5 px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center border border-[#1E7A55]/30 bg-[#1E7A55]/10 font-mono text-lg font-bold text-[#1E7A55]" aria-hidden="true">{record.type.slice(0, 1)}</span>
              <h2 className="mt-4 text-sm font-semibold text-[#0D3C25]">{previewTitle}</h2>
              <p className="mt-1 max-w-xs text-xs leading-5 text-[#0D3C25]/60">{previewDetail}</p>
            </div>
          </section>

          <aside className="flex min-w-0 flex-col border border-[#1E7A55]/20 bg-[#F7F4EC]">
            <header className="border-b border-[#1E7A55]/20 px-5 py-4">
              <h2 className="text-sm font-bold text-[#0D3C25]">Metadata</h2>
            </header>
            <dl className="divide-y divide-[#1E7A55]/20 px-5">
              <div className="py-3"><dt className="text-xs font-medium text-[#0D3C25]/60">Spatial link</dt><dd className="mt-1 text-xs font-medium text-[#0D3C25]">{record.location}</dd></div>
              <div className="py-3"><dt className="text-xs font-medium text-[#0D3C25]/60">Date of execution</dt><dd className="mt-1 font-mono text-xs tabular-nums text-[#0D3C25]">{record.date}</dd></div>
              <div className="py-3"><dt className="text-xs font-medium text-[#0D3C25]/60">Author / originator</dt><dd className="mt-1 text-xs font-medium text-[#0D3C25]">{record.author}</dd></div>
              <div className="py-3"><dt className="text-xs font-medium text-[#0D3C25]/60">Statutory status</dt><dd className="mt-1"><span className={`inline-flex border px-2 py-1 text-[11px] font-semibold ${record.status === "Approved" ? "border-[#1E7A55]/40 bg-[#62F8B3]/20 text-[#0D3C25]" : "border-[#0D3C25]/20 bg-[#0D3C25]/5 text-[#0D3C25]/80"}`}>{record.status}</span></dd></div>
            </dl>
            <div className="mt-auto space-y-2 border-t border-[#1E7A55]/20 p-5">
              <button type="button" disabled title="Signature verification service is not configured" className="min-h-[44px] w-full cursor-not-allowed border border-[#1E7A55]/30 bg-[#0D3C25]/5 px-3 text-xs font-semibold text-[#0D3C25]/50">Signature verification unavailable</button>
              <button type="button" onClick={handleDownload} className="min-h-[44px] w-full bg-[#0D3C25] px-3 text-xs font-semibold text-[#F7F4EC] transition-colors hover:bg-[#1E7A55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]">Download metadata JSON</button>
            </div>
          </aside>
        </div>
      </main>
    </WorkspaceShell>
  );
}

function DocumentViewerSkeleton() {
  return (
    <WorkspaceShell compact>
      <main className="min-h-[calc(100vh-4rem)] bg-[#F7F4EC] px-4 py-5 sm:px-6 lg:px-8" aria-busy="true">
        <span className="sr-only" role="status">Loading document…</span>
        <div className="mx-auto grid max-w-[1400px] gap-5" aria-hidden="true">
          <div className="min-h-[420px] border border-[#1E7A55]/20 bg-[#F7F4EC] p-5 lg:min-h-[calc(100vh-8rem)]">
            <div className="h-4 w-2/3 animate-pulse bg-[#1E7A55]/15" />
            <div className="mt-3 h-3 w-1/3 animate-pulse bg-[#1E7A55]/10" />
            <div className="mt-8 h-64 animate-pulse bg-[#0D3C25]/5" />
          </div>
        </div>
      </main>
    </WorkspaceShell>
  );
}

// Next.js requires useSearchParams to be wrapped in a Suspense boundary
export default function DocumentViewer() {
  return (
    <Suspense fallback={<DocumentViewerSkeleton />}>
      <DocumentViewerContent />
    </Suspense>
  );
}
