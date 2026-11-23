-- Apply after schema.sql (or migration_final.sql) and migration_document_metadata_rbac.sql.
-- Adds a public metadata catalogue with private file storage and owner-controlled access.

begin;

insert into storage.buckets (id, name, public)
values ('spatial-uploads', 'spatial-uploads', false)
on conflict (id) do update set public = false;

create table if not exists public.platform_datasets (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  document_type text not null check (document_type in (
    'CIDP', 'County Spatial Plan', 'Development Plan', 'GIS Dataset',
    'Survey Data', 'Report', 'Policy Document', 'BIM Model', 'Other'
  )),
  year smallint not null check (year between 1800 and 2200),
  county text not null check (length(trim(county)) > 0),
  format text not null check (format in (
    'GeoTIFF', 'PDF', 'Shapefile', 'GeoJSON', 'CSV', 'Excel',
    'KML', 'GeoPackage', 'ZIP', 'IFC', 'LAS', 'LAZ'
  )),
  description text not null check (length(trim(description)) > 0),
  owner_id uuid not null references auth.users(id) on delete restrict,
  owner_organization text not null check (length(trim(owner_organization)) > 0),
  access_level text not null default 'restricted'
    check (access_level in ('open', 'restricted')),
  access_conditions jsonb not null default '{"manual_approval": true}'::jsonb
    check (
      jsonb_typeof(access_conditions) = 'object'
      and access_conditions - 'identity' - 'organization' - 'payment' - 'manual_approval' = '{}'::jsonb
      and (not (access_conditions ? 'identity') or jsonb_typeof(access_conditions -> 'identity') = 'boolean')
      and (not (access_conditions ? 'organization') or jsonb_typeof(access_conditions -> 'organization') = 'boolean')
      and (not (access_conditions ? 'payment') or jsonb_typeof(access_conditions -> 'payment') = 'boolean')
      and (not (access_conditions ? 'manual_approval') or jsonb_typeof(access_conditions -> 'manual_approval') = 'boolean')
    ),
  file_name text not null,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  check (storage_path like owner_id::text || '/%'),
  check (
    case format
      when 'GeoTIFF' then lower(file_name) ~ '\.(tif|tiff)$'
      when 'PDF' then lower(file_name) ~ '\.pdf$'
      when 'Shapefile' then lower(file_name) ~ '\.zip$'
      when 'GeoJSON' then lower(file_name) ~ '\.(geojson|json)$'
      when 'CSV' then lower(file_name) ~ '\.csv$'
      when 'Excel' then lower(file_name) ~ '\.(xlsx|xls)$'
      when 'KML' then lower(file_name) ~ '\.kml$'
      when 'GeoPackage' then lower(file_name) ~ '\.gpkg$'
      when 'ZIP' then lower(file_name) ~ '\.zip$'
      when 'IFC' then lower(file_name) ~ '\.ifc$'
      when 'LAS' then lower(file_name) ~ '\.las$'
      when 'LAZ' then lower(file_name) ~ '\.laz$'
      else false
    end
  )
);

alter table public.platform_datasets
  add column if not exists version text,
  add column if not exists publisher text,
  add column if not exists theme text,
  add column if not exists sub_theme text,
  add column if not exists licence text,
  add column if not exists custom_licence_terms text,
  add column if not exists approval_mode text not null default 'manual',
  add column if not exists lifecycle_state text not null default 'published',
  add column if not exists preview_status text not null default 'processing',
  add column if not exists preview_enabled boolean not null default true,
  add column if not exists extent jsonb,
  add column if not exists source_crs text,
  add column if not exists quality jsonb not null default '{}'::jsonb,
  add column if not exists lineage jsonb not null default '[]'::jsonb,
  add column if not exists scheduled_publish_at timestamptz,
  add column if not exists free_category_policy jsonb not null default '{"students":false,"researchers":false}'::jsonb,
  add column if not exists file_pending boolean not null default false;

create table if not exists public.dataset_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid references public.dataset_categories(id) on delete restrict,
  retired boolean not null default false,
  sort_order integer not null default 0,
  unique (name, parent_id)
);

create index if not exists idx_platform_datasets_catalogue
  on public.platform_datasets (access_level, document_type, year, county, format);
create index if not exists idx_platform_datasets_owner
  on public.platform_datasets (owner_id, created_at desc);
create index if not exists idx_platform_datasets_search
  on public.platform_datasets using gin (
    to_tsvector('simple', title || ' ' || document_type || ' ' || county || ' ' ||
      owner_organization || ' ' || format || ' ' || description)
  );

create table if not exists public.dataset_access_requests (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  requester_organization text not null check (length(trim(requester_organization)) > 0),
  requested_format text not null check (requested_format in (
    'GeoTIFF', 'PDF', 'Shapefile', 'GeoJSON', 'CSV', 'Excel',
    'KML', 'GeoPackage', 'ZIP', 'IFC', 'LAS', 'LAZ'
  )),
  intended_use text not null check (length(trim(intended_use)) > 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'denied')),
  condition_checks jsonb not null default '{}'::jsonb
    check (
      jsonb_typeof(condition_checks) = 'object'
      and condition_checks - 'identity' - 'organization' - 'payment' - 'manual_approval' = '{}'::jsonb
      and (not (condition_checks ? 'identity') or jsonb_typeof(condition_checks -> 'identity') = 'boolean')
      and (not (condition_checks ? 'organization') or jsonb_typeof(condition_checks -> 'organization') = 'boolean')
      and (not (condition_checks ? 'payment') or jsonb_typeof(condition_checks -> 'payment') = 'boolean')
      and (not (condition_checks ? 'manual_approval') or jsonb_typeof(condition_checks -> 'manual_approval') = 'boolean')
    ),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_dataset_access_requests_requester
  on public.dataset_access_requests (requester_id, created_at desc);
create index if not exists idx_dataset_access_requests_dataset
  on public.dataset_access_requests (dataset_id, status, created_at desc);

alter table public.platform_datasets enable row level security;
alter table public.dataset_access_requests enable row level security;

drop policy if exists "Catalogue metadata is visible" on public.platform_datasets;
create policy "Catalogue metadata is visible"
on public.platform_datasets for select
to anon, authenticated
using (access_level = 'open' or auth.role() = 'authenticated');

drop policy if exists "Active users can publish catalogue datasets"
  on public.platform_datasets;
create policy "Active users can publish catalogue datasets"
on public.platform_datasets for insert
to authenticated
with check (
  public.is_active_hub_user()
  and owner_id = auth.uid()
  and storage_path like auth.uid()::text || '/%'
);

drop policy if exists "Dataset owners can edit their metadata"
  on public.platform_datasets;
create policy "Dataset owners can edit their metadata"
on public.platform_datasets for update
to authenticated
using (owner_id = auth.uid() and public.is_active_hub_user())
with check (owner_id = auth.uid() and public.is_active_hub_user());

drop policy if exists "Requesters and dataset owners can view access requests"
  on public.dataset_access_requests;
create policy "Requesters and dataset owners can view access requests"
on public.dataset_access_requests for select
to authenticated
using (
  requester_id = auth.uid()
  or exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id and d.owner_id = auth.uid()
  )
);

drop policy if exists "Active users can request restricted datasets"
  on public.dataset_access_requests;
create policy "Active users can request restricted datasets"
on public.dataset_access_requests for insert
to authenticated
with check (
  public.is_active_hub_user()
  and requester_id = auth.uid()
  and exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id
      and d.access_level = 'restricted'
      and d.owner_id <> auth.uid()
  )
);

drop policy if exists "Dataset owners can review access requests"
  on public.dataset_access_requests;
create policy "Dataset owners can review access requests"
on public.dataset_access_requests for update
to authenticated
using (
  status = 'pending'
  and exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id and d.owner_id = auth.uid()
  )
)
with check (
  status in ('approved', 'denied')
  and exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id
      and d.owner_id = auth.uid()
      and (
        status <> 'approved'
        or (
          (coalesce((d.access_conditions ->> 'identity')::boolean, false) = false
            or coalesce((condition_checks ->> 'identity')::boolean, false))
          and (coalesce((d.access_conditions ->> 'organization')::boolean, false) = false
            or coalesce((condition_checks ->> 'organization')::boolean, false))
          and (coalesce((d.access_conditions ->> 'payment')::boolean, false) = false
            or coalesce((condition_checks ->> 'payment')::boolean, false))
          and (coalesce((d.access_conditions ->> 'manual_approval')::boolean, true) = false
            or coalesce((condition_checks ->> 'manual_approval')::boolean, false))
        )
      )
  )
);

revoke all on public.platform_datasets, public.dataset_access_requests
  from anon, authenticated;
grant select on public.platform_datasets to anon, authenticated;
grant insert, update on public.platform_datasets to authenticated;
grant select, insert, update on public.dataset_access_requests to authenticated;

drop policy if exists "Authenticated users can upload spatial files" on storage.objects;
drop policy if exists "Active users can upload their catalogue dataset files" on storage.objects;
create policy "Active users can upload their catalogue dataset files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'spatial-uploads'
  and public.is_active_hub_user()
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Owners can remove unregistered catalogue uploads"
  on storage.objects;
create policy "Owners can remove unregistered catalogue uploads"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'spatial-uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and not exists (
    select 1 from public.platform_datasets d
    where d.storage_path = storage.objects.name
  )
);

drop policy if exists "Authenticated users can view spatial files" on storage.objects;
drop policy if exists "Open or approved catalogue files are accessible" on storage.objects;
create policy "Open or approved catalogue files are accessible"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'spatial-uploads'
  and exists (
    select 1
    from public.platform_datasets d
    where d.storage_path = storage.objects.name
      and (
        d.access_level = 'open'
        or (auth.uid() is not null and d.owner_id = auth.uid())
        or exists (
          select 1
          from public.dataset_access_requests r
          where r.dataset_id = d.id
            and r.requester_id = auth.uid()
            and r.status = 'approved'
            and (
              (coalesce((d.access_conditions ->> 'identity')::boolean, false) = false
                or coalesce((r.condition_checks ->> 'identity')::boolean, false))
              and (coalesce((d.access_conditions ->> 'organization')::boolean, false) = false
                or coalesce((r.condition_checks ->> 'organization')::boolean, false))
              and (coalesce((d.access_conditions ->> 'payment')::boolean, false) = false
                or coalesce((r.condition_checks ->> 'payment')::boolean, false))
              and (coalesce((d.access_conditions ->> 'manual_approval')::boolean, true) = false
                or coalesce((r.condition_checks ->> 'manual_approval')::boolean, false))
            )
        )
      )
  )
);

commit;
