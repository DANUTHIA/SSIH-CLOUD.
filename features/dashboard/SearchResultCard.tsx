"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import { getDatasetFormatPreviewTier } from "@/features/datasets/catalogue";

type Dataset = {
  id: string;
  title: string;
  format: string;
  owner_organization?: string | null;
  publisher?: string | null;
  pricing_model?: string;
  fixed_price_kes?: number | null;
  access_level: "open" | "restricted";
  cover_image_path?: string | null;
  preview_assets?: unknown;
  preview_status?: string | null;
  county?: string | null;
  year?: number | null;
};

type SearchResultCardProps = {
  dataset: Dataset;
};

type PreviewAsset = {
  path: string;
  kind: "cover" | "pdf";
};

type PreviewState = {
  path: string;
  url: string | null;
  failed: boolean;
};

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function isPreviewAssetsObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolvePreviewAsset(dataset: Dataset): PreviewAsset | null {
  const cover = nonEmptyString(dataset.cover_image_path);
  if (cover) return { path: cover, kind: "cover" };
  if (isPreviewAssetsObject(dataset.preview_assets)) {
    const pdfThumbnail = nonEmptyString(dataset.preview_assets.pdf_thumbnail);
    if (pdfThumbnail) return { path: pdfThumbnail, kind: "pdf" };
  }
  return null;
}

export default function SearchResultCard({ dataset }: SearchResultCardProps) {
  const asset = resolvePreviewAsset(dataset);
  const assetPath = asset?.path ?? null;

  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [failedImagePath, setFailedImagePath] = useState<string | null>(null);

  useEffect(() => {
    if (!assetPath || !supabase) return;
    let active = true;
    void supabase.storage
      .from("dataset-previews")
      .createSignedUrl(assetPath, 3600)
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.signedUrl) {
          setPreview({ path: assetPath, url: null, failed: true });
          return;
        }
        setPreview({ path: assetPath, url: data.signedUrl, failed: false });
      })
      .catch(() => {
        if (!active) return;
        setPreview({ path: assetPath, url: null, failed: true });
      });
    return () => {
      active = false;
    };
  }, [assetPath]);

  const currentPreview = preview !== null && preview.path === assetPath ? preview : null;
  const signedUrl = currentPreview?.url ?? null;
  const urlFailed = currentPreview?.failed ?? false;
  const imageFailed = failedImagePath !== null && failedImagePath === assetPath;
  const failed = urlFailed || imageFailed || (assetPath !== null && !supabase);
  const loading = assetPath !== null && !failed && signedUrl === null;

  const isPreviewable = getDatasetFormatPreviewTier(dataset.format) === "previewable";

  let fallbackMessage: string;
  if (failed) fallbackMessage = "Preview unavailable";
  else if (isPreviewable && dataset.preview_status === "processing") fallbackMessage = "Generating preview…";
  else fallbackMessage = "No preview available";

  const provider = nonEmptyString(dataset.owner_organization) ?? nonEmptyString(dataset.publisher) ?? "—";
  const priceLabel = dataset.pricing_model === "free"
    ? "Free"
    : dataset.pricing_model === "fixed" && dataset.fixed_price_kes != null
      ? `KSh ${dataset.fixed_price_kes}`
      : dataset.pricing_model === "subscription"
        ? "Subscription"
        : "—";
  const accessLabel = dataset.access_level === "open" ? "Open" : "Restricted";
  const locationParts = [
    nonEmptyString(dataset.county),
    dataset.year != null ? String(dataset.year) : null,
  ].filter((part): part is string => part !== null);

  return (
    <Link
      href={`/datasets/${dataset.id}`}
      aria-label={`Open ${dataset.title}`}
      className="block rounded-xl overflow-hidden border border-[var(--color-pin)]/20 bg-[var(--color-surface)] transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
    >
      <div className="relative h-40 max-h-40 overflow-hidden bg-[var(--color-cream)]">
        {signedUrl && asset && !imageFailed ? (
          <Image
            src={signedUrl}
            alt={asset.kind === "cover" ? `Cover of ${dataset.title}` : `Preview of ${dataset.title}`}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            onError={() => setFailedImagePath(assetPath)}
            className={asset.kind === "cover" ? "object-cover" : "bg-[var(--color-cream)] object-contain"}
          />
        ) : loading ? (
          <div className="h-full w-full animate-pulse bg-[var(--color-ink)]/10" aria-hidden="true" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--color-ink)]">{dataset.format}</span>
            <span className="text-[10px] text-[var(--color-ink)]/60">{fallbackMessage}</span>
          </div>
        )}
        <span
          className={`absolute left-2 top-2 z-10 rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
            dataset.access_level === "open"
              ? "border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 text-[var(--color-pin)]"
              : "border-[var(--color-ink)]/30 bg-[var(--color-ink)]/10 text-[var(--color-ink)]"
          }`}
        >
          {accessLabel}
        </span>
      </div>
      <div className="p-3 sm:p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-balance text-[var(--color-ink)]">{dataset.title}</h3>
        <p className="mt-1.5 font-mono text-[10px] tabular-nums text-[var(--color-ink)]/65">
          {provider} · {dataset.format} · {priceLabel}
        </p>
        {locationParts.length > 0 && (
          <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[var(--color-ink)]/50">
            {locationParts.join(" · ")}
          </p>
        )}
      </div>
    </Link>
  );
}
