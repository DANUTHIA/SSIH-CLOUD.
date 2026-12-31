"use client";

import { useCallback, useMemo, useState, useEffect } from "react";
import { supabase } from "@/app/lib/supabase";
import Image from "next/image";
import Link from "next/link";
import { renderPdfFirstPageToPng } from "../datasets/pdfThumbnail";
import { getDatasetFormatPreviewTier } from "../datasets/catalogue";
import { useReducedMotion } from "@/features/ui/motion";

type DatasetPreviewProps = {
  datasetId: string;
  previewAssets: unknown;
  previewStatus: string;
  format: string;
  filePath?: string;
  ownerId?: string;
  className?: string;
  href?: string;
  linkLabel?: string;
};

type PreviewAssets = {
  pdf_thumbnail?: string;
  preview_kind?: string;
  [key: string]: unknown;
};

function isPreviewAssets(value: unknown): value is PreviewAssets {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function DatasetPreview({ datasetId, previewAssets, previewStatus, format, filePath: filePathProp, ownerId: ownerIdProp, className = "", href, linkLabel }: DatasetPreviewProps) {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [localPreviewStatus, setLocalPreviewStatus] = useState(previewStatus);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const prefersReduced = useReducedMotion();
  const isPreviewable = getDatasetFormatPreviewTier(format) === "previewable";

  const imageAsset = useMemo(() => {
    if (format === "PDF" && isPreviewAssets(previewAssets)) {
      return previewAssets.pdf_thumbnail ?? null;
    }
    return null;
  }, [previewAssets, format]);

  useEffect(() => {
    if (!imageAsset) return;
    let active = true;
    void Promise.resolve()
      .then(async () => {
        if (!supabase) throw new Error("Supabase client not configured");
        const { data, error: supabaseError } = await supabase.storage.from("dataset-previews").createSignedUrl(imageAsset, 3600);
        if (supabaseError) throw supabaseError;
        return data.signedUrl;
      })
      .then((signedUrl) => {
        if (active) setThumbnailUrl(signedUrl);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load preview");
      });
    return () => { active = false; };
  }, [imageAsset]);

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
  }, [datasetId, filePathProp, ownerIdProp]);

  useEffect(() => {
    if (!isPreviewable) return;
    let active = true;
    const checkOwnership = async () => {
      if (!supabase) return;
      let ownerId: string | null = ownerIdProp ?? null;
      if (!ownerId) {
        const ref = await resolveDatasetRef();
        ownerId = ref?.ownerId ?? null;
      }
      if (!active) return;
      if (!ownerId) return;
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      setIsOwner(!userError && !!user && ownerId === user.id);
    };
    void checkOwnership();
    return () => { active = false; };
  }, [datasetId, isPreviewable, ownerIdProp, resolveDatasetRef]);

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
        preview_assets: {
          ...(isPreviewAssets(previewAssets) ? previewAssets : {}),
          pdf_thumbnail: thumbnailPath,
          preview_kind: "pdf-thumbnail",
        },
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
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to regenerate the preview.");
    } finally {
      setRegenerating(false);
      setIsLoading(false);
    }
  };

  const getStatusLabel = () => {
    if (thumbnailUrl) return "Preview available";
    if (imageAsset && !error) return "Loading preview…";
    switch (localPreviewStatus) {
      case "processing": return "Generating preview…";
      case "ready": return "Preview not available";
      case "failed": return "Preview unavailable";
      default: return "Preview pending";
    }
  };

  const getStatusColor = () => {
    if (thumbnailUrl) return "text-emerald-700 bg-emerald-50 border-emerald-200";
    switch (localPreviewStatus) {
      case "processing": return "text-sky-700 bg-sky-50 border-sky-200";
      case "ready":
      case "failed": return "text-amber-700 bg-amber-50 border-amber-200";
      default: return "text-slate-500 bg-slate-50 border-slate-200";
    }
  };

  const renderLoadingSpinner = () => (
    <div className="flex flex-col items-center gap-2 text-slate-500">
      <div className={`h-6 w-6 rounded-full border-2 border-sky-500 border-t-transparent ${prefersReduced ? "animate-none" : "animate-spin"}`} />
      <span className="text-xs">{regenerating ? "Regenerating…" : "Generating preview…"}</span>
    </div>
  );

  const visual = (
      <div className="aspect-square relative">
        {!isPreviewable ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-50 p-4 text-center">
            <span className="font-mono text-lg font-semibold text-slate-700">{format}</span>
            <span className="text-xs text-slate-500">Download-only format</span>
          </div>
        ) : thumbnailUrl ? (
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
        ) : imageAsset && (!error && (!thumbnailUrl || isLoading)) ? (
          <div className="flex items-center justify-center h-full bg-slate-50">
            {renderLoadingSpinner()}
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-50 p-4 text-center">
            <span className="font-mono text-lg font-semibold text-slate-700">PDF</span>
            <span className="text-xs text-slate-500">Preview not available</span>
          </div>
        )}
      </div>
  );

  return (
    <div className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}>
      {href ? (
        <Link
          href={href}
          aria-label={linkLabel}
          className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
        >
          {visual}
        </Link>
      ) : (
        visual
      )}

      <div className="p-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isPreviewable && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${getStatusColor()}`}>
                {getStatusLabel()}
              </span>
            )}
            {isPreviewable && isOwner && !thumbnailUrl && (
              <button
                onClick={handleRegenerate}
                disabled={regenerating}
                className="text-xs text-slate-600 underline underline-offset-1 hover:text-slate-900 disabled:opacity-50 disabled:hover:no-underline"
              >
                {regenerating ? "Regenerating…" : "Regenerate preview"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
