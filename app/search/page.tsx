"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "@/app/lib/supabase";
import WorkspaceShell from "@/components/WorkspaceShell";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { documentTypes, type DatasetFormat } from "@/features/datasets/catalogue";
import DatasetFormatPicker from "@/features/datasets/DatasetFormatPicker";
import DatasetCard from "@/features/dashboard/DatasetCard";
import { loadAccessFlags } from "@/app/lib/access-flags";
import { useDatasetBookmarks } from "@/features/dashboard/useDatasetBookmarks";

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
  geom?: GeoJSON.Geometry;
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: DatasetFormat;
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

export default function CatalogueSearchPage() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [loadError, setLoadError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [requestingDataset, setRequestingDataset] = useState<Dataset | null>(null);
  const [requestForm, setRequestForm] = useState({ purpose: "", format: "", licenceAccepted: false });
  const [userAccountCategory, setUserAccountCategory] = useState<"student" | "researcher" | "professional" | "organization" | null>(null);
  const [spatialFilter, setSpatialFilter] = useState<GeoJSON.Polygon | GeoJSON.MultiPolygon | null>(null);
  const [drawMode, setDrawMode] = useState<"none" | "rectangle" | "polygon">("none");
  const [isSearching, setIsSearching] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(0);
  const [accessFlags, setAccessFlags] = useState<Map<string, { hasActiveGrant: boolean; hasActiveSubscription: boolean }>>(new Map());
  const { bookmarkedIds, bookmarkError, bookmarkLoading, setBookmarkStatus } = useDatasetBookmarks(
    datasets.map((dataset) => dataset.id),
    userId,
  );
  const [themes, setThemes] = useState<Theme[]>([]);
  const [themesLoading, setThemesLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [zeroResultsSuggestion, setZeroResultsSuggestion] = useState<{ themeId: string; theme: string; subThemeId: string; subTheme: string; count: number } | null>(null);
  const [nearestDatasets, setNearestDatasets] = useState<Dataset[]>([]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialMount = useRef(true);

  const filtersToParams = useCallback((f: SearchFilters, spatial: GeoJSON.Polygon | GeoJSON.MultiPolygon | null, page: number) => {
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
    if (spatial) params.set("spatial", JSON.stringify(spatial));
    if (page > 0) params.set("page", String(page));
    return params.toString();
  }, []);

  const parseParams = useCallback((params: URLSearchParams): { filters: SearchFilters; spatial: GeoJSON.Polygon | GeoJSON.MultiPolygon | null; page: number } => {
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
    let spatial: GeoJSON.Polygon | GeoJSON.MultiPolygon | null = null;
    const spatialParam = params.get("spatial");
    if (spatialParam) {
      try {
        spatial = JSON.parse(spatialParam);
      } catch {
        spatial = null;
      }
    }
    const page = parseInt(params.get("page") || "0", 10);
    return { filters: f, spatial, page: isNaN(page) ? 0 : page };
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      const { filters: f, spatial, page } = parseParams(searchParams);
      setFilters(f);
      setSpatialFilter(spatial);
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

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/search/catalogue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          geometry: spatialFilter,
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

      const params = filtersToParams(filters, spatialFilter, searchPage);
      router.replace(params ? `/search?${params}` : "/search", { scroll: false });

      if (data.total === 0 && (filters.keyword || filters.themeId || filters.subThemeId || filters.county || filters.format || filters.year || filters.organization || filters.publisher || filters.documentType || filters.access || filters.pricing || spatialFilter)) {
        setStatusMessage("No datasets found. Showing suggestions...");
        await fetchSuggestions();
      } else {
        setStatusMessage(data.total === 0 ? "No datasets match your criteria." : `Found ${data.total} dataset(s).`);
      }
    } catch (e) {
      setStatusMessage(`Search error: ${e instanceof Error ? e.message : "Unknown error"}`);
      setDatasets([]);
      setSearchTotal(0);
    } finally {
      setIsSearching(false);
    }
  }, [supabase, userId, spatialFilter, filters, searchPage, router, filtersToParams, fetchSuggestions]);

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
  }, [filters, spatialFilter, debouncedSearch]);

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
      const { data: userAuth } = await client
        .from("user_authorizations")
        .select("account_category, organization_id, institution_name")
        .eq("user_id", user.id)
        .single();
      setUserAccountCategory(userAuth?.account_category ?? "student");
      setOrganization(userAuth?.institution_name ?? "");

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
      setSearchTotal(datasetResult.data?.length ?? 0);

      const datasetRows = (datasetResult.data ?? []) as Dataset[];
      void loadAccessFlags(datasetRows, user.id, userAuth?.organization_id ?? "").then((flags) => {
        if (active) setAccessFlags(flags);
      });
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
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [router]);

  const updateFilter = useCallback((key: keyof SearchFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setSearchPage(0);
  }, []);

  const closeFilters = useCallback(() => setShowFilters(false), []);

  const clearAllFilters = useCallback(() => {
    setFilters(initialFilters);
    setSpatialFilter(null);
    setDrawMode("none");
    setSearchPage(0);
    setZeroResultsSuggestion(null);
    setNearestDatasets([]);
    router.replace("/search", { scroll: false });
  }, [router]);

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
    Object.values(filters).some((v) => v !== "") || spatialFilter !== null,
    [filters, spatialFilter]
  );
  const activeFilterCount = useMemo(
    () => Object.values(filters).filter((value) => value !== "").length + Number(spatialFilter !== null),
    [filters, spatialFilter]
  );

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100dvh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[var(--color-pin)]/20 pb-5 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Search data catalogue</h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--color-ink)] text-pretty">
                Search by keyword, theme, location, and metadata. Spatial filter is optional.
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <div className="grid gap-3 sm:flex sm:items-end">
              <div className="min-w-0 flex-1">
                {filterField("Keyword", "search-keyword", filterInput("search-keyword", filters.keyword, (e) => updateFilter("keyword", e.target.value), "Title or description"))}
              </div>
              <div className="flex gap-2 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFilters(true)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] lg:hidden"
                  aria-expanded={showFilters}
                  aria-label={`Open catalogue filters${activeFilterCount ? `, ${activeFilterCount} active` : ""}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-2 2v-6.586a1 1 0 00-.293-.707L4.293 7.293A1 1 0 014 6.586V4z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </button>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  disabled={!hasActiveFilters}
                  className="inline-flex min-h-[44px] min-w-[44px] flex-1 items-center justify-center gap-1 rounded-lg px-3 text-sm font-semibold text-[var(--color-pin)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                >
                  Clear all
                </button>
              </div>
            </div>

            <div className="hidden rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4 lg:block">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {renderFilterFields("desktop")}
              </div>
              <details className="mt-4 border-t border-[var(--color-pin)]/20 pt-3">
                <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
                  Spatial filter (optional)
                </summary>
                <div className="pt-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setDrawMode("rectangle")}
                      disabled={drawMode !== "none"}
                      className={`flex-1 h-11 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] min-h-[44px] ${drawMode === "rectangle" ? "bg-[var(--color-ink)] text-[var(--color-cream)] border-[var(--color-ink)]" : "text-[var(--color-ink)] border-[var(--color-pin)]/30 hover:bg-[var(--color-ink)]/10"}`}
                      aria-pressed={drawMode === "rectangle"}
                    >
                      Draw rectangle
                    </button>
                    <button
                      onClick={() => setDrawMode("polygon")}
                      disabled={drawMode !== "none"}
                      className={`flex-1 h-11 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] min-h-[44px] ${drawMode === "polygon" ? "bg-[var(--color-ink)] text-[var(--color-cream)] border-[var(--color-ink)]" : "text-[var(--color-ink)] border-[var(--color-pin)]/30 hover:bg-[var(--color-ink)]/10"}`}
                      aria-pressed={drawMode === "polygon"}
                    >
                      Draw polygon
                    </button>
                  </div>
                  {drawMode !== "none" && (
                    <button
                      onClick={clearSpatialFilter}
                      className="mt-2 min-h-[44px] w-full rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-surface)] text-[var(--color-pin)] text-xs font-semibold transition-colors duration-200 hover:bg-[var(--color-mint)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                    >
                      Clear spatial filter
                    </button>
                  )}
                  {spatialFilter && (
                    <p className="mt-2 text-xs text-[var(--color-pin)]">Spatial filter active — {drawMode} drawn</p>
                  )}
                  <div className="mt-3 h-64 rounded-lg border border-[var(--color-pin)]/20 flex items-center justify-center text-[var(--color-pin)] text-sm" aria-label="Map drawing area placeholder">
                    Map drawing area (map integration pending)
                  </div>
                </div>
              </details>
            </div>

            <Modal
              isOpen={showFilters}
              onClose={closeFilters}
              title="Catalogue filters"
              description="Results update as you change filters."
              size="full"
              showCloseButton={false}
              className="!fixed !inset-y-0 !right-0 !left-auto !top-0 !h-[100dvh] !w-[min(360px,92vw)] !max-w-[92vw] !overflow-y-auto !rounded-none"
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  {renderFilterFields("mobile")}
                </div>
                <details className="border-t border-[var(--color-pin)]/20 pt-3">
                  <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
                    Spatial filter (optional)
                  </summary>
                  <div className="pt-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDrawMode("rectangle")}
                        disabled={drawMode !== "none"}
                        className={`flex-1 h-11 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] min-h-[44px] ${drawMode === "rectangle" ? "bg-[var(--color-ink)] text-[var(--color-cream)] border-[var(--color-ink)]" : "text-[var(--color-ink)] border-[var(--color-pin)]/30 hover:bg-[var(--color-ink)]/10"}`}
                        aria-pressed={drawMode === "rectangle"}
                      >
                        Draw rectangle
                      </button>
                      <button
                        onClick={() => setDrawMode("polygon")}
                        disabled={drawMode !== "none"}
                        className={`flex-1 h-11 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] min-h-[44px] ${drawMode === "polygon" ? "bg-[var(--color-ink)] text-[var(--color-cream)] border-[var(--color-ink)]" : "text-[var(--color-ink)] border-[var(--color-pin)]/30 hover:bg-[var(--color-ink)]/10"}`}
                        aria-pressed={drawMode === "polygon"}
                      >
                        Draw polygon
                      </button>
                    </div>
                    {drawMode !== "none" && (
                      <button
                        onClick={clearSpatialFilter}
                        className="mt-2 min-h-[44px] w-full rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-surface)] text-[var(--color-pin)] text-xs font-semibold transition-colors duration-200 hover:bg-[var(--color-mint)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                      >
                        Clear spatial filter
                      </button>
                    )}
                    {spatialFilter && (
                      <p className="mt-2 text-xs text-[var(--color-pin)]">Spatial filter active — {drawMode} drawn</p>
                    )}
                    <div className="mt-3 h-64 rounded-lg border border-[var(--color-pin)]/20 flex items-center justify-center text-[var(--color-pin)] text-sm" aria-label="Map drawing area placeholder">
                      Map drawing area (map integration pending)
                    </div>
                  </div>
                </details>
                <div className="sticky bottom-0 -mx-5 border-t border-[var(--color-pin)]/20 bg-[var(--color-surface)] px-5 py-3">
                  <button
                    type="button"
                    onClick={closeFilters}
                    className="min-h-[44px] w-full rounded-lg bg-[var(--color-ink)] px-4 text-sm font-semibold text-[var(--color-cream)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                  >
                    Done
                  </button>
                </div>
              </div>
            </Modal>

            <section className="space-y-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Search results</h2>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[var(--color-ink)] tabular-nums">{searchTotal} record(s)</span>
                  {isSearching && <div className="h-2 w-32 bg-[var(--color-mint)]/20 animate-pulse" aria-hidden="true" />}
                </div>
              </div>

              {loadError && <p role="alert" className="rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{loadError}</p>}
              {bookmarkError && <p role="alert" className="rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{bookmarkError}</p>}
              {statusMessage && <p role="status" className="rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{statusMessage}</p>}

              {datasets.map((dataset) => {
                const request = requestForDataset(dataset.id);
                const flags = accessFlags.get(dataset.id);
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
                    hasActiveGrant={flags?.hasActiveGrant ?? false}
                    hasActiveSubscription={flags?.hasActiveSubscription ?? false}
                    isBookmarked={bookmarkedIds.has(dataset.id)}
                    bookmarkLoading={bookmarkLoading}
                    onBookmarkChange={setBookmarkStatus}
                  />
                );
              })}

              {datasets.length === 0 && !isSearching && !loadError && (
                <div className="border border-dashed border-[var(--color-pin)]/30 bg-[var(--color-surface)] rounded-xl px-4 py-10 text-center space-y-4">
                  {zeroResultsSuggestion ? (
                    <>
                      <p className="text-sm text-[var(--color-ink)]">No datasets found matching your criteria.</p>
                      <div className="rounded-lg border border-[var(--color-mint)]/30 bg-[var(--color-mint)]/10 p-4 text-left">
                        <p className="text-xs font-semibold text-[var(--color-pin)] mb-2">Suggested category</p>
                        <p className="text-sm text-[var(--color-ink)]">
                          <strong>{zeroResultsSuggestion.theme}</strong>
                          {zeroResultsSuggestion.subTheme && <span className="ml-2 text-[var(--color-pin)]">→ {zeroResultsSuggestion.subTheme}</span>}
                          <span className="ml-2 text-xs text-[var(--color-pin)]">({zeroResultsSuggestion.count} datasets)</span>
                        </p>
                        <button
                          onClick={() => {
                            updateFilter("themeId", zeroResultsSuggestion.themeId);
                            if (zeroResultsSuggestion.subTheme) {
                              updateFilter("subThemeId", zeroResultsSuggestion.subThemeId);
                            }
                          }}
                          className="mt-3 min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-mint)]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                        >
                          Apply this filter
                        </button>
                      </div>
                      {nearestDatasets.length > 0 && (
                        <div className="text-left">
                          <p className="text-xs font-semibold text-[var(--color-pin)] mb-2">Nearest datasets (most recent)</p>
                          <div className="space-y-2 max-h-60 overflow-y-auto">
                            {nearestDatasets.slice(0, 5).map((ds) => (
                              <Link
                                key={ds.id}
                                href={`/datasets/${ds.id}`}
                                className="block p-3 rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] hover:bg-[var(--color-ink)]/5 transition-colors"
                              >
                                <p className="text-sm font-semibold text-[var(--color-ink)] text-balance">{ds.title}</p>
                                <p className="text-xs text-[var(--color-pin)]">{ds.county} · {ds.format} · {ds.year}</p>
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="pt-4 border-t border-[var(--color-pin)]/20">
                        <p className="text-xs text-[var(--color-pin)] mb-2">Still can&apos;t find what you need?</p>
                        <Link
                          href="/data-wanted"
                          className="inline-flex min-h-[44px] items-center gap-1 px-4 py-2 rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-mint)]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          Request this data
                        </Link>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-[var(--color-ink)]">
                      {spatialFilter ? "No datasets found in the selected area." : "Enter a keyword or select filters to search the catalogue."}
                    </p>
                  )}
                  {!hasActiveFilters && !spatialFilter && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="mt-3 min-h-[44px] min-w-[44px] inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)]"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      Clear filters
                    </button>
                  )}
                </div>
              )}

              {searchTotal > 50 && (
                <div className="flex items-center justify-center gap-2">
                  <Button variant="ghost" size="sm" disabled={searchPage === 0} onClick={() => setSearchPage((p) => p - 1)}>Previous</Button>
                  <span className="text-xs text-[var(--color-ink)] tabular-nums">Page {searchPage + 1}</span>
                  <Button variant="ghost" size="sm" disabled={(searchPage + 1) * 50 >= searchTotal} onClick={() => setSearchPage((p) => p + 1)}>Next</Button>
                </div>
              )}
            </section>
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}