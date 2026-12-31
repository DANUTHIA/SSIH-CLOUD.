"use client";

type LngLat = [number, number];

function collectRings(extent: unknown): LngLat[][] {
  const rings: LngLat[][] = [];

  const visit = (geometry: unknown) => {
    if (!geometry || typeof geometry !== "object") return;
    const value = geometry as {
      type?: string;
      coordinates?: unknown;
      geometry?: unknown;
      features?: unknown[];
      geometries?: unknown[];
    };
    if (value.type === "Polygon") {
      const outer = (value.coordinates as unknown[] | undefined)?.[0];
      if (Array.isArray(outer)) rings.push(outer as LngLat[]);
    } else if (value.type === "MultiPolygon") {
      for (const polygon of (value.coordinates as unknown[] | undefined) ?? []) {
        const outer = Array.isArray(polygon) ? polygon[0] : undefined;
        if (Array.isArray(outer)) rings.push(outer as LngLat[]);
      }
    } else if (value.type === "GeometryCollection") {
      for (const collection of value.geometries ?? []) visit(collection);
    } else if (value.type === "Feature") {
      visit(value.geometry);
    } else if (value.type === "FeatureCollection") {
      for (const feature of value.features ?? []) visit(feature);
    }
  };

  visit(extent);
  return rings.filter((ring) => ring.length >= 3);
}

const WIDTH = 560;
const HEIGHT = 420;
const PAD = 46;

export function DatasetHeroMap({
  extent,
  county,
  coverage,
}: {
  extent: unknown;
  county: string;
  coverage: string | null;
}) {
  const rings = collectRings(extent);
  const hasMap = rings.length > 0;

  let path = "";
  let marker: { x: number; y: number } = { x: WIDTH / 2, y: HEIGHT / 2 };

  if (hasMap) {
    const points = rings.flat();
    const lons = points.map(([lon]) => lon);
    const lats = points.map(([, lat]) => lat);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const spanLon = Math.max(maxLon - minLon, 0.001);
    const spanLat = Math.max(maxLat - minLat, 0.001);
    const toX = (lon: number) => PAD + ((lon - minLon) / spanLon) * (WIDTH - PAD * 2);
    const toY = (lat: number) => HEIGHT - PAD - ((lat - minLat) / spanLat) * (HEIGHT - PAD * 2);

    path = rings
      .map((ring) =>
        ring
          .map(([lon, lat], index) => `${index === 0 ? "M" : "L"}${toX(lon).toFixed(1)} ${toY(lat).toFixed(1)}`)
          .join(" ") + " Z",
      )
      .join(" ");

    marker = { x: toX((minLon + maxLon) / 2), y: toY((minLat + maxLat) / 2) };
  }

  return (
    <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-[var(--color-ink)]/15 bg-[var(--color-cream)]">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-full w-full"
        role="img"
        aria-label={`Spatial coverage map for ${county}`}
      >
        <defs>
          <pattern id="dataset-paper-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#0D3C25" strokeOpacity="0.08" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill="#F7F4EC" />
        <rect width={WIDTH} height={HEIGHT} fill="url(#dataset-paper-grid)" />
        {hasMap ? (
          <path d={path} fill="#1E7A55" fillOpacity="0.14" stroke="#0D3C25" strokeWidth="1.5" strokeLinejoin="round" />
        ) : (
          <text
            x={WIDTH / 2}
            y={HEIGHT / 2 + 24}
            textAnchor="middle"
            fontSize="30"
            fill="#0D3C25"
            fillOpacity="0.32"
          >
            {county}
          </text>
        )}
        <circle cx={marker.x} cy={marker.y} r="26" fill="#62F8B3" fillOpacity="0.18" />
        <circle cx={marker.x} cy={marker.y} r="9" fill="#0D3C25" />
        <circle cx={marker.x} cy={marker.y} r="4" fill="#62F8B3" />
      </svg>
      <div className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-ink)]/55">
        Coverage
      </div>
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
        <span className="text-lg font-semibold text-[var(--color-ink)]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
          {county}
        </span>
        {coverage && (
          <span className="max-w-[60%] break-words text-right font-mono text-[10px] uppercase leading-tight tracking-[0.16em] text-[var(--color-ink)]/55">
            {coverage}
          </span>
        )}
      </div>
    </div>
  );
}
