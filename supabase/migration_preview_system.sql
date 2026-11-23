-- Apply after migration_dataset_interoperability.sql and migration_category_tree.sql
-- Adds preview asset storage and generation tracking

begin;

-- Create storage bucket for preview assets
insert into storage.buckets (id, name, public)
values ('dataset-previews', 'dataset-previews', true)
on conflict (id) do update set public = true;

-- Add preview asset columns to platform_datasets
alter table public.platform_datasets
  add column if not exists preview_assets jsonb not null default '{}'::jsonb,
  add column if not exists preview_error text,
  add column if not exists preview_retry_count integer not null default 0;

-- Preview assets structure:
-- {
--   "thumbnail": "path/to/thumbnail.png",     -- listing card thumbnail (200x200)
--   "preview": "path/to/preview.geojson",     -- vector preview (simplified GeoJSON)
--   "raster_overlay": "path/to/overlay.png",  -- raster preview (PNG overlay)
--   "pdf_thumbnail": "path/to/thumb.png",     -- PDF first page thumbnail
--   "tabular_preview": {"columns": [...], "rows": [...], "total_rows": 1000},
--   "ifc_preview": "path/to/preview.json",    -- IFC 3D preview metadata
--   "pointcloud_preview": {"point_count": 1000, "extent": {...}},
--   "extent": {"type": "Polygon", "coordinates": [...]},  -- dataset extent in WGS84
--   "generated_at": "2026-11-22T10:00:00Z"
-- }

-- Index for datasets needing preview generation
create index if not exists idx_platform_datasets_preview_status
  on public.platform_datasets (preview_status)
  where preview_status in ('processing', 'failed');

-- RLS policies for preview bucket
drop policy if exists "Public can view preview assets" on storage.objects;
create policy "Public can view preview assets"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'dataset-previews');

drop policy if exists "Owners can upload preview assets" on storage.objects;
create policy "Owners can upload preview assets"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'dataset-previews'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Owners can delete preview assets" on storage.objects;
create policy "Owners can delete preview assets"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'dataset-previews'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Function to trigger preview generation (called from application after upload)
create or replace function public.queue_preview_generation(dataset_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.platform_datasets
  set preview_status = 'processing',
      preview_error = null,
      preview_retry_count = 0
  where id = dataset_id;
  
  -- In a real implementation, this would trigger a background job
  -- via pg_notify, pg_cron, or an external queue
  -- For now, we just mark it as processing
end;
$$;

-- Function to mark preview generation complete
create or replace function public.complete_preview_generation(
  p_dataset_id uuid,
  p_assets jsonb,
  p_extent jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.platform_datasets
  set preview_status = 'ready',
      preview_assets = p_assets,
      extent = p_extent,
      preview_error = null
  where id = p_dataset_id;
end;
$$;

-- Function to mark preview generation failed
create or replace function public.fail_preview_generation(
  p_dataset_id uuid,
  p_error text,
  p_retry boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_retry_count integer;
begin
  update public.platform_datasets
  set preview_retry_count = preview_retry_count + 1,
      preview_error = p_error,
      preview_status = case 
        when preview_retry_count >= 1 and p_retry then 'processing'
        else 'failed'
      end
  where id = p_dataset_id
  returning preview_retry_count into v_retry_count;
  
  if v_retry_count >= 1 and p_retry then
    -- Would trigger retry via background job
    perform pg_notify('preview_retry', p_dataset_id::text);
  end if;
end;
$$;

commit;