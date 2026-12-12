import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import type { AdminDatabase } from "../../../../app/lib/admin-database";
import { checkInMemoryRateLimit, clientIp, rateLimitResponse } from "../../../../app/lib/rate-limit";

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
    return NextResponse.json({ error: "Invalid spatial search request." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;

  if (!body.geometry || typeof body.geometry !== "object") {
    return NextResponse.json({ error: "Geometry is required (GeoJSON Polygon or MultiPolygon)." }, { status: 400 });
  }

  const geometry = body.geometry as Geometry;
  if (!["Polygon", "MultiPolygon"].includes(geometry.type)) {
    return NextResponse.json({ error: "Geometry must be a Polygon or MultiPolygon." }, { status: 400 });
  }

  const filters = body.filters as Record<string, unknown> | undefined;
  const limit = typeof body.limit === "number" && body.limit > 0 && body.limit <= 500 ? body.limit : 100;
  const offset = typeof body.offset === "number" && body.offset >= 0 ? body.offset : 0;

  const geojson = JSON.stringify(geometry);
  const srid = 4326;

  let whereClause = `ST_Intersects(geom, ST_SetSRID(ST_GeomFromGeoJSON($1), ${srid}))`;
  const params: (string | number | null)[] = [geojson];
  let paramIndex = 2;

  if (filters) {
    if (filters.documentType && typeof filters.documentType === "string") {
      whereClause += ` AND document_type = $${paramIndex++}`;
      params.push(filters.documentType);
    }
    if (filters.year && typeof filters.year === "number") {
      whereClause += ` AND year = $${paramIndex++}`;
      params.push(filters.year);
    }
    if (filters.county && typeof filters.county === "string") {
      whereClause += ` AND county ILIKE $${paramIndex++}`;
      params.push(`%${filters.county}%`);
    }
    if (filters.format && typeof filters.format === "string") {
      whereClause += ` AND format = $${paramIndex++}`;
      params.push(filters.format);
    }
    if (filters.organization && typeof filters.organization === "string") {
      whereClause += ` AND owner_organization ILIKE $${paramIndex++}`;
      params.push(`%${filters.organization}%`);
    }
    if (filters.publisher && typeof filters.publisher === "string") {
      whereClause += ` AND publisher ILIKE $${paramIndex++}`;
      params.push(`%${filters.publisher}%`);
    }
    if (filters.access && typeof filters.access === "string" && ["open", "restricted"].includes(filters.access)) {
      whereClause += ` AND access_level = $${paramIndex++}`;
      params.push(filters.access);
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
           ST_AsGeoJSON(geom) as geom_geojson
    FROM platform_datasets
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT $${paramIndex++} OFFSET $${paramIndex}
  `;
  params.push(limit, offset);

  try {
    const { data, error } = await result.supabase.rpc("exec_sql", {
      sql: query,
      params,
    });

    if (error) {
      console.error("Spatial search RPC error:", error.message);
      return NextResponse.json({ error: "Spatial search failed." }, { status: 503 });
    }

    const countQuery = `
      SELECT COUNT(*) as total
      FROM platform_datasets
      WHERE ${whereClause}
    `;
    const countParams = params.slice(0, -2);

    const { data: countData, error: countError } = await result.supabase.rpc("exec_sql", {
      sql: countQuery,
      params: countParams,
    });

    if (countError) {
      console.error("Spatial search count error:", countError.message);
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
    console.error("Spatial search error:", e);
    return NextResponse.json({ error: "Spatial search failed." }, { status: 503 });
  }
}