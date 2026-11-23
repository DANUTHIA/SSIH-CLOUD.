-- Apply after migration_ifc_pointcloud.sql
-- Adds georeferencing columns to platform_datasets

begin;

-- Add georeferencing columns
alter table public.platform_datasets
  add column if not exists georeferencing_status text not null default 'not_needed'
    check (georeferencing_status in ('not_needed', 'pending', 'processing', 'proposed', 'confirmed', 'failed')),
  add column if not exists georeferencing_error text,
  add column if not exists georeferencing_method text
    check (georeferencing_method in ('printed_coordinates', 'place_names', 'feature_matching', 'manual')),
  add column if not exists georeferencing_control_points jsonb,
  add column if not exists georeferencing_transform_type text
    check (georeferencing_transform_type in ('polynomial_1', 'polynomial_2', 'polynomial_3', 'thin_plate_spline', 'projective')),
  add column if not exists georeferencing_rmse numeric,
  add column if not exists georeferencing_source_crs text,
  add column if not exists georeferencing_confirmed_by uuid references auth.users(id) on delete set null,
  add column if not exists georeferencing_confirmed_at timestamptz,
  add column if not exists source_crs text,
  add column if not exists georeferenced boolean not null default false;

-- Index for datasets needing georeferencing
create index if not exists idx_platform_datasets_georeferencing_status
  on public.platform_datasets (georeferencing_status)
  where georeferencing_status in ('pending', 'processing', 'proposed');

commit;