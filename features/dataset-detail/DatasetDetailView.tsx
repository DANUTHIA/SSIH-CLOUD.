"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { loadAccessFlags } from "@/app/lib/access-flags";
import WorkspaceShell from "@/components/WorkspaceShell";
import DatasetPreview from "@/features/dashboard/DatasetPreview";
import { useDatasetBookmarks } from "@/features/dashboard/useDatasetBookmarks";
import { getDatasetFormatPreviewTier } from "@/features/datasets/catalogue";
import DatasetAccessCard from "./DatasetAccessCard";
import { DatasetHeroMap } from "./DatasetHeroMap";
import type { AccessFlags, AccessRequest, DatasetDetail, PaymentSnapshot, RelatedDataset } from "./types";

const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };

const CONDITION_LABELS: Record<string, string> = {
  identity: "Identity verification",
  organization: "Organization verification",
  payment: "Payment",
  manual_approval: "Manual approval",
};

function cleanTitle(value: string): string {
  return value.replace(/\+/g, " ").replace(/\s+/g, " ").trim();
}

function MetaCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-ink)]/15 bg-[var(--color-surface)] px-4 py-3 shadow-[0_14px_30px_-22px_rgba(13,60,37,0.5)] transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none">
      <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-pin)]">{label}</span>
      <span className="mt-1 block break-words text-sm font-semibold leading-snug text-[var(--color-ink)]">{value}</span>
    </div>
  );
}

export default function DatasetDetailView() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [dataset, setDataset] = useState<DatasetDetail | null>(null);
  const [related, setRelated] = useState<RelatedDataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [userAccountCategory, setUserAccountCategory] = useState<string | null>(null);
  const [organization, setOrganization] = useState("");
  const [request, setRequest] = useState<AccessRequest | undefined>();
  const [flags, setFlags] = useState<AccessFlags>({ hasActiveGrant: false, hasActiveSubscription: false });
  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState("wrong_location");
  const [reportDescription, setReportDescription] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [payment, setPayment] = useState<PaymentSnapshot | null | undefined>(undefined);

  const datasetIds = useMemo(() => (dataset ? [dataset.id] : []), [dataset]);
  const { bookmarkedIds, bookmarkLoading, setBookmarkStatus } = useDatasetBookmarks(datasetIds, userId);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError) {
        setError(`Could not verify your account: ${userError.message}`);
        setLoading(false);
        return;
      }
      if (!user) {
        router.replace("/login");
        return;
      }
      setUserId(user.id);

      const { data: userAuth } = await supabase
        .from("user_authorizations")
        .select("account_category, organization_id, institution_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (active) {
        setUserAccountCategory(userAuth?.account_category ?? null);
        setOrganization(userAuth?.institution_name ?? "");
      }

      const { data: ds, error: dsError } = await supabase
        .from("platform_datasets")
        .select("*")
        .eq("id", id)
        .single();
      if (!active) return;
      if (dsError || !ds) {
        setError("Dataset not found.");
        setLoading(false);
        return;
      }

      setDataset(ds as DatasetDetail);

      const { data: requestRows } = await supabase
        .from("dataset_access_requests")
        .select("id, dataset_id, status, requested_format")
        .eq("requester_id", user.id)
        .eq("dataset_id", id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (active) setRequest((requestRows?.[0] as AccessRequest | undefined) ?? undefined);

      void loadAccessFlags([ds as DatasetDetail], user.id, userAuth?.organization_id ?? "").then((map) => {
        if (!active) return;
        setFlags(map.get(id) ?? { hasActiveGrant: false, hasActiveSubscription: false });
      });

      const { data: paymentRows, error: paymentError } = await supabase
        .from("payments")
        .select("id, status, amount_kes, mpesa_checkout_request_id, mpesa_receipt_number, mpesa_result_code, mpesa_result_desc, created_at, refund_status, metadata")
        .eq("dataset_id", id)
        .eq("payer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (active) {
        if (paymentError) {
          console.error("Could not load the latest dataset payment:", paymentError.message);
          setPayment(undefined);
        } else {
          setPayment((paymentRows?.[0] as PaymentSnapshot | null) ?? null);
        }
      }

      const relatedQuery = supabase
        .from("platform_datasets")
        .select("id, title, document_type, year, county, format, owner_organization, access_level")
        .neq("id", id)
        .eq("lifecycle_state", "published");
      const conditions = [`county.eq.${ds.county}`];
      if (ds.theme_id) conditions.push(`theme_id.eq.${ds.theme_id}`);
      const { data: relatedRows } = await relatedQuery
        .or(conditions.join(","))
        .order("created_at", { ascending: false })
        .limit(3);
      if (active) setRelated(((relatedRows ?? []) as RelatedDataset[]).filter((row) => row.id !== ds.id));

      setLoading(false);
    };

    if (id) void load();
    return () => { active = false; };
  }, [id, router]);

  const submitReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dataset || !reportDescription.trim()) return;
    setReportSubmitting(true);
    setReportStatus("");
    try {
      const response = await fetch("/api/datasets/report-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId: dataset.id, type: reportType, description: reportDescription.trim() }),
      });
      if (!response.ok) throw new Error("Failed to submit report");
      setReportStatus("Report submitted. Thank you.");
      setReportDescription("");
      setReportOpen(false);
    } catch {
      setReportStatus("Failed to submit report. Please try again.");
    } finally {
      setReportSubmitting(false);
    }
  };

  if (loading) {
    return (
      <WorkspaceShell>
        <main className="min-h-[calc(100vh-4rem)] bg-[var(--color-cream)] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1200px] space-y-4">
            <div className="h-4 w-28 animate-pulse rounded bg-[var(--color-ink)]/10" />
            <div className="h-12 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
            <div className="h-72 w-full animate-pulse rounded-2xl bg-[var(--color-ink)]/10" />
          </div>
        </main>
      </WorkspaceShell>
    );
  }

  if (error || !dataset) {
    return (
      <WorkspaceShell>
        <main className="min-h-[calc(100vh-4rem)] bg-[var(--color-cream)] px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md text-center">
            <h1 className="text-2xl font-semibold text-[var(--color-ink)]" style={serif}>Dataset not found</h1>
            <p className="mt-2 text-sm text-[var(--color-ink)]/70">{error || "This dataset does not exist or is not publicly visible."}</p>
            <Link
              href="/search"
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)]"
            >
              Back to datasets
            </Link>
          </div>
        </main>
      </WorkspaceShell>
    );
  }

  const previewable = getDatasetFormatPreviewTier(dataset.format) === "previewable";
  const conditions = Object.entries(dataset.access_conditions ?? {}).filter(([, enabled]) => enabled);
  const quality = dataset.quality;
  const lineage = dataset.lineage ?? [];

  return (
    <WorkspaceShell>
      <main className="min-h-[calc(100vh-4rem)] bg-[var(--color-cream)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex items-center justify-between gap-3 pb-4">
            <Link
              href="/search"
              className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-pin)] transition-colors hover:text-[var(--color-ink)] motion-reduce:transition-none"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                <path d="M19 12H5m0 0 6-6m-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Back to datasets
            </Link>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-ink)]/45">Dataset</span>
          </div>

          <style jsx>{`
            .hero-enter {
              animation: hero-rise 0.5s ease-out both;
            }
            @keyframes hero-rise {
              from {
                opacity: 0;
                transform: translateY(10px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }
            @media (prefers-reduced-motion: reduce) {
              .hero-enter {
                animation: none;
              }
            }
          `}</style>

          <section className="hero-enter grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-stretch">
            <div className="flex flex-col justify-center gap-5 py-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--color-pin)]">
                {dataset.owner_organization} · {dataset.county}
              </p>
              <h1 className="text-4xl font-semibold leading-[1.05] text-[var(--color-ink)] sm:text-5xl" style={serif}>
                {cleanTitle(dataset.title)}
              </h1>
              <p className="max-w-xl text-sm leading-6 text-[var(--color-ink)]/70">{dataset.description}</p>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--color-ink)]/55">
                {dataset.document_type} · {dataset.format} · {dataset.year}
              </p>
            </div>
            <DatasetHeroMap extent={dataset.extent} county={dataset.county} coverage={dataset.coverage} />
          </section>

          <section aria-label="Dataset metadata" className="relative z-10 mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-6 lg:px-6">
            <MetaCard label="Format" value={dataset.format} />
            <MetaCard label="Coverage" value={dataset.coverage || dataset.county} />
            <MetaCard label="Year" value={String(dataset.year)} />
            <MetaCard label="Type" value={dataset.document_type} />
          </section>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <aside className="lg:order-2 lg:sticky lg:top-24">
              <DatasetAccessCard
                dataset={dataset}
                userId={userId}
                userAccountCategory={userAccountCategory}
                organization={organization}
                request={request}
                payment={payment}
                hasActiveGrant={flags.hasActiveGrant}
                hasActiveSubscription={flags.hasActiveSubscription}
                bookmarked={bookmarkedIds.has(dataset.id)}
                bookmarkLoading={bookmarkLoading}
                onBookmarkChange={setBookmarkStatus}
                onRequestCreated={(nextRequest) => setRequest(nextRequest)}
              />
            </aside>

            <div className="space-y-10 lg:order-1">
              <section aria-labelledby="about-heading">
                <h2 id="about-heading" className="text-2xl font-semibold text-[var(--color-ink)]" style={serif}>
                  About this dataset
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-ink)]/80">{dataset.description}</p>
                {dataset.tags && dataset.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Dataset tags">
                    {dataset.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-full border border-[var(--color-pin)]/25 bg-[var(--color-mint)]/10 px-2.5 py-1 text-[10px] font-semibold text-[var(--color-pin)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {previewable && (
                  <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--color-ink)]/15 bg-[var(--color-surface)]">
                    <DatasetPreview
                      datasetId={dataset.id}
                      previewAssets={dataset.preview_assets}
                      previewStatus={dataset.preview_status}
                      format={dataset.format}
                      filePath={dataset.storage_path}
                      ownerId={dataset.owner_id}
                    />
                  </div>
                )}
              </section>

              <section aria-labelledby="provider-heading" className="border-t border-[var(--color-ink)]/10 pt-8">
                <h2 id="provider-heading" className="text-2xl font-semibold text-[var(--color-ink)]" style={serif}>
                  Provider and rights
                </h2>
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">Provider</dt>
                    <dd className="mt-1 text-sm text-[var(--color-ink)]">
                      {dataset.owner_organization_id ? (
                        <Link
                          href={`/org/${dataset.owner_organization_id}`}
                          className="underline underline-offset-2 hover:text-[var(--color-pin)]"
                        >
                          {dataset.owner_organization}
                        </Link>
                      ) : (
                        dataset.owner_organization
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">Publisher</dt>
                    <dd className="mt-1 text-sm text-[var(--color-ink)]">{dataset.publisher ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">Version</dt>
                    <dd className="mt-1 text-sm text-[var(--color-ink)]">{dataset.version ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">Licence</dt>
                    <dd className="mt-1 text-sm text-[var(--color-ink)]">{dataset.licence ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">File</dt>
                    <dd className="mt-1 truncate text-sm text-[var(--color-ink)]">{dataset.file_name}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-pin)]">Conditions</dt>
                    <dd className="mt-1 text-sm text-[var(--color-ink)]">
                      {conditions.length > 0
                        ? conditions.map(([key]) => CONDITION_LABELS[key] ?? key).join(", ")
                        : "—"}
                    </dd>
                  </div>
                </dl>
                {dataset.custom_licence_terms && (
                  <p className="mt-3 max-w-2xl text-xs leading-5 text-[var(--color-ink)]/70">{dataset.custom_licence_terms}</p>
                )}

                {(quality || lineage.length > 0) && (
                  <div className="mt-5 space-y-2">
                    {quality && (
                      <details className="border border-[var(--color-ink)]/15 bg-[var(--color-surface)] rounded-lg">
                        <summary className="cursor-pointer p-3 text-xs font-semibold text-[var(--color-ink)]">Quality and provenance</summary>
                        <div className="space-y-2 border-t border-[var(--color-ink)]/10 px-3 pb-3 pt-2 text-xs text-[var(--color-ink)]">
                          <div><strong>Positional accuracy:</strong> {quality.positional_accuracy || "Not stated"}</div>
                          <div><strong>Completeness:</strong> {quality.completeness || "Not stated"}</div>
                          <div><strong>Collection method:</strong> {quality.collection_method || "Not stated"}</div>
                          <div><strong>Source lineage:</strong> {quality.source_lineage || "Not stated"}</div>
                          <div><strong>Collection date:</strong> {quality.collection_date || "Not stated"}</div>
                        </div>
                      </details>
                    )}
                    {lineage.length > 0 && (
                      <details className="border border-[var(--color-ink)]/15 bg-[var(--color-surface)] rounded-lg">
                        <summary className="cursor-pointer p-3 text-xs font-semibold text-[var(--color-ink)]">Lineage history</summary>
                        <div className="space-y-2 border-t border-[var(--color-ink)]/10 px-3 pb-3 pt-2 text-xs text-[var(--color-ink)]">
                          {lineage.map((entry, index) => (
                            <div key={index} className="border-l-2 border-[var(--color-mint)]/40 pl-2">
                              <div className="font-semibold">{entry.action}</div>
                              <div className="text-[10px] text-[var(--color-pin)]">{new Date(entry.date).toLocaleString()}</div>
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
                  </div>
                )}
              </section>

              <section aria-labelledby="report-heading" className="border-t border-[var(--color-ink)]/10 pt-8">
                <h2 id="report-heading" className="text-2xl font-semibold text-[var(--color-ink)]" style={serif}>
                  Report a problem
                </h2>
                <p className="mt-2 text-xs text-[var(--color-ink)]/70">
                  Flag a wrong location, corrupt file, or outdated metadata.
                </p>
                <button
                  type="button"
                  onClick={() => setReportOpen((open) => !open)}
                  aria-expanded={reportOpen}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)]/5 motion-reduce:transition-none"
                >
                  Report a problem
                </button>
                {reportOpen && (
                  <form onSubmit={submitReport} className="mt-4 max-w-lg space-y-3 rounded-xl border border-[var(--color-ink)]/15 bg-[var(--color-surface)] p-4">
                    <label htmlFor={`report-type-${dataset.id}`} className="block text-xs font-semibold text-[var(--color-ink)]">
                      Problem type
                      <select
                        id={`report-type-${dataset.id}`}
                        value={reportType}
                        onChange={(event) => setReportType(event.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      >
                        <option value="wrong_location">Wrong location / misplaced data</option>
                        <option value="corrupt_file">Corrupt or unreadable file</option>
                        <option value="outdated_data">Outdated / superseded data</option>
                        <option value="other">Other issue</option>
                      </select>
                    </label>
                    <label htmlFor={`report-desc-${dataset.id}`} className="block text-xs font-semibold text-[var(--color-ink)]">
                      Description
                      <textarea
                        id={`report-desc-${dataset.id}`}
                        value={reportDescription}
                        onChange={(event) => setReportDescription(event.target.value)}
                        required
                        minLength={10}
                        className="mt-1 min-h-24 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                        placeholder="Describe the problem in detail..."
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={reportSubmitting || !reportDescription.trim()}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] disabled:opacity-50"
                      >
                        {reportSubmitting ? "Submitting…" : "Submit report"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportOpen(false)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ink)]/5"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {reportStatus && (
                  <p className="mt-3 text-xs text-[var(--color-pin)]" role="status">{reportStatus}</p>
                )}
              </section>
            </div>
          </div>

          <section aria-labelledby="related-heading" className="mt-12 border-t border-[var(--color-ink)]/10 pt-8">
            <h2 id="related-heading" className="text-2xl font-semibold text-[var(--color-ink)]" style={serif}>
              Related datasets
            </h2>
            {related.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--color-ink)]/70">No related datasets found.</p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/datasets/${item.id}`}
                    className="group block rounded-2xl border border-[var(--color-ink)]/15 bg-[var(--color-surface)] p-4 transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <p className="text-base font-semibold text-[var(--color-ink)] group-hover:underline" style={serif}>
                      {cleanTitle(item.title)}
                    </p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-pin)]">
                      {item.county} · {item.format} · {item.year}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-ink)]/65">{item.document_type}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}
