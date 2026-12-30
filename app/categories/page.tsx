"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { buildDatasetThemes, loadDatasetCategories, type DatasetCategory } from "../../features/datasets/categories";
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



  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [categories, setCategories] = useState<DatasetCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadDatasetCategories()
      .then((loadedCategories) => {
        if (active) setCategories(loadedCategories);
      })
      .catch((loadError: unknown) => {
        if (active) setCategoriesError(loadError instanceof Error ? loadError.message : String(loadError));
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const themes = buildDatasetThemes(categories);
  const selectedTheme = themes.find((theme) => theme.id === themeId);
  const selectedSubTheme = selectedTheme?.subThemes.find((subTheme) => subTheme.id === subThemeId);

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
            <Link href="/dashboard" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]">Catalogue</Link>
            <span className="text-[var(--color-ink)]/40">/</span>
            <Link href={`/categories?theme=${themeId}`} className="text-[var(--color-pin)] hover:text-[var(--color-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]">{selectedTheme?.name ?? "Categories"}</Link>
            {subThemeId && (
              <>
                <span className="text-[var(--color-ink)]/40">/</span>
                <span className="text-[var(--color-ink)] font-semibold">{selectedSubTheme?.name}</span>
              </>
            )}
          </nav>

          <section className="mb-6">
            <h1 className="text-2xl font-bold text-[var(--color-ink)] text-balance">{selectedTheme?.name ?? "Browse by Theme"}</h1>
            {selectedSubTheme && <p className="mt-1 text-sm text-[var(--color-ink)]/70 text-pretty">{selectedSubTheme.name}</p>}
          </section>

          {categoriesError && <p role="alert" className="mb-4 rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">Could not load categories: {categoriesError}</p>}
          {categoriesLoading && <p role="status" className="mb-4 text-sm text-[var(--color-ink)]/50">Loading categories…</p>}
          {!categoriesLoading && !categoriesError && themes.length === 0 && <p className="mb-4 text-sm text-[var(--color-ink)]/60">No active themes available.</p>}

          {selectedTheme && !subThemeId && (
            <section className="mb-6" aria-label="Sub-themes">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink)]/50">Sub-themes</h2>
              {selectedTheme.subThemes.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedTheme.subThemes.map((sub) => (
                    <Card key={sub.id} className="hover:border-[var(--color-accent)]/40 transition-colors">
                      <Link href={`/categories?theme=${themeId}&subTheme=${sub.id}`} className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]">
                        <h3 className="font-semibold text-[var(--color-ink)] text-balance">{sub.name}</h3>
                        <p className="mt-1 text-xs text-[var(--color-ink)]/60">Browse datasets</p>
                      </Link>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <p className="text-sm text-[var(--color-ink)]/60">No sub-themes for this theme.</p>
                </Card>
              )}
            </section>
          )}

          {error && <p role="alert" className="mb-4 rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{error}</p>}
          {isLoading && <p className="text-sm text-[var(--color-ink)]/50">Loading datasets…</p>}

          {!isLoading && !error && (
            <section className="space-y-3" aria-label="Datasets">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Datasets</h2>
                <span className="text-xs text-[var(--color-ink)]/50 tabular-nums">{datasets.length} records</span>
              </div>
              {datasets.length === 0 ? (
                <Card className="border-dashed border-[var(--color-pin)]/30">
                  <p className="text-sm text-[var(--color-ink)]/70 text-center py-10">No datasets in this category yet.</p>
                  <Link href="/data-wanted" className="mt-3 inline-block text-sm font-semibold text-[var(--color-pin)] underline hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]">Post a data request on the Data Wanted board</Link>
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
                    <p className="mt-2 text-sm leading-5 text-[var(--color-ink)]/70 text-pretty">{dataset.description}</p>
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
    <Suspense fallback={<main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8" aria-busy="true">
      <span className="sr-only" role="status">Loading category…</span>
      <div className="mx-auto flex max-w-[1500px] flex-col gap-5" aria-hidden="true">
        <div className="rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
          <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
              <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
              <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/5" />
            </div>
          ))}
        </div>
      </div>
    </main>}>
      <CategoryContent />
    </Suspense>
  );
}