-- Apply after migration_payments.sql and migration_analytics.sql
-- Creates API keys and OGC access tables

begin;

-- API keys for organisations
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  key_hash text not null, -- SHA-256 hash of the key
  key_prefix text not null, -- First 8 chars for display
  
  -- Permissions
  scopes text[] not null default '{}', -- e.g., ['search', 'metadata', 'download', 'ogc:features', 'ogc:tiles']
  
  -- Rate limiting
  rate_limit_per_minute integer not null default 60,
  rate_limit_per_day integer not null default 10000,
  
  -- Status
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  last_used_at timestamptz,
  expires_at timestamptz,
  
  -- Metadata
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  
  unique (organisation_id, name)
);

create index if not exists idx_api_keys_org
  on public.api_keys (organisation_id);
create index if not exists idx_api_keys_hash
  on public.api_keys (key_hash);

-- API key usage logs
create table if not exists public.api_key_usage (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  endpoint text not null,
  method text not null,
  status_code integer not null,
  response_time_ms integer,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_key_usage_key
  on public.api_key_usage (api_key_id, created_at desc);

-- OGC service endpoints configuration
create table if not exists public.ogc_endpoints (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  service_type text not null check (service_type in ('wfs', 'wms', 'wmts', 'ogcapi-features')),
  enabled boolean not null default true,
  
  -- Access control
  requires_api_key boolean not null default true,
  allowed_api_keys uuid[] not null default '{}', -- Empty = all org keys
  
  -- Service configuration
  base_url text not null, -- e.g., /ogc/wfs/{datasetId}
  layer_name text,
  crs text not null default 'EPSG:4326',
  bounding_box jsonb, -- { minx, miny, maxx, maxy }
  
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  unique (dataset_id, service_type)
);

create index if not exists idx_ogc_endpoints_dataset
  on public.ogc_endpoints (dataset_id);

-- RLS policies
alter table public.api_keys enable row level security;

drop policy if exists "Org admins can manage API keys" on public.api_keys;
create policy "Org admins can manage API keys"
on public.api_keys for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = api_keys.organisation_id
    and ua.org_role = 'admin'
))
with check (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = api_keys.organisation_id
    and ua.org_role = 'admin'
));

drop policy if exists "Org members can view API keys" on public.api_keys;
create policy "Org members can view API keys"
on public.api_keys for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = api_keys.organisation_id
));

alter table public.api_key_usage enable row level security;

drop policy if exists "Org admins can view API usage" on public.api_key_usage;
create policy "Org admins can view API usage"
on public.api_key_usage for select
to authenticated
using (exists (
  select 1 from public.api_keys ak
  join public.user_authorizations ua on ua.organization_id = ak.organisation_id
  where ak.id = api_key_usage.api_key_id
    and ua.user_id = auth.uid()
    and ua.org_role = 'admin'
));

alter table public.ogc_endpoints enable row level security;

drop policy if exists "Dataset owners can manage OGC endpoints" on public.ogc_endpoints;
create policy "Dataset owners can manage OGC endpoints"
on public.ogc_endpoints for all
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = ogc_endpoints.dataset_id and d.owner_id = auth.uid()
))
with check (exists (
  select 1 from public.platform_datasets d
  where d.id = ogc_endpoints.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "API key holders can access enabled OGC endpoints" on public.ogc_endpoints;
create policy "API key holders can access enabled OGC endpoints"
on public.ogc_endpoints for select
to authenticated
using (enabled = true and (
  allowed_api_keys = '{}' or exists (
    select 1 from public.api_keys ak
    where ak.id = ANY(ogc_endpoints.allowed_api_keys)
      and ak.organisation_id = (select organization_id from public.user_authorizations where user_id = auth.uid())
  )
));

commit;