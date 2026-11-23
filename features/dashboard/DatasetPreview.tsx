"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import Image from "next/image";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type DatasetPreviewProps = {
  datasetId: string;
  previewAssets: any;
  previewStatus: string;
  format: string;
  accessLevel: string;
  extent?: any;
  className?: string;
};

export default function DatasetPreview({ datasetId, previewAssets, previewStatus, format, accessLevel, extent, className = "" }: DatasetPreviewProps) {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (previewAssets?.thumbnail) {
      loadThumbnail();
    }
  }, [previewAssets?.thumbnail]);

  const loadThumbnail = async () => {
    if (!previewAssets?.thumbnail) return;
    setIsLoading(true);
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data, error } = await supabase.storage.from("dataset-previews").createSignedUrl(previewAssets.thumbnail, 3600);
      if (error) throw error;
      setThumbnailUrl(data.signedUrl);
    } catch (e) {
      setError("Failed to load thumbnail");
    } finally {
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

  const renderPlaceholder = () => {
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
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <span className="text-4xl">{formatIcons[format] || "📁"}</span>
      </div>
    );
  };

  return (
    <div className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}>
      <div className="aspect-square relative">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={`Preview of ${format} dataset`}
            fill
            className="object-cover transition-opacity duration-300"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : previewStatus === "processing" ? (
          <div className="flex items-center justify-center h-full bg-slate-50">
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-500 border-t-transparent" />
              <span className="text-xs">Generating preview…</span>
            </div>
          </div>
        ) : previewStatus === "failed" ? (
          <div className="flex items-center justify-center h-full bg-amber-50">
            <div className="flex flex-col items-center gap-2 text-amber-700">
              <span className="text-2xl">⚠️</span>
              <span className="text-xs">Preview unavailable</span>
              <button onClick={() => loadThumbnail()} className="text-xs underline hover:no-underline">Retry</button>
            </div>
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