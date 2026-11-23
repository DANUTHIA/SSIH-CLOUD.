"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { themes } from "../../features/datasets/catalogue";

type Dataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: string;
  description: string;
  owner_id: string;
  owner_organization: string;
  access_level: "open" | "restricted";
  access_conditions: Record<string, boolean>;
  file_name: string;
  storage_path: string;
  version: string | null;
  publisher: string | null;
  theme_id: string | null;
  sub_theme_id: string | null;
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

function CategoryContent() {
  const searchParams = useSearchParams();
  const themeId = searchParams.get("theme");
  const subThemeId = searchParams.get("subTheme");

  const selectedTheme = themes.find((t) => t.id === themeId);
  const selectedSubTheme = selectedTheme?.subThemes.find((s) => s.id === subThemeId);

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadDatasets = async () => {
      if (!supabase) {
        setError("Supabase not configured");
        setIsLoading(false);
        return;
      }

      let query = supabase
        .from("platform_datasets")
        .select("*")
        .order("created_at", { ascending: false });

      if (subThemeId) {
        query = query.eq("sub_theme_id", subThemeId);
      } else if (themeId) {
        query = query.eq("theme_id", themeId);
      }

      const { data, error: err } = await query;
      if (!active) return;
      if (err) {
        setError(err.message);
      } else {
        setDatasets((data ?? []) as Dataset[]);
      }
      setIsLoading(false);
    };
    void loadDatasets();
    return () => { active = false; };
  }, [themeId, subThemeId]);

  return (
    <WorkspaceShell>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1500px]">
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-sm">
            <Link href="/dashboard" className="text-sky-800 hover:underline">Catalogue</Link>
            <span className="text-slate-400">/</span>
            <Link href={`/categories?theme=${themeId}`} className="text-sky-800 hover:underline">{selectedTheme?.name ?? "Categories"}</Link>
            {subThemeId && (
              <>
                <span className="text-slate-400">/</span>
                <span className="text-slate-900 font-semibold">{selectedSubTheme?.name}</span>
              </>
            )}
          </nav>

          <section className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">{selectedTheme?.name ?? "Browse by Theme"}</h1>
            {selectedSubTheme && <p className="mt-1 text-sm text-slate-600">{selectedSubTheme.name}</p>}
          </section>

          {selectedTheme && !subThemeId && (
            <section className="mb-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">Sub-themes</h2>
              {selectedTheme.subThemes.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedTheme.subThemes.map((sub) => (
                    <Link key={sub.id} href={`/categories?theme=${themeId}&subTheme=${sub.id}`} className="rounded border border-slate-200 bg-white p-4 hover:border-sky-300 hover:shadow-md transition">
                      <h3 className="font-semibold text-slate-900">{sub.name}</h3>
                      <p className="mt-1 text-xs text-slate-500">Browse datasets</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No sub-themes for this theme.</p>
              )}
            </section>
          )}

          {error && <p role="alert" className="mb-4 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          {isLoading && <p className="text-sm text-slate-500">Loading datasets…</p>}

          {!isLoading && !error && (
            <section className="space-y-3" aria-label="Datasets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Datasets</h2>
                <span className="text-xs text-slate-500">{datasets.length} records</span>
              </div>
              {datasets.length === 0 ? (
                <div className="rounded border border-dashed border-slate-300 bg-white p-10 text-center">
                  <p className="text-sm text-slate-500">No datasets in this category yet.</p>
                  <Link href="/data-wanted" className="mt-3 inline-block text-sm font-semibold text-sky-800 underline">Post a data request on the Data Wanted board</Link>
                </div>
              ) : (
                datasets.map((dataset) => (
                  <article key={dataset.id} className="border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{dataset.title}</h3>
                          <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${dataset.access_level === "open" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>{dataset.access_level}</span>
                        </div>
                        <p className="mt-2 text-xs text-slate-600">{dataset.description}</p>
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 text-xs sm:grid-cols-4 lg:grid-cols-8">
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Document type</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.document_type}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Year</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.year}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">County</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.county}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Format</span><span className="mt-1 font-semibold text-sky-800 block sm:mt-0">{dataset.format}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Uploader</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.owner_organization}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Version</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.version ?? "—"}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">Publisher</span><span className="mt-1 text-slate-700 block sm:mt-0">{dataset.publisher ?? "—"}</span></div>
                      <div><span className="text-[10px] font-semibold uppercase text-slate-500">File</span><span className="mt-1 truncate text-slate-700 block sm:mt-0">{dataset.file_name}</span></div>
                    </dl>
                  </article>
                ))
              )}
            </section>
          )}
        </div>
      </main>
    </WorkspaceShell>
  );
}

export default function CategoryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading category…</div>}>
      <CategoryContent />
    </Suspense>
  );
}