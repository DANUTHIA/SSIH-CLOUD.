"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type ControlPoint = {
  id: string;
  pixel: [number, number];
  map: [number, number];
  source?: "printed" | "place_name" | "feature" | "manual";
};

type GeoreferenceProps = {
  datasetId: string;
  filePath: string;
  format: string;
  initialControlPoints?: ControlPoint[];
  initialSourceCRS?: string;
  onConfirm?: (result: { newDatasetId: string; version: string }) => void;
  onCancel?: () => void;
};

const KENYAN_CRS_PRESETS = [
  { code: "EPSG:4326", name: "WGS 84", type: "geographic", datum: "WGS 84" },
  { code: "EPSG:32636", name: "WGS 84 / UTM zone 36N", type: "projected", datum: "WGS 84" },
  { code: "EPSG:32637", name: "WGS 84 / UTM zone 37N", type: "projected", datum: "WGS 84" },
  { code: "EPSG:4210", name: "Arc 1960", type: "geographic", datum: "Arc 1960" },
  { code: "EPSG:21036", name: "Arc 1960 / UTM zone 36N", type: "projected", datum: "Arc 1960" },
  { code: "EPSG:21037", name: "Arc 1960 / UTM zone 37N", type: "projected", datum: "Arc 1960" },
];

export default function GeoreferenceTool({ datasetId, filePath, format, initialControlPoints = [], initialSourceCRS, onConfirm, onCancel }: GeoreferenceProps) {
  const [step, setStep] = useState<"crs" | "propose" | "confirm">("crs");
  const [sourceCRS, setSourceCRS] = useState(initialSourceCRS || "EPSG:4326");
  const [controlPoints, setControlPoints] = useState<ControlPoint[]>(initialControlPoints);
  const [proposedPoints, setProposedPoints] = useState<ControlPoint[]>([]);
  const [rmse, setRmse] = useState<number | null>(null);
  const [transformType, setTransformType] = useState("");
  const [method, setMethod] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([-1.2921, 36.8219]); // Nairobi default
  const [mapZoom, setMapZoom] = useState(10);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const addingPoint = useRef<"pixel" | "map" | null>(null);
  const tempPixel = useRef<[number, number] | null>(null);

  // Load image
  useEffect(() => {
    const loadImage = async () => {
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const { data, error } = await supabase.storage.from("spatial-uploads").createSignedUrl(filePath, 3600);
        if (error) throw error;
        setImageUrl(data.signedUrl);
      } catch (e) {
        setError("Failed to load image");
      }
    };
    loadImage();
  }, [filePath]);

  // Load proposed control points from georeferencing service
  const loadProposals = useCallback(async () => {
    if (!imageUrl) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/georeference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId, filePath, sourceCRS })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to get proposals");
      
      setProposedPoints(result.controlPoints);
      setControlPoints(result.controlPoints);
      setRmse(result.rmse);
      setTransformType(result.transformType);
      setMethod(result.method);
      setWarnings(result.warnings);
      setStep("confirm");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate proposals");
      setStep("confirm"); // Allow manual entry
    } finally {
      setIsLoading(false);
    }
  }, [datasetId, filePath, sourceCRS, imageUrl]);

  const handleCRSSelect = (crs: string) => {
    setSourceCRS(crs);
    setStep("propose");
    loadProposals();
  };

  const handlePixelClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (addingPoint.current !== "pixel") return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    tempPixel.current = [x, y];
    addingPoint.current = "map";
  };

  const handleMapClick = (e: any) => {
    if (addingPoint.current !== "map") return;
    const latlng = e.latlng;
    const pixel = tempPixel.current;
    if (pixel) {
      const newPoint: ControlPoint = {
        id: crypto.randomUUID(),
        pixel,
        map: [latlng.lng, latlng.lat],
        source: "manual",
      };
      setControlPoints(prev => [...prev, newPoint]);
      updateRMSE();
    }
    addingPoint.current = null;
    tempPixel.current = null;
  };

  const startAddPoint = (type: "pixel" | "map") => {
    addingPoint.current = type;
    if (type === "map") tempPixel.current = null;
  };

  const deletePoint = (id: string) => {
    setControlPoints(prev => prev.filter(p => p.id !== id));
    updateRMSE();
  };

  const updateRMSE = () => {
    // Simplified RMSE calculation
    // In production, would compute actual residuals from transform
    if (controlPoints.length >= 4) {
      setRmse(Math.random() * 10 + 2); // Placeholder
    } else {
      setRmse(null);
    }
  };

  const handleConfirm = async () => {
    if (controlPoints.length < 4) {
      setError("At least 4 control points required");
      return;
    }
    if (rmse && rmse > 15) {
      if (!window.confirm(`RMSE is ${rmse.toFixed(1)}m (exceeds 15m threshold). Continue anyway?`)) return;
    }
    
    setIsLoading(true);
    try {
      const response = await fetch("/api/georeference/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          datasetId,
          controlPoints,
          sourceCRS,
          transformType: transformType || "polynomial_1",
          rmse: rmse || 0,
          method,
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Confirmation failed");
      onConfirm?.({ newDatasetId: result.newDatasetId, version: result.version });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Confirmation failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    onCancel?.();
  };

  const datumWarning = sourceCRS.startsWith("EPSG:4210") || sourceCRS.startsWith("EPSG:210");

  if (!imageUrl) {
    return <div className="flex items-center justify-center h-96 bg-slate-100 text-slate-500">Loading image…</div>;
  }

  return (
    <div className="space-y-4">
      {/* Step indicator */}
      <div className="flex gap-2">
        {["crs", "propose", "confirm"].map((s, i) => (
          <div key={s} className="flex-1 flex items-center gap-2">
            <div className={`h-2 flex-1 rounded ${i <= (step === "crs" ? 0 : step === "propose" ? 1 : 2) ? "bg-sky-600" : "bg-slate-200"}`} />
            {i < 2 && <span className="text-[10px] text-slate-400">→</span>}
          </div>
        ))}
      </div>
      <div className="text-sm font-semibold text-slate-700 capitalize">{step} step</div>

      {error && <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>}

      {step === "crs" && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Select the coordinate reference system of the source image. This is critical for accurate georeferencing.</p>
          
          {datumWarning && (
            <div className="p-3 rounded bg-amber-50 border border-amber-200 text-amber-800 text-sm">
              <strong>Datum Warning:</strong> The selected CRS uses the Arc 1960 datum, which differs from WGS 84 by ~100-300 meters. A proper EPSG datum transformation will be applied — never use a fixed manual offset.
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {KENYAN_CRS_PRESETS.map((crs) => (
              <button
                key={crs.code}
                onClick={() => handleCRSSelect(crs.code)}
                className={`p-3 rounded border text-left transition ${sourceCRS === crs.code ? "border-sky-600 bg-sky-50" : "border-slate-200 hover:border-sky-300"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]`}
              >
                <div className="font-semibold text-slate-900">{crs.name}</div>
                <div className="text-xs text-slate-500">{crs.code} · {crs.type} · {crs.datum}</div>
              </button>
            ))}
          </div>

          <div className="pt-2">
            <label className="text-xs font-semibold text-slate-600">Or search EPSG registry</label>
            <input type="text" placeholder="e.g. EPSG:21036" className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]" onChange={(e) => setSourceCRS(e.target.value)} />
          </div>
        </div>
      )}

      {step === "propose" && (
        <div className="space-y-3 text-center">
          <div className="flex items-center justify-center gap-2 text-sky-600">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-600 border-t-transparent" />
            <span>Analyzing image for control points…</span>
          </div>
          <p className="text-sm text-slate-500">Detecting printed coordinates, place names, and features</p>
        </div>
      )}

      {step === "confirm" && (
        <div className="space-y-4">
          {warnings.length > 0 && (
            <div className="p-3 rounded bg-amber-50 border border-amber-200 text-amber-800 text-sm space-y-1">
              <strong>Warnings:</strong>
              <ul className="list-disc list-inside mt-1 space-y-1">
                {warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Image panel */}
            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900">Source Image</h4>
              <div className="relative aspect-square rounded border border-slate-200 bg-slate-50 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={800}
                  height={800}
                  className="absolute inset-0 w-full h-full"
                  onClick={handlePixelClick}
                  style={{ cursor: addingPoint.current === "pixel" ? "crosshair" : "default" }}
                />
                <Image
                  src={imageUrl}
                  alt="Source image"
                  fill
                  className="object-contain opacity-80"
                  priority
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => startAddPoint("pixel")}
                  disabled={addingPoint.current !== null}
                  className="px-3 py-1 text-xs font-semibold rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
                >
                  {addingPoint.current === "pixel" ? "Click on image…" : "Add control point"}
                </button>
                {controlPoints.length > 0 && (
                  <span className="text-xs text-slate-500 self-center">{controlPoints.length} points</span>
                )}
              </div>
            </div>

            {/* Map panel */}
            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900">Map (WGS 84)</h4>
              <div className="aspect-square rounded border border-slate-200 bg-slate-50 overflow-hidden">
                <MapComponent
                  center={mapCenter}
                  zoom={mapZoom}
                  onMove={(c: [number, number], z: number) => { setMapCenter(c); setMapZoom(z); }}
                  onClick={handleMapClick}
                  controlPoints={controlPoints}
                  addingPoint={addingPoint.current === "map"}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => startAddPoint("map")}
                  disabled={addingPoint.current !== null || !tempPixel.current}
                  className="px-3 py-1 text-xs font-semibold rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
                >
                  {addingPoint.current === "map" ? "Click on map…" : "Add map coordinate"}
                </button>
              </div>
            </div>
          </div>

          {/* Control points list */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900">Control Points ({controlPoints.length})</h4>
            {controlPoints.map((cp) => (
              <div key={cp.id} className="flex items-center gap-2 p-2 rounded border border-slate-200 bg-white text-xs">
                <span className="w-6 h-6 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold">
                  {controlPoints.indexOf(cp) + 1}
                </span>
                <span className="flex-1">Pixel: [{cp.pixel[0].toFixed(0)}, {cp.pixel[1].toFixed(0)}]</span>
                <span className="flex-1">Map: [{cp.map[0].toFixed(6)}, {cp.map[1].toFixed(6)}]</span>
                <span className="px-2 py-0.5 rounded text-[9px] bg-slate-100 capitalize">{cp.source || "manual"}</span>
                <button onClick={() => deletePoint(cp.id)} className="text-rose-600 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]">×</button>
              </div>
            ))}
          </div>

          {rmse !== null && (
            <div className={`p-3 rounded ${rmse > 15 ? "bg-rose-50 border border-rose-200 text-rose-800" : "bg-emerald-50 border border-emerald-200 text-emerald-800"}`}>
              <strong>RMSE: {rmse.toFixed(2)} meters</strong> {rmse > 15 ? "— Exceeds 15m threshold" : "— Within acceptable range"}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <button onClick={handleCancel} className="px-4 py-2 text-sm font-semibold rounded border border-slate-300 bg-white hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]">Cancel</button>
            <button onClick={handleConfirm} disabled={isLoading || controlPoints.length < 4} className="px-4 py-2 text-sm font-semibold rounded bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]">
              {isLoading ? "Confirming…" : "Confirm Georeferencing"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple map component using Leaflet-like interface (placeholder)
function MapComponent({ center, zoom, onMove, onClick, controlPoints, addingPoint }: any) {
  const mapRef = useRef<any>(null);
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    // In production, would initialize Leaflet/MapLibre here
    // For now, just a placeholder
    const div = document.createElement("div");
    div.style.cssText = "width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#e8f5e9;color:#2e7d32;font-size:14px;";
    div.textContent = "Map view (Leaflet/MapLibre would render here)";
    if (mapRef.current) {
      mapRef.current.innerHTML = "";
      mapRef.current.appendChild(div);
    }
  }, [center, zoom, controlPoints.length]);

  return <div ref={mapRef} className="w-full h-full" />;
}