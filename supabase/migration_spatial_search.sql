-- Apply after migration_document_metadata_rbac.sql
-- Adds PostGIS spatial search functions and utilities

begin;

-- Create exec_sql function for dynamic queries (restricted to service_role in production)
create or replace function public.exec_sql(sql text, params jsonb default '[]'::jsonb)
returns setof record
language plpgsql
security definer
set search_path = ''
as $$
declare
  row record;
  param_array text[];
  param_count int;
  i int;
begin
  if not exists (
    select 1 from pg_roles where rolname = current_user
  ) then
    raise exception 'Function must be called by a valid role';
  end if;

  param_count := jsonb_array_length(params);
  param_array := array_fill(null::text, array[param_count]);
  for i in 1..param_count loop
    param_array[i] := params->>(i-1);
  end loop;

  for row in execute format(sql) using param_array loop
    return next row;
  end loop;
  return;
end;
$$;

-- Grant exec_sql to authenticated users (with caution - in production restrict to service_role)
revoke all on function public.exec_sql(text, jsonb) from public, anon;
grant execute on function public.exec_sql(text, jsonb) to authenticated;

-- Create spatial search helper function
create or replace function public.search_datasets_spatial(
  search_geometry geometry,
  p_document_type text default null,
  p_year int default null,
  p_county text default null,
  p_format text default null,
  p_organization text default null,
  p_publisher text default null,
  p_access text default null,
  p_keyword text default null,
  p_limit int default 100,
  p_offset int default 0
)
returns table (
  id uuid,
  title text,
  document_type text,
  year int,
  county text,
  format text,
  description text,
  owner_id uuid,
  owner_organization text,
  access_level text,
  access_conditions jsonb,
  file_name text,
  storage_path text,
  version text,
  publisher text,
  preview_assets jsonb,
  preview_status text,
  extent geometry,
  licence text,
  custom_licence_terms text,
  quality jsonb,
  lineage jsonb,
  problem_reports_count int,
  geom geometry
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  select
    d.id,
    d.title,
    d.document_type,
    d.year,
    d.county,
    d.format,
    d.description,
    d.owner_id,
    d.owner_organization,
    d.access_level,
    d.access_conditions,
    d.file_name,
    d.storage_path,
    d.version,
    d.publisher,
    d.preview_assets,
    d.preview_status,
    d.extent,
    d.licence,
    d.custom_licence_terms,
    d.quality,
    d.lineage,
    d.problem_reports_count,
    d.geom
  from platform_datasets d
  where ST_Intersects(d.geom, search_geometry)
    and (p_document_type is null or d.document_type = p_document_type)
    and (p_year is null or d.year = p_year)
    and (p_county is null or d.county ILIKE '%' || p_county || '%')
    and (p_format is null or d.format = p_format)
    and (p_organization is null or d.owner_organization ILIKE '%' || p_organization || '%')
    and (p_publisher is null or d.publisher ILIKE '%' || p_publisher || '%')
    and (p_access is null or d.access_level = p_access)
    and (p_keyword is null or d.title ILIKE '%' || p_keyword || '%' or d.description ILIKE '%' || p_keyword || '%')
  order by d.created_at desc
  limit p_limit offset p_offset;
end;
$$;

-- Grant execute
revoke all on function public.search_datasets_spatial(geometry, text, int, text, text, text, text, text, text, int, int) from public, anon;
grant execute on function public.search_datasets_spatial(geometry, text, int, text, text, text, text, text, text, int, int) to authenticated;

-- Create count function for pagination
create or replace function public.count_datasets_spatial(
  search_geometry geometry,
  p_document_type text default null,
  p_year int default null,
  p_county text default null,
  p_format text default null,
  p_organization text default null,
  p_publisher text default null,
  p_access text default null,
  p_keyword text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  cnt bigint;
begin
  select count(*)
  into cnt
  from platform_datasets d
  where ST_Intersects(d.geom, search_geometry)
    and (p_document_type is null or d.document_type = p_document_type)
    and (p_year is null or d.year = p_year)
    and (p_county is null or d.county ILIKE '%' || p_county || '%')
    and (p_format is null or d.format = p_format)
    and (p_organization is null or d.owner_organization ILIKE '%' || p_organization || '%')
    and (p_publisher is null or d.publisher ILIKE '%' || p_publisher || '%')
    and (p_access is null or d.access_level = p_access)
    and (p_keyword is null or d.title ILIKE '%' || p_keyword || '%' or d.description ILIKE '%' || p_keyword || '%');
  return cnt;
end;
$$;

revoke all on function public.count_datasets_spatial(geometry, text, int, text, text, text, text, text, text) from public, anon;
grant execute on function public.count_datasets_spatial(geometry, text, int, text, text, text, text, text, text) to authenticated;

-- Create index for spatial search if not exists
create index if not exists idx_platform_datasets_geom_gist
  on public.platform_datasets using gist (geom);

-- Add RLS policy for spatial search (users can only search datasets they have access to)
drop policy if exists "Users can search accessible datasets" on public.platform_datasets;
create policy "Users can search accessible datasets"
on public.platform_datasets for select
to authenticated
using (
  public.can_read_spatial_document(id)
);

commit;