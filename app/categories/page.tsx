"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { themes } from "../../features/datasets/catalogue";
import { Card, CardHeader, CardMeta, CardMetaItem, Badge } from "../../components/ui";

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
            <Link href="/dashboard" className="text-[#1E7A55] hover:text-[#0D3C25] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Catalogue</Link>
            <span className="text-[#0D3C25]/40">/</span>
            <Link href={`/categories?theme=${themeId}`} className="text-[#1E7A55] hover:text-[#0D3C25] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">{selectedTheme?.name ?? "Categories"}</Link>
            {subThemeId && (
              <>
                <span className="text-[#0D3C25]/40">/</span>
                <span className="text-[#0D3C25] font-semibold">{selectedSubTheme?.name}</span>
              </>
            )}
          </nav>

          <section className="mb-6">
            <h1 className="text-2xl font-bold text-[#0D3C25] text-balance">{selectedTheme?.name ?? "Browse by Theme"}</h1>
            {selectedSubTheme && <p className="mt-1 text-sm text-[#0D3C25]/70 text-pretty">{selectedSubTheme.name}</p>}
          </section>

          {selectedTheme && !subThemeId && (
            <section className="mb-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[#0D3C25]/50 mb-3">Sub-themes</h2>
              {selectedTheme.subThemes.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedTheme.subThemes.map((sub) => (
                    <Link key={sub.id} href={`/categories?theme=${themeId}&subTheme=${sub.id}`} className="border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-xl p-4 hover:border-[#62F8B3]/40 hover:shadow-[0_12px_35px_-28px_rgba(13,60,37,0.15)] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                      <h3 className="font-semibold text-[#0D3C25] text-balance">{sub.name}</h3>
                      <p className="mt-1 text-xs text-[#0D3C25]/60">Browse datasets</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#0D3C25]/60">No sub-themes for this theme.</p>
              )}
            </section>
          )}

          {error && <p role="alert" className="mb-4 rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-3 text-sm text-[#EF4444]">{error}</p>}
          {isLoading && <p className="text-sm text-[#0D3C25]/50">Loading datasets…</p>}

          {!isLoading && !error && (
            <section className="space-y-3" aria-label="Datasets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0D3C25]">Datasets</h2>
                <span className="text-xs text-[#0D3C25]/50 tabular-nums">{datasets.length} records</span>
              </div>
              {datasets.length === 0 ? (
                <Card className="border-dashed border-[#1E7A55]/30">
                  <p className="text-sm text-[#0D3C25]/70 text-center py-10">No datasets in this category yet.</p>
                  <Link href="/data-wanted" className="mt-3 inline-block text-sm font-semibold text-[#1E7A55] underline hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Post a data request on the Data Wanted board</Link>
                </Card>
              ) : (
                datasets.map((dataset) => (
                  <Card key={dataset.id}>
                    <CardHeader
                      title={dataset.title}
                      badge={
                        <Badge variant={dataset.access_level === "open" ? "success" : "warning"} size="sm">
                          {dataset.access_level}
                        </Badge>
                      }
                    />
                    <p className="mt-2 text-sm leading-5 text-[#0D3C25]/70 text-pretty">{dataset.description}</p>
                    <CardMeta>
                      <CardMetaItem label="Document type" value={dataset.document_type} />
                      <CardMetaItem label="Year" value={dataset.year} tabular />
                      <CardMetaItem label="County" value={dataset.county} />
                      <CardMetaItem label="Format" value={dataset.format} />
                      <CardMetaItem label="Uploader" value={dataset.owner_organization} />
                      <CardMetaItem label="Version" value={dataset.version ?? "—"} />
                      <CardMetaItem label="Publisher" value={dataset.publisher ?? "—"} />
                      <CardMetaItem label="File" value={dataset.file_name} />
                    </CardMeta>
                  </Card>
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
    <Suspense fallback={<div className="p-8 text-[#0D3C25]/50">Loading category…</div>}>
      <CategoryContent />
    </Suspense>
  );
}