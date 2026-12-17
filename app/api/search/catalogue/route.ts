import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../lib/auth-server";
import { checkInMemoryRateLimit, clientIp, rateLimitResponse } from "../../../lib/rate-limit";

type Geometry = {
  type: "Point" | "Polygon" | "MultiPolygon";
  coordinates: number[][] | number[][][] | number[][][][];
};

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

  const filters = body.filters as Record<string, unknown> | undefined;
  const limit = typeof body.limit === "number" && body.limit > 0 && body.limit <= 500 ? body.limit : 50;
  const offset = typeof body.offset === "number" && body.offset >= 0 ? body.offset : 0;

  let geometry: Geometry | null = null;
  if (body.geometry && typeof body.geometry === "object") {
    geometry = body.geometry as Geometry;
    if (!["Polygon", "MultiPolygon"].includes(geometry.type)) {
      return NextResponse.json({ error: "Geometry must be a Polygon or MultiPolygon." }, { status: 400 });
    }
  }

  const geojson = geometry ? JSON.stringify(geometry) : null;
  const srid = 4326;

  let whereClause = "true";
  const params: (string | number | null)[] = [];
  let paramIndex = 1;

  if (geojson) {
    whereClause += ` AND ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON($${paramIndex++}), ${srid}))`;
    params.push(geojson);
  }

  if (filters) {
    if (filters.themeId && typeof filters.themeId === "string") {
      whereClause += ` AND theme_id = $${paramIndex++}`;
      params.push(filters.themeId);
    }
    if (filters.subThemeId && typeof filters.subThemeId === "string") {
      whereClause += ` AND sub_theme_id = $${paramIndex++}`;
      params.push(filters.subThemeId);
    }
    if (filters.access && typeof filters.access === "string" && ["open", "restricted"].includes(filters.access)) {
      whereClause += ` AND access_level = $${paramIndex++}`;
      params.push(filters.access);
    }
    if (filters.pricing && typeof filters.pricing === "string" && ["free", "fixed", "subscription"].includes(filters.pricing)) {
      whereClause += ` AND pricing_model = $${paramIndex++}`;
      params.push(filters.pricing);
    }
    if (filters.county && typeof filters.county === "string") {
      whereClause += ` AND county ILIKE $${paramIndex++}`;
      params.push(`%${filters.county}%`);
    }
    if (filters.format && typeof filters.format === "string") {
      whereClause += ` AND format = $${paramIndex++}`;
      params.push(filters.format);
    }
    if (filters.year && typeof filters.year === "number") {
      whereClause += ` AND year = $${paramIndex++}`;
      params.push(filters.year);
    }
    if (filters.organization && typeof filters.organization === "string") {
      whereClause += ` AND owner_organization ILIKE $${paramIndex++}`;
      params.push(`%${filters.organization}%`);
    }
    if (filters.publisher && typeof filters.publisher === "string") {
      whereClause += ` AND publisher ILIKE $${paramIndex++}`;
      params.push(`%${filters.publisher}%`);
    }
    if (filters.documentType && typeof filters.documentType === "string") {
      whereClause += ` AND document_type = $${paramIndex++}`;
      params.push(filters.documentType);
    }
    if (filters.keyword && typeof filters.keyword === "string") {
      whereClause += ` AND (title ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`;
      params.push(`%${filters.keyword}%`);
      paramIndex++;
    }
  }

  const query = `
    SELECT id, title, document_type, year, county, format, description,
           owner_id, owner_organization, access_level, access_conditions,
           file_name, storage_path, version, publisher, preview_assets,
           preview_status, extent, licence, custom_licence_terms,
           quality, lineage, problem_reports_count,
           pricing_model, fixed_price_kes, subscription_tier, coverage,
           theme_id, sub_theme_id,
           ST_AsGeoJSON(geom) as geom_geojson
    FROM platform_datasets
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT $${paramIndex++} OFFSET $${paramIndex}
  `;
  params.push(limit, offset);

  const execSql = result.supabase.rpc as unknown as <T = Record<string, unknown>>(fn: "exec_sql", args: { sql: string; params: (string | number | null)[] }) => Promise<{ data: T[] | null; error: { message: string } | null }>;

  try {
    const { data, error } = await execSql("exec_sql", {
      sql: query,
      params,
    });

    if (error) {
      console.error("Catalogue search RPC error:", error.message);
      return NextResponse.json({ error: "Catalogue search failed." }, { status: 503 });
    }

    const countQuery = `
      SELECT COUNT(*) as total
      FROM platform_datasets
      WHERE ${whereClause}
    `;
    const countParams = params.slice(0, -2);

    const { data: countData, error: countError } = await execSql<{ total: number }>("exec_sql", {
      sql: countQuery,
      params: countParams,
    });

    if (countError) {
      console.error("Catalogue search count error:", countError.message);
    }

    const results = (data || []).map((row: Record<string, unknown>) => ({
      ...row,
      geom: row.geom_geojson ? JSON.parse(row.geom_geojson as string) : null,
      geom_geojson: undefined,
    }));

    return NextResponse.json({
      results,
      total: (countData?.[0]?.total as number) || 0,
      limit,
      offset,
    });
  } catch (e) {
    console.error("Catalogue search error:", e);
    return NextResponse.json({ error: "Catalogue search failed." }, { status: 503 });
  }
}