import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../lib/auth-server";
import { checkInMemoryRateLimit, clientIp, rateLimitResponse } from "../../../lib/rate-limit";
import { expandKeyword } from "../../../lib/search-synonyms";

type Geometry = {
  type: "Polygon" | "MultiPolygon";
  coordinates: unknown;
};

function formatPosition(value: unknown): string {
  if (!Array.isArray(value) || value.length < 2 || !value.slice(0, 2).every(
    (coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate),
  )) {
    throw new Error("Geometry contains an invalid coordinate.");
  }
  return `${value[0]} ${value[1]}`;
}

function formatRing(value: unknown): string {
  if (!Array.isArray(value) || value.length < 4) {
    throw new Error("Polygon rings must contain at least four coordinates.");
  }
  const positions = value.map(formatPosition);
  if (positions[0] !== positions[positions.length - 1]) {
    throw new Error("Polygon rings must be closed.");
  }
  return `(${positions.join(",")})`;
}

function geometryToWkt(geometry: Geometry): string {
  if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates)) {
    if (geometry.coordinates.length === 0) throw new Error("Polygon must contain at least one ring.");
    return `POLYGON(${geometry.coordinates.map(formatRing).join(",")})`;
  }
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    if (geometry.coordinates.length === 0) throw new Error("MultiPolygon must contain at least one polygon.");
    return `MULTIPOLYGON(${geometry.coordinates.map((polygon) => {
      if (!Array.isArray(polygon) || polygon.length === 0) {
        throw new Error("MultiPolygon members must contain at least one ring.");
      }
      return `(${polygon.map(formatRing).join(",")})`;
    }).join(",")})`;
  }
  throw new Error("Geometry must be a Polygon or MultiPolygon.");
}

function quoteFilterTerm(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export async function POST(request: NextRequest) {
  const result = await requireVerifiedUser(request);
  if ("response" in result) return result.response;

  const searchRateLimit = checkInMemoryRateLimit(`search:ip:${clientIp(request)}`, { limit: 60, windowMs: 60 * 1000 });
  if (!searchRateLimit.allowed) return rateLimitResponse(searchRateLimit.retryAfter!);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid catalogue search request." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const filters = body.filters && typeof body.filters === "object" && !Array.isArray(body.filters)
    ? body.filters as Record<string, unknown>
    : {};
  const limit = typeof body.limit === "number" && Number.isInteger(body.limit) && body.limit > 0 && body.limit <= 500
    ? body.limit
    : 50;
  const offset = typeof body.offset === "number" && Number.isInteger(body.offset) && body.offset >= 0
    ? body.offset
    : 0;

  let spatialWkt: string | null = null;
  if (body.geometry !== undefined && body.geometry !== null) {
    if (typeof body.geometry !== "object" || Array.isArray(body.geometry)) {
      return NextResponse.json({ error: "Geometry must be a Polygon or MultiPolygon." }, { status: 400 });
    }
    try {
      const geometry = body.geometry as Geometry;
      if (!["Polygon", "MultiPolygon"].includes(geometry.type)) {
        return NextResponse.json({ error: "Geometry must be a Polygon or MultiPolygon." }, { status: 400 });
      }
      spatialWkt = geometryToWkt(geometry);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid geometry." }, { status: 400 });
    }
  }

  try {
    let query = result.supabase
      .from("platform_datasets")
      .select(
        "id, title, document_type, year, county, format, description, tags, owner_id, owner_organization, owner_organization_id, access_level, access_conditions, file_name, storage_path, cover_image_path, version, publisher, preview_assets, preview_status, extent, licence, custom_licence_terms, quality, lineage, pricing_model, fixed_price_kes, subscription_tier, theme_id, sub_theme_id, geom",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (spatialWkt) {
      query = query.filter("geom", "st_intersects" as never, `SRID=4326;${spatialWkt}`);
    }
    if (typeof filters.themeId === "string" && filters.themeId) query = query.eq("theme_id", filters.themeId);
    if (typeof filters.subThemeId === "string" && filters.subThemeId) query = query.eq("sub_theme_id", filters.subThemeId);
    if (typeof filters.access === "string" && ["open", "restricted"].includes(filters.access)) query = query.eq("access_level", filters.access);
    if (typeof filters.pricing === "string" && ["free", "fixed", "subscription"].includes(filters.pricing)) query = query.eq("pricing_model", filters.pricing);
    if (typeof filters.county === "string" && filters.county) query = query.ilike("county", `%${filters.county}%`);
    if (typeof filters.format === "string" && filters.format) query = query.eq("format", filters.format);
    if (typeof filters.year === "number" && Number.isInteger(filters.year)) query = query.eq("year", filters.year);
    if (typeof filters.organization === "string" && filters.organization) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.organization);
      query = isUuid
        ? query.eq("owner_organization_id", filters.organization)
        : query.ilike("owner_organization", `%${filters.organization}%`);
    }
    if (typeof filters.publisher === "string" && filters.publisher) query = query.ilike("publisher", `%${filters.publisher}%`);
    if (typeof filters.documentType === "string" && filters.documentType) query = query.eq("document_type", filters.documentType);
    let expandedTerms: string[] | undefined;
    let rpcKeywordApplied = false;
    const rpcIdOrder = new Map<string, number>();

    if (typeof filters.keyword === "string" && filters.keyword) {
      const keyword = filters.keyword.trim();
      const { terms, expandedTerms: synonyms } = expandKeyword(keyword);
      if (synonyms.length > 0) expandedTerms = synonyms;

      try {
        const rpcClient = result.supabase as unknown as {
          rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: { id: string }[] | null; error: unknown }>;
        };
        const { data: idRows, error: rpcError } = await rpcClient.rpc("search_dataset_ids_fuzzy", {
          p_terms: terms,
          p_limit: 1000,
        });
        if (rpcError) throw rpcError;

        const ids = (idRows ?? []).map((row: { id: string }) => row.id).filter(Boolean);
        rpcIdOrder.clear();
        ids.forEach((id: string, i: number) => rpcIdOrder.set(id, i));

        if (ids.length === 0) {
          return NextResponse.json({
            results: [],
            total: 0,
            limit,
            offset,
            ...(expandedTerms ? { expandedTerms } : {}),
          });
        }

        query = result.supabase
          .from("platform_datasets")
          .select(
            "id, title, document_type, year, county, format, description, tags, owner_id, owner_organization, owner_organization_id, access_level, access_conditions, file_name, storage_path, cover_image_path, version, publisher, preview_assets, preview_status, extent, licence, custom_licence_terms, quality, lineage, pricing_model, fixed_price_kes, subscription_tier, theme_id, sub_theme_id, geom",
            { count: "exact" },
          );
        if (spatialWkt) {
          query = query.filter("geom", "st_intersects" as never, `SRID=4326;${spatialWkt}`);
        }
        if (typeof filters.themeId === "string" && filters.themeId) query = query.eq("theme_id", filters.themeId);
        if (typeof filters.subThemeId === "string" && filters.subThemeId) query = query.eq("sub_theme_id", filters.subThemeId);
        if (typeof filters.access === "string" && ["open", "restricted"].includes(filters.access)) query = query.eq("access_level", filters.access);
        if (typeof filters.pricing === "string" && ["free", "fixed", "subscription"].includes(filters.pricing)) query = query.eq("pricing_model", filters.pricing);
        if (typeof filters.county === "string" && filters.county) query = query.ilike("county", `%${filters.county}%`);
        if (typeof filters.format === "string" && filters.format) query = query.eq("format", filters.format);
        if (typeof filters.year === "number" && Number.isInteger(filters.year)) query = query.eq("year", filters.year);
        if (typeof filters.organization === "string" && filters.organization) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.organization);
          query = isUuid
            ? query.eq("owner_organization_id", filters.organization)
            : query.ilike("owner_organization", `%${filters.organization}%`);
        }
        if (typeof filters.publisher === "string" && filters.publisher) query = query.ilike("publisher", `%${filters.publisher}%`);
        if (typeof filters.documentType === "string" && filters.documentType) query = query.eq("document_type", filters.documentType);
        query = query.in("id", ids);
        rpcKeywordApplied = true;
      } catch (e) {
        console.error("Catalogue fuzzy keyword RPC error, falling back to ilike/tags:", e);
        expandedTerms = undefined;
        const escapedKeyword = quoteFilterTerm(`%${keyword}%`);
        const tagKeyword = keyword.trim().toLowerCase().replace(/[\\",{}()]/g, "");
        query = tagKeyword
          ? query.or(`title.ilike.${escapedKeyword},description.ilike.${escapedKeyword},tags.cs.{${tagKeyword}}`)
          : query.or(`title.ilike.${escapedKeyword},description.ilike.${escapedKeyword}`);
      }
    }

    if (rpcKeywordApplied) {
      const { data, error } = await query;
      if (error) {
        console.error("Catalogue search query error:", error.message);
        return NextResponse.json({ error: "Catalogue search failed." }, { status: 503 });
      }
      const rows = ((data ?? []) as unknown as { id: string }[]).sort((a, b) => (rpcIdOrder.get(a.id) ?? Infinity) - (rpcIdOrder.get(b.id) ?? Infinity));
      const total = rows.length;
      const paged = rows.slice(offset, offset + limit);
      return NextResponse.json({
        results: paged,
        total,
        limit,
        offset,
        ...(expandedTerms ? { expandedTerms } : {}),
      });
    }

    const { data, count, error } = await query;
    if (error) {
      console.error("Catalogue search query error:", error.message);
      return NextResponse.json({ error: "Catalogue search failed." }, { status: 503 });
    }

    return NextResponse.json({
      results: data ?? [],
      total: count ?? 0,
      limit,
      offset,
      ...(expandedTerms ? { expandedTerms } : {}),
    });
  } catch (error) {
    console.error("Catalogue search error:", error);
    return NextResponse.json({ error: "Catalogue search failed." }, { status: 503 });
  }
}
