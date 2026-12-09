"use client";

import { useMemo, useState, useEffect } from "react";
import { supabase } from "@/app/lib/supabase";
import Image from "next/image";

type DatasetPreviewProps = {
  datasetId: string;
  previewAssets: any;
  previewStatus: string;
  format: string;
  accessLevel: string;
  filePath?: string;
  extent?: any;
  className?: string;
};

export default function DatasetPreview({ datasetId, previewAssets, previewStatus, format, accessLevel, filePath: filePathProp, extent, className = "" }: DatasetPreviewProps) {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const imageAsset = useMemo(() => {
    if (format === "PDF") {
      return previewAssets?.pdf_thumbnail ?? previewAssets?.thumbnail ?? null;
    }
    return previewAssets?.thumbnail ?? previewAssets?.raster_overlay ?? null;
  }, [previewAssets, format]);

  useEffect(() => {
    if (imageAsset) {
      loadThumbnail(imageAsset);
    }
  }, [imageAsset]);

  const loadThumbnail = async (assetPath: string) => {
    if (!assetPath) return;
    if (!supabase) {
      setError("Supabase client not configured");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: supabaseError } = await supabase.storage.from("dataset-previews").createSignedUrl(assetPath, 3600);
      if (supabaseError) throw supabaseError;
      setThumbnailUrl(data.signedUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load preview");
    } finally {
      setIsLoading(false);
    }
  };

  const resolveFilePath = async (): Promise<string | null> => {
    if (filePathProp) return filePathProp;
    try {
      if (!supabase) return null;
      const { data, error: fetchError } = await supabase.from("platform_datasets").select("storage_path, format").eq("id", datasetId).single();
      if (fetchError || !data) return null;
      return data.storage_path || null;
    } catch {
      return null;
    }
  };

  const handleRetry = async () => {
    setError(null);
    setRetrying(true);
    setIsLoading(true);
    try {
      const resolvedFilePath = await resolveFilePath();
      if (!datasetId || !format || !resolvedFilePath) {
        throw new Error("Cannot retry: dataset details are missing.");
      }
      const response = await fetch("/api/preview/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId, format, filePath: resolvedFilePath }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Preview generation failed (${response.status}).`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to retry preview generation.");
    } finally {
      setRetrying(false);
      setIsLoading(false);
    }
  };

  const getStatusLabel = () => {
    switch (previewStatus) {
      case "processing": return "Generating preview…";
      case "ready": return "Preview available";
      case "failed": return "Preview unavailable";
      default: return "Preview pending";
    }
  };

  const getStatusColor = () => {
    switch (previewStatus) {
      case "processing": return "text-sky-700 bg-sky-50 border-sky-200";
      case "ready": return "text-emerald-700 bg-emerald-50 border-emerald-200";
      case "failed": return "text-amber-700 bg-amber-50 border-amber-200";
      default: return "text-slate-500 bg-slate-50 border-slate-200";
    }
  };

  const formatIcons: Record<string, string> = {
    "GeoJSON": "🗺️",
    "Shapefile": "📦",
    "GeoTIFF": "🛰️",
    "PDF": "📄",
    "CSV": "📊",
    "Excel": "📈",
    "KML": "📍",
    "GeoPackage": "📦",
    "IFC": "🏗️",
    "LAS": "☁️",
    "LAZ": "☁️",
  };

  const placeholderLabels: Record<string, string> = {
    "PDF": "PDF thumbnail",
    "CSV": "Tabular preview",
    "Excel": "Tabular preview",
    "IFC": "IFC 3D preview",
    "LAS": "Point cloud preview",
    "LAZ": "Point cloud preview",
  };

  const renderPlaceholder = () => {
    const label = placeholderLabels[format] || "Preview";
    return (
      <div className="flex flex-col items-center justify-center h-full bg-slate-50">
        <span className="text-4xl">{formatIcons[format] || "📁"}</span>
        <p className="mt-1 text-[10px] text-slate-500">{label}</p>
      </div>
    );
  };

  const renderLoadingSpinner = () => (
    <div className="flex flex-col items-center gap-2 text-slate-500">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-500 border-t-transparent" />
      <span className="text-xs">{retrying ? "Retrying…" : "Generating preview…"}</span>
    </div>
  );

  return (
    <div className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}>
      <div className="aspect-square relative">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={`Preview of ${format} dataset`}
            fill
            unoptimized
            className="object-cover transition-opacity duration-300"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full bg-amber-50 p-2">
            <div className="flex flex-col items-center gap-2 text-amber-700">
              <span className="text-2xl">⚠️</span>
              <span className="text-xs">Preview unavailable</span>
              <p className="mt-1 text-[9px] text-amber-700">{error}</p>
            </div>
          </div>
        ) : previewStatus === "processing" || retrying ? (
          <div className="flex items-center justify-center h-full bg-slate-50">
            {renderLoadingSpinner()}
          </div>
        ) : previewStatus === "failed" ? (
          <div className="flex flex-col items-center justify-center h-full bg-amber-50 p-2">
            <div className="flex flex-col items-center gap-2 text-amber-700">
              <span className="text-2xl">⚠️</span>
              <span className="text-xs">Preview unavailable</span>
              {error && <p className="mt-1 text-[9px] text-amber-700">{error}</p>}
              <button onClick={handleRetry} disabled={retrying} className="text-xs underline hover:no-underline disabled:opacity-50">
                {retrying ? "Retrying…" : "Retry"}
              </button>
            </div>
          </div>
        ) : imageAsset ? (
          <div className="flex items-center justify-center h-full bg-slate-50">
            <span className="text-[10px] text-slate-500">Loading preview…</span>
          </div>
        ) : (
          renderPlaceholder()
        )}

        {/* Extent indicator */}
        {extent && (
          <div className="absolute bottom-1 left-1 right-1 flex justify-center">
            <span className="px-2 py-0.5 text-[9px] font-semibold uppercase bg-sky-900/90 text-white rounded">Extent mapped</span>
          </div>
        )}
      </div>

      <div className="p-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${getStatusColor()}`}>
            {getStatusLabel()}
          </span>
          {previewStatus === "ready" && previewAssets?.preview && (
            <span className="text-[9px] text-slate-500">Click to explore</span>
          )}
        </div>
      </div>
    </div>
  );
}
