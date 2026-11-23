-- Apply after migration_preview_system.sql
-- Adds IFC metadata and point cloud columns to platform_datasets

begin;

-- Add IFC metadata columns
alter table public.platform_datasets
  add column if not exists ifc_metadata jsonb,
  add column if not exists georeferenced boolean not null default false,
  add column if not exists pointcloud_metadata jsonb;

-- Add index for georeferenced datasets
create index if not exists idx_platform_datasets_georeferenced
  on public.platform_datasets (georeferenced)
  where georeferenced = true;

-- Add comment for IFC metadata structure
comment on column public.platform_datasets.ifc_metadata is 'IFC-specific metadata: {projectName, authoringApplication, schemaVersion, elementCount, boundingBox, hasGeoreferencing, siteLocation}';
comment on column public.platform_datasets.pointcloud_metadata is 'Point cloud metadata: {pointCount, boundingBox, density, hasColor, hasClassification}';

commit;