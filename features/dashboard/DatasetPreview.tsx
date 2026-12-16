"use client";

import { useCallback, useMemo, useState, useEffect } from "react";
import { supabase } from "@/app/lib/supabase";
import Image from "next/image";
import { renderPdfFirstPageToPng } from "../datasets/pdfThumbnail";
import { useReducedMotion } from "@/features/ui/motion";

type DatasetPreviewProps = {
  datasetId: string;
  previewAssets: any;
  previewStatus: string;
  format: string;
  accessLevel: string;
  filePath?: string;
  ownerId?: string;
  extent?: any;
  className?: string;
};

export default function DatasetPreview({ datasetId, previewAssets, previewStatus, format, accessLevel, filePath: filePathProp, ownerId: ownerIdProp, extent, className = "" }: DatasetPreviewProps) {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [localPreviewStatus, setLocalPreviewStatus] = useState(previewStatus);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const prefersReduced = useReducedMotion();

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

  const resolveDatasetRef = useCallback(async (): Promise<{ storagePath: string | null; ownerId: string | null } | null> => {
    if (filePathProp && ownerIdProp) return { storagePath: filePathProp, ownerId: ownerIdProp };
    try {
      if (!supabase) return null;
      const { data, error: fetchError } = await supabase.from("platform_datasets").select("storage_path, owner_id").eq("id", datasetId).single();
      if (fetchError || !data) return null;
      return { storagePath: data.storage_path || null, ownerId: data.owner_id || null };
    } catch {
      return null;
    }
  }, [datasetId, filePathProp, ownerIdProp, supabase]);

  const resolveFilePath = async (): Promise<string | null> => {
    if (filePathProp) return filePathProp;
    const ref = await resolveDatasetRef();
    return ref?.storagePath ?? null;
  };

  useEffect(() => {
    let active = true;
    const checkOwnership = async () => {
      if (!supabase) {
        setIsOwner(false);
        return;
      }
      let ownerId: string | null = ownerIdProp ?? null;
      if (!ownerId) {
        const ref = await resolveDatasetRef();
        ownerId = ref?.ownerId ?? null;
      }
      if (!active) return;
      if (!ownerId) {
        setIsOwner(false);
        return;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      setIsOwner(!userError && !!user && ownerId === user.id);
    };
    void checkOwnership();
    return () => { active = false; };
  }, [datasetId, ownerIdProp, resolveDatasetRef, supabase]);

  const handleRegenerateGeneric = async () => {
    const resolvedFilePath = await resolveFilePath();
    if (!datasetId || !format || !resolvedFilePath) {
      throw new Error("Cannot regenerate: dataset details are missing.");
    }
    const response = await fetch("/api/preview/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ datasetId, format, filePath: resolvedFilePath }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Preview generation failed.");
    }
    setLocalPreviewStatus("processing");
  };

  const handleRegeneratePdf = async () => {
    if (!supabase) throw new Error("Supabase client is not configured.");
    const ref = await resolveDatasetRef();
    const storagePath = ref?.storagePath ?? null;
    const ownerId = ref?.ownerId ?? ownerIdProp ?? null;
    if (!datasetId || !storagePath || !ownerId) {
      throw new Error("Cannot regenerate: dataset details are missing.");
    }
    try {
      const { data: signedData, error: signedError } = await supabase.storage.from("spatial-uploads").createSignedUrl(storagePath, 300);
      if (signedError) throw signedError;
      const fileResponse = await fetch(signedData.signedUrl);
      if (!fileResponse.ok) throw new Error("Unable to download the original file from storage.");
      const blob = await fileResponse.blob();
      const file = new File([blob], storagePath.split("/").pop() ?? "document.pdf", { type: "application/pdf" });

      const thumbBlob = await renderPdfFirstPageToPng(file);

      const thumbnailPath = `${ownerId}/${datasetId}/thumbnail.png`;
      const { error: uploadError } = await supabase.storage.from("dataset-previews").upload(thumbnailPath, thumbBlob, { contentType: "image/png", upsert: true });
      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase.from("platform_datasets").update({
        preview_assets: { ...previewAssets, pdf_thumbnail: thumbnailPath },
        preview_status: "ready",
      }).eq("id", datasetId);
      if (updateError) throw updateError;

      setLocalPreviewStatus("ready");
      setError(null);
      const { data: thumbData } = await supabase.storage.from("dataset-previews").createSignedUrl(thumbnailPath, 3600);
      if (thumbData?.signedUrl) setThumbnailUrl(thumbData.signedUrl);
    } catch (e) {
      console.error("PDF preview regeneration failed:", e);
      throw new Error("Failed to regenerate the PDF preview.");
    }
  };

  const handleRegenerate = async () => {
    setError(null);
    setRegenerating(true);
    setIsLoading(true);
    try {
      if (format === "PDF") {
        await handleRegeneratePdf();
      } else {
        await handleRegenerateGeneric();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to regenerate the preview.");
    } finally {
      setRegenerating(false);
      setIsLoading(false);
    }
  };

  const getStatusLabel = () => {
    switch (localPreviewStatus) {
      case "processing": return "Generating preview…";
      case "ready": return "Preview available";
      case "failed": return "Preview unavailable";
      default: return "Preview pending";
    }
  };

  const getStatusColor = () => {
    switch (localPreviewStatus) {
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
      <div className={`h-6 w-6 rounded-full border-2 border-sky-500 border-t-transparent ${prefersReduced ? "animate-none" : "animate-spin"}`} />
      <span className="text-xs">{regenerating ? "Regenerating…" : "Generating preview…"}</span>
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
            className="bg-white object-contain transition-opacity duration-300"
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
        ) : localPreviewStatus === "processing" || regenerating ? (
          <div className="flex items-center justify-center h-full bg-slate-50">
            {renderLoadingSpinner()}
          </div>
        ) : (localPreviewStatus === "failed" || localPreviewStatus === "pending") && isOwner === true ? (
          <div className="flex flex-col items-center justify-center h-full bg-amber-50 p-2">
            <div className="flex flex-col items-center gap-2 text-amber-700">
              <span className="text-2xl">⚠️</span>
              <span className="text-xs">{localPreviewStatus === "failed" ? "Preview unavailable" : "Preview pending"}</span>
              {error && <p className="mt-1 text-[9px] text-amber-700">{error}</p>}
              <button onClick={handleRegenerate} disabled={regenerating} className="text-xs underline hover:no-underline disabled:opacity-50">
                {regenerating ? "Regenerating…" : "Regenerate preview"}
              </button>
            </div>
          </div>
) : imageAsset ? (
  isLoading ? (
    <div className="flex items-center justify-center h-full bg-slate-50">
      {renderLoadingSpinner()}
    </div>
  ) : (
    <div className="flex items-center justify-center h-full bg-slate-50">
      <span className="text-[10px] text-slate-500">Loading preview…</span>
    </div>
  )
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
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${getStatusColor()}`}>
              {getStatusLabel()}
            </span>
            {isOwner && (previewStatus === "ready" || previewStatus === "processing") && (
              <button
                onClick={handleRegenerate}
                disabled={regenerating}
                className="text-xs text-slate-600 underline underline-offset-1 hover:text-slate-900 disabled:opacity-50 disabled:hover:no-underline"
              >
                {regenerating ? "Regenerating…" : "Regenerate preview"}
              </button>
            )}
          </div>
          {previewStatus === "ready" && previewAssets?.preview && (
            <span className="text-[9px] text-slate-500">Click to explore</span>
          )}
        </div>
      </div>
    </div>
  );
}
