"use client";

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "@/app/lib/supabase";
import { loadAck, clearAck, type AckRecord } from "@/app/lib/ack-store";
import { AckStatus } from "@/components/ui/AckStatus";
import WorkspaceShell from "@/components/WorkspaceShell";
import { Modal } from "@/components/ui/Modal";
import { documentTypes, type DatasetFormat } from "@/features/datasets/catalogue";
import DatasetFormatPicker from "@/features/datasets/DatasetFormatPicker";
import SearchResultCard from "@/features/dashboard/SearchResultCard";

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
  geom?: GeoJSON.Geometry;
};

type Theme = {
  id: string;
  name: string;
  subThemes: Array<{ id: string; name: string }>;
};

type CatalogueSearchResult = {
  results: Dataset[];
  total: number;
  limit: number;
  offset: number;
  expandedTerms?: string[];
};

type SearchFilters = {
  keyword: string;
  themeId: string;
  subThemeId: string;
  access: string;
  pricing: string;
  county: string;
  format: string;
  year: string;
  organization: string;
  publisher: string;
  documentType: string;
};

const initialFilters: SearchFilters = {
  keyword: "",
  themeId: "",
  subThemeId: "",
  access: "",
  pricing: "",
  county: "",
  format: "",
  year: "",
  organization: "",
  publisher: "",
  documentType: "",
};

function SearchPageContent() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [loadError, setLoadError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [isSearching, setIsSearching] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(0);
  const [expandedTerms, setExpandedTerms] = useState<string[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [themesLoading, setThemesLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [zeroResultsSuggestion, setZeroResultsSuggestion] = useState<{ themeId: string; theme: string; subThemeId: string; subTheme: string; count: number } | null>(null);
  const [nearestDatasets, setNearestDatasets] = useState<Dataset[]>([]);
  const [ackRecord, setAckRecord] = useState<AckRecord | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialMount = useRef(true);

  const filtersToParams = useCallback((f: SearchFilters, page: number) => {
    const params = new URLSearchParams();
    if (f.keyword) params.set("q", f.keyword);
    if (f.themeId) params.set("theme", f.themeId);
    if (f.subThemeId) params.set("subtheme", f.subThemeId);
    if (f.access) params.set("access", f.access);
    if (f.pricing) params.set("pricing", f.pricing);
    if (f.county) params.set("county", f.county);
    if (f.format) params.set("format", f.format);
    if (f.year) params.set("year", f.year);
    if (f.organization) params.set("org", f.organization);
    if (f.publisher) params.set("pub", f.publisher);
    if (f.documentType) params.set("type", f.documentType);
    if (page > 0) params.set("page", String(page));
    return params.toString();
  }, []);

  const parseParams = useCallback((params: URLSearchParams): { filters: SearchFilters; page: number } => {
    const f: SearchFilters = { ...initialFilters };
    f.keyword = params.get("q") || "";
    f.themeId = params.get("theme") || "";
    f.subThemeId = params.get("subtheme") || "";
    f.access = params.get("access") || "";
    f.pricing = params.get("pricing") || "";
    f.county = params.get("county") || "";
    f.format = params.get("format") || "";
    f.year = params.get("year") || "";
    f.organization = params.get("org") || "";
    f.publisher = params.get("pub") || "";
    f.documentType = params.get("type") || "";
    const page = parseInt(params.get("page") || "0", 10);
    return { filters: f, page: isNaN(page) ? 0 : page };
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      const { filters: f, page } = parseParams(searchParams);
      setFilters(f);
      setSearchPage(page);
    }
  }, [searchParams, parseParams]);

  const fetchThemes = useCallback(async (): Promise<Theme[]> => {
    if (!supabase) return [];
    try {
      const { data, error } = await supabase
        .from("dataset_categories")
        .select("id, name, parent_id, sort_order, retired")
        .eq("retired", false)
        .eq("status", "approved")
        .order("sort_order");

      if (error) throw error;

      return (data || [])
        .filter((c) => c.parent_id === null)
        .map((theme) => ({
          id: theme.id,
          name: theme.name,
          subThemes: (data || [])
            .filter((c) => c.parent_id === theme.id)
            .map((sub) => ({ id: sub.id, name: sub.name })),
        }));
    } catch (e) {
      console.error("Failed to load themes:", e);
      return [];
    }
  }, [supabase]);

  useEffect(() => {
    let mounted = true;
    fetchThemes().then((t) => {
      if (mounted) {
        setThemes(t);
        setThemesLoading(false);
      }
    });
    return () => { mounted = false; };
  }, [fetchThemes]);

  const fetchSuggestions = useCallback(async () => {
    if (!supabase) return;
    const client = supabase;
    try {
      let suggestedTheme = filters.themeId;
      let suggestedSubTheme = filters.subThemeId;

      if (!suggestedTheme && themes.length > 0) {
        const themeCounts = await Promise.all(themes.map(async (theme) => {
          const { count, error } = await client
            .from("platform_datasets")
            .select("id", { count: "exact", head: true })
            .eq("theme_id", theme.id);
          if (error) throw error;
          return { id: theme.id, count: count ?? 0 };
        }));
        suggestedTheme = themeCounts.sort((a, b) => b.count - a.count).find((theme) => theme.count > 0)?.id || "";
      }

      if (suggestedTheme && !suggestedSubTheme) {
        const theme = themes.find((item) => item.id === suggestedTheme);
        const subCounts = await Promise.all((theme?.subThemes ?? []).map(async (subTheme) => {
          const { count, error } = await client
            .from("platform_datasets")
            .select("id", { count: "exact", head: true })
            .eq("sub_theme_id", subTheme.id);
          if (error) throw error;
          return { id: subTheme.id, count: count ?? 0 };
        }));
        suggestedSubTheme = subCounts.sort((a, b) => b.count - a.count).find((subTheme) => subTheme.count > 0)?.id || "";
      }

      if (suggestedTheme) {
        const theme = themes.find((t) => t.id === suggestedTheme);
        const subTheme = suggestedSubTheme ? theme?.subThemes.find((s) => s.id === suggestedSubTheme) : null;
        const { count, error } = await client
          .from("platform_datasets")
          .select("id", { count: "exact", head: true })
          .eq("theme_id", suggestedTheme);
        if (error) throw error;
        if (theme) {
          setZeroResultsSuggestion({
            themeId: theme.id,
            theme: theme.name,
            subThemeId: subTheme?.id || "",
            subTheme: subTheme?.name || "",
            count: count ?? 0,
          });
        }
      }

      const { data: nearest, error: nearestError } = await client
        .from("platform_datasets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);
      if (nearestError) throw nearestError;
      setNearestDatasets((nearest || []) as Dataset[]);
    } catch (e) {
      console.error("Failed to fetch suggestions:", e);
      setStatusMessage(`Suggestions unavailable: ${e instanceof Error ? e.message : "Unknown error"}`);
    }
  }, [supabase, filters.themeId, filters.subThemeId, themes]);

  const performSearch = useCallback(async () => {
    if (!supabase || !userId) return;

    setIsSearching(true);
    setStatusMessage("Searching catalogue...");
    setZeroResultsSuggestion(null);
    setNearestDatasets([]);
    setExpandedTerms([]);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/search/catalogue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          filters: {
            themeId: filters.themeId || undefined,
            subThemeId: filters.subThemeId || undefined,
            access: filters.access || undefined,
            pricing: filters.pricing || undefined,
            county: filters.county || undefined,
            format: filters.format || undefined,
            year: filters.year ? parseInt(filters.year) : undefined,
            organization: filters.organization || undefined,
            publisher: filters.publisher || undefined,
            documentType: filters.documentType || undefined,
            keyword: filters.keyword || undefined,
          },
          limit: 50,
          offset: searchPage * 50,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: "Search failed" }));
        throw new Error(error.error || "Catalogue search failed");
      }

      const data: CatalogueSearchResult = await response.json();
      setDatasets(data.results);
      setSearchTotal(data.total);
      setExpandedTerms(data.expandedTerms ?? []);

      const params = filtersToParams(filters, searchPage);
      router.replace(params ? `/search?${params}` : "/search", { scroll: false });

      if (data.total === 0 && (filters.keyword || filters.themeId || filters.subThemeId || filters.county || filters.format || filters.year || filters.organization || filters.publisher || filters.documentType || filters.access || filters.pricing)) {
        setStatusMessage("No datasets found. Showing suggestions...");
        await fetchSuggestions();
      } else {
        setStatusMessage(data.total === 0 ? "No datasets match your criteria." : `Found ${data.total} dataset(s).`);
      }
    } catch (e) {
      setStatusMessage(`Search error: ${e instanceof Error ? e.message : "Unknown error"}`);
      setDatasets([]);
      setSearchTotal(0);
      setExpandedTerms([]);
    } finally {
      setIsSearching(false);
    }
  }, [supabase, userId, filters, searchPage, router, filtersToParams, fetchSuggestions]);

  const debouncedSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchPage(0);
      performSearch();
    }, 300);
  }, [performSearch]);

  useEffect(() => {
    if (!isInitialMount.current) {
      debouncedSearch();
    }
  }, [filters, debouncedSearch]);

  useEffect(() => {
    let active = true;
    const client = supabase;

    const loadCatalogue = async () => {
      const demoSession = getDemoSession();
      if (demoSession) {
        if (active) {
          setUserEmail(demoSession.email);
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

      const { data: datasetResult, error: datasetError } = await client
        .from("platform_datasets")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (datasetError) {
        setLoadError(`Could not load the dataset catalogue: ${datasetError.message}. Apply the dataset interoperability migration if it has not been installed.`);
        return;
      }

      setDatasets((datasetResult ?? []) as Dataset[]);
      setSearchTotal(datasetResult?.length ?? 0);
    };

    void loadCatalogue();
    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [router]);

  useEffect(() => {
    const stored = loadAck("access-request");
    if (stored) void Promise.resolve().then(() => setAckRecord(stored));
  }, []);

  const updateFilter = useCallback((key: keyof SearchFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setSearchPage(0);
  }, []);

  const closeFilters = useCallback(() => setShowFilters(false), []);

  const clearAllFilters = useCallback(() => {
    setFilters(initialFilters);
    setSearchPage(0);
    setZeroResultsSuggestion(null);
    setNearestDatasets([]);
    setExpandedTerms([]);
    router.replace("/search", { scroll: false });
  }, [router]);

  const handleLogout = async () => {
    clearDemoSession();
    if (supabase) await supabase.auth.signOut();
    router.replace("/login");
  };

  const filterField = (label: string, id: string, element: ReactNode) => (
    <label htmlFor={id} className="block text-xs font-semibold text-[var(--color-ink)]">
      {label}
      {element}
    </label>
  );

  const filterSelect = (
    id: string,
    value: string,
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void,
    options: Array<{ value: string; label: string }>,
    placeholder: string,
    disabled = false
  ) => (
    <select
      id={id}
      value={value}
      onChange={onChange}
      disabled={disabled}
      className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 min-h-[44px]"
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  );

  const filterInput = (id: string, value: string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void, placeholder?: string) => (
    <input
      id={id}
      value={value}
      onChange={onChange}
      className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 min-h-[44px]"
      placeholder={placeholder}
    />
  );

  const themeOptions = useMemo(() => themes.map((t) => ({ value: t.id, label: t.name })), [themes]);
  const subThemeOptions = useMemo(() => {
    const theme = themes.find((t) => t.id === filters.themeId);
    return theme ? theme.subThemes.map((s) => ({ value: s.id, label: s.name })) : [];
  }, [themes, filters.themeId]);

  const countyOptions = useMemo(() => Array.from(new Set(datasets.map((d) => d.county))).sort(), [datasets]);
  const yearOptions = useMemo(() => Array.from(new Set(datasets.map((d) => d.year))).sort((a, b) => b - a), [datasets]);
  const documentTypeOptions = useMemo(() => documentTypes.map((t) => ({ value: t, label: t })), []);
  const accessOptions = [{ value: "open", label: "Open" }, { value: "restricted", label: "Restricted" }];
  const pricingOptions = [{ value: "free", label: "Free" }, { value: "fixed", label: "Fixed price" }, { value: "subscription", label: "Subscription" }];

  const renderFilterFields = (prefix: string) => (
    <>
      {filterField("Theme", `${prefix}-theme`, filterSelect(
        `${prefix}-theme`,
        filters.themeId,
        (e) => { updateFilter("themeId", e.target.value); updateFilter("subThemeId", ""); },
        themeOptions,
        themesLoading ? "Loading themes..." : "All themes",
        themesLoading
      ))}
      {filterField("Sub-theme", `${prefix}-subtheme`, filterSelect(
        `${prefix}-subtheme`,
        filters.subThemeId,
        (e) => updateFilter("subThemeId", e.target.value),
        subThemeOptions,
        filters.themeId ? "All sub-themes" : "Choose a theme first",
        !filters.themeId || themesLoading
      ))}
      {filterField("Access level", `${prefix}-access`, filterSelect(`${prefix}-access`, filters.access, (e) => updateFilter("access", e.target.value), accessOptions, "Open and restricted"))}
      {filterField("Pricing", `${prefix}-pricing`, filterSelect(`${prefix}-pricing`, filters.pricing, (e) => updateFilter("pricing", e.target.value), pricingOptions, "All pricing"))}
      {filterField("County / location", `${prefix}-county`, filterSelect(`${prefix}-county`, filters.county, (e) => updateFilter("county", e.target.value), countyOptions.map((county) => ({ value: county, label: county })), "All counties"))}
      <DatasetFormatPicker
        id={`${prefix}-format`}
        label="Data format"
        value={filters.format}
        onChange={(format) => updateFilter("format", format)}
        placeholder="All formats"
      />
      {filterField("Year", `${prefix}-year`, filterSelect(`${prefix}-year`, filters.year, (e) => updateFilter("year", e.target.value), yearOptions.map((year) => ({ value: String(year), label: String(year) })), "All years"))}
      {filterField("Uploaded by", `${prefix}-organization`, filterInput(`${prefix}-organization`, filters.organization, (e) => updateFilter("organization", e.target.value), "Organization name or ID"))}
      {filterField("Publisher", `${prefix}-publisher`, filterInput(`${prefix}-publisher`, filters.publisher, (e) => updateFilter("publisher", e.target.value), "Publisher name"))}
      {filterField("Document type", `${prefix}-documentType`, filterSelect(`${prefix}-documentType`, filters.documentType, (e) => updateFilter("documentType", e.target.value), documentTypeOptions, "All document types"))}
    </>
  );

  const hasActiveFilters = useMemo(() =>
    Object.values(filters).some((v) => v !== ""),
    [filters]
  );
  const activeFilterCount = useMemo(
    () => Object.values(filters).filter((value) => value !== "").length,
    [filters]
  );

  const pillChipClasses = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-full px-4 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] motion-reduce:transition-none ${
      active ? "bg-[#62F8B3] text-[#0D3C25]" : "bg-[#F7F4EC] text-[#0D3C25] hover:bg-white"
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
    const labelMap: Record<keyof SearchFilters, string> = {
      keyword: "Keyword",
      themeId: "Theme",
      subThemeId: "Sub-theme",
      access: "Access",
      pricing: "Pricing",
      county: "County",
      format: "Format",
      year: "Year",
      organization: "Organization",
      publisher: "Publisher",
      documentType: "Document type",
    };
    return Object.entries(filters).reduce((acc, [key, value]) => {
      if (!value) return acc;
      const k = key as keyof SearchFilters;
      let display = value;
      if (k === "themeId") {
        display = themes.find((t) => t.id === value)?.name || value;
      }
      if (k === "subThemeId") {
        const theme = themes.find((t) => t.id === filters.themeId);
        display = theme?.subThemes.find((s) => s.id === value)?.name || value;
      }
      acc.push(
        <div
          key={key}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25] transition-colors duration-200 motion-reduce:transition-none"
        >
          <span>{labelMap[k]}: {display}</span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              updateFilter(k, "");
            }}
            aria-label={`Remove ${labelMap[k]} filter`}
            className="self-stretch min-h-[44px] min-w-[44px] flex items-center justify-center px-1 text-[#0D3C25]/60 hover:text-[#0D3C25] transition-colors"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      );
      return acc;
    }, [] as React.ReactElement[]);
  };

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100dvh-4rem)] px-4 py-5 sm:px-6 lg:px-8 bg-[#0D3C25] text-[#F7F4EC]">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">

          {/* Hero search */}
          <section className="rounded-3xl border border-[#F7F4EC]/10 bg-[#F7F4EC]/[0.06] px-5 py-7 sm:px-10 sm:py-9">
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.18em] text-[#F7F4EC]/80">
                SSIH CATALOGUE · {searchTotal} DATASETS
              </p>
              <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif" }} className="text-[#F7F4EC] text-3xl sm:text-5xl text-balance">
                Find Kenya&apos;s data.
              </h1>
              <form role="search" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); performSearch(); }} className="relative mt-5">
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
              {expandedTerms.length > 0 && (
                <p className="mt-1 text-xs text-[#F7F4EC]/70">Also searching: {expandedTerms.join(", ")}</p>
              )}
            </div>
          </section>

          {/* Filter chips */}
          <div className="flex flex-wrap items-center gap-2">
            {themesLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <span key={i} aria-hidden="true" className="inline-flex min-h-11 w-24 animate-pulse rounded-full bg-[#F7F4EC]/[0.08] px-4" />
              ))
            ) : (
              <>
                <button type="button" aria-pressed={filters.themeId === ""} onClick={() => { updateFilter("themeId", ""); updateFilter("subThemeId", ""); }} className={pillChipClasses(filters.themeId === "")}>
                  All
                </button>
                {themes.map((theme) => (
                  <button key={theme.id} type="button" aria-pressed={filters.themeId === theme.id} onClick={() => { updateFilter("themeId", theme.id); updateFilter("subThemeId", ""); }} className={pillChipClasses(filters.themeId === theme.id)}>
                    {theme.name}
                  </button>
                ))}
              </>
            )}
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

          {/* Results */}
          <section className="space-y-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F7F4EC]/70">Search results</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#F7F4EC]/70 tabular-nums">{searchTotal} record(s)</span>
                {isSearching && <div className="h-2 w-32 bg-[#62F8B3]/20 animate-pulse" aria-hidden="true" />}
              </div>
            </div>

            {loadError && <p role="alert" className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#F7F4EC]">{loadError}</p>}
            {statusMessage && <p role="status" className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#F7F4EC]">{statusMessage}</p>}
            {ackRecord && <AckStatus record={ackRecord} onDismiss={() => { clearAck("access-request"); setAckRecord(null); }} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 min-w-0">
              {datasets.map((dataset) => (
                <SearchResultCard key={dataset.id} dataset={dataset} />
              ))}
            </div>

            {datasets.length === 0 && !isSearching && !loadError && (
              <div className="rounded-xl border border-[#F7F4EC]/10 bg-[#F7F4EC]/[0.04] px-4 py-10 text-center space-y-4">
                {zeroResultsSuggestion ? (
                  <>
                    <p className="text-sm text-[#F7F4EC]">No datasets found matching your criteria.</p>
                    <div className="rounded-xl border border-[#62F8B3]/25 bg-[#62F8B3]/10 p-4 text-left">
                      <p className="text-xs font-semibold text-[#62F8B3] mb-2">Suggested category</p>
                      <p className="text-sm text-[#F7F4EC]">
                        <strong>{zeroResultsSuggestion.theme}</strong>
                        {zeroResultsSuggestion.subTheme && <span className="ml-2 text-[#F7F4EC]/70">→ {zeroResultsSuggestion.subTheme}</span>}
                        <span className="ml-2 text-xs text-[#F7F4EC]/60">({zeroResultsSuggestion.count} datasets)</span>
                      </p>
                      <button
                        onClick={() => {
                          updateFilter("themeId", zeroResultsSuggestion.themeId);
                          if (zeroResultsSuggestion.subTheme) {
                            updateFilter("subThemeId", zeroResultsSuggestion.subThemeId);
                          }
                        }}
                        className="mt-3 min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#62F8B3]/40 bg-[#62F8B3]/10 text-xs font-semibold text-[#62F8B3] hover:bg-[#62F8B3]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                      >
                        Apply this filter
                      </button>
                    </div>
                    {nearestDatasets.length > 0 && (
                      <div className="text-left">
                        <p className="text-xs font-semibold text-[#62F8B3] mb-2">Nearest datasets (most recent)</p>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {nearestDatasets.slice(0, 5).map((ds) => (
                            <Link
                              key={ds.id}
                              href={`/datasets/${ds.id}`}
                              className="block p-3 rounded-xl border border-[#F7F4EC]/10 bg-[#F7F4EC]/[0.04] hover:bg-[#F7F4EC]/10 transition-colors"
                            >
                              <p className="text-sm font-semibold text-[#F7F4EC] text-balance">{ds.title}</p>
                              <p className="text-xs text-[#F7F4EC]/60">{ds.county} · {ds.format} · {ds.year}</p>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="pt-4 border-t border-[#F7F4EC]/20">
                      <p className="text-xs text-[#F7F4EC]/60 mb-2">Still can&apos;t find what you need?</p>
                      <Link
                        href="/data-wanted"
                        className="inline-flex min-h-[44px] items-center gap-1 px-4 py-2 rounded-full border border-[#62F8B3]/40 bg-[#62F8B3]/10 text-xs font-semibold text-[#62F8B3] hover:bg-[#62F8B3]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        Request this data
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#F7F4EC]/70">
                    Enter a keyword or select filters to search the catalogue.
                  </p>
                )}
                {!hasActiveFilters && (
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

            {searchTotal > 50 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSearchPage((p) => p - 1)}
                  disabled={searchPage === 0}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#F7F4EC]/30 px-4 text-xs font-semibold text-[#F7F4EC] disabled:text-[#F7F4EC]/30 disabled:cursor-not-allowed disabled:bg-transparent hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
                >
                  Previous
                </button>
                <span className="text-xs text-[#F7F4EC]/70 tabular-nums">Page {searchPage + 1}</span>
                <button
                  type="button"
                  onClick={() => setSearchPage((p) => p + 1)}
                  disabled={(searchPage + 1) * 50 >= searchTotal}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#F7F4EC]/30 px-4 text-xs font-semibold text-[#F7F4EC] disabled:text-[#F7F4EC]/30 disabled:cursor-not-allowed disabled:bg-transparent hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] transition-colors duration-200 motion-reduce:transition-none"
                >
                  Next
                </button>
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
        </div>
      </main>
    </WorkspaceShell>
  );
}

export default function CatalogueSearchPage() {
  return (
    <Suspense fallback={<section className="bg-[#0D3C25] rounded-3xl border border-[#F7F4EC]/10 px-5 py-7 sm:px-10 sm:py-9">
      <div className="flex flex-col gap-4">
        <div className="h-4 w-24 rounded-full bg-[#F7F4EC]/[0.06] animate-pulse" aria-hidden="true" />
        <div className="h-10 sm:h-14 rounded-full bg-[#F7F4EC]/[0.06] animate-pulse" aria-hidden="true" />
        <div className="h-12 rounded-full bg-[#F7F4EC]/[0.06] animate-pulse" aria-hidden="true" />
      </div>
    </section>}>
      <SearchPageContent />
    </Suspense>
  );
}
