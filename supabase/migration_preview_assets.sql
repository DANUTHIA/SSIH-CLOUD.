-- Idempotent migration: add missing preview_assets column to platform_datasets.
-- Apply this to the live DB; do NOT commit.
-- preview_assets is object-shaped (keyed by asset type: thumbnail, preview,
-- raster_overlay, pdf_thumbnail, tabular_preview, ifc_preview, pointcloud_preview,
-- generated_at), NOT an array. Matches generate-preview edge function writes
-- (supabase/functions/generate-preview/index.ts:339) and UI reads
-- (features/dashboard/DatasetPreview.tsx:26, DatasetCard.tsx:159).

begin;

alter table public.platform_datasets
  add column if not exists preview_assets jsonb not null default '{}'::jsonb,
  add column if not exists preview_error text,
  add column if not exists preview_retry_count integer not null default 0;

-- Defensive: ensure supporting preview columns exist even if earlier manual
-- additions only covered a subset. IF NOT EXISTS makes this a no-op where
-- columns already exist.
alter table public.platform_datasets
  add column if not exists preview_status text,
  add column if not exists preview_enabled boolean not null default true,
  add column if not exists extent jsonb;

commit;
