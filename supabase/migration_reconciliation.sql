-- Reconciliation migration: aligns live database with code expectations.
-- Report-only this session: do NOT apply. Review before running.
-- Idempotent: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / ON CONFLICT throughout.
-- Sections:
--   1. platform_datasets missing columns (Critical - upload fix)
--   2. platform_datasets theme_id/sub_theme_id naming mismatch
--   3. Storage buckets: dataset-previews, dataset-conversions (missing)
--   4. Missing tables (30 tables + 1 view) in dependency order, each with RLS + policies
--   5. Backported live RLS fixes (is_org_admin, row_security=off, user_authorizations policies)

begin;

-- ============================================================
-- 1. platform_datasets: add missing columns (Critical)
--    Live is missing: auto_approval_duration, content_sha256,
--    pricing_model, fixed_price_kes, preview_retry_count.
--    Present live (do not add): approval_mode, lifecycle_state,
--    scheduled_publish_at, free_category_policy.
-- ============================================================

alter table public.platform_datasets
  add column if not exists auto_approval_duration text
    check (auto_approval_duration in ('30_days', '90_days', '1_year', 'permanent')),
  add column if not exists content_sha256 text,
  add column if not exists pricing_model text
    check (pricing_model in ('free', 'fixed', 'subscription'))
    not null default 'free',
  add column if not exists fixed_price_kes numeric,
  add column if not exists preview_retry_count integer not null default 0;

-- ============================================================
-- 2. platform_datasets: theme_id / sub_theme_id naming mismatch
--    Live has theme / sub_theme as TEXT. Code expects theme_id /
--    sub_theme_id as UUID FKs to dataset_categories.
--    Fix direction: ADD theme_id/sub_theme_id FK columns, backfill
--    from existing theme/sub_theme text. Keep text columns for
--    backward compatibility (do NOT drop them).
-- ============================================================

alter table public.platform_datasets
  add column if not exists theme_id uuid
    references public.dataset_categories(id) on delete restrict,
  add column if not exists sub_theme_id uuid
    references public.dataset_categories(id) on delete restrict;

-- Backfill theme_id from theme text (Level 1 categories)
update public.platform_datasets d
set theme_id = c.id
from public.dataset_categories c
where c.parent_id is null
  and c.name = d.theme
  and d.theme is not null
  and d.theme_id is null;

-- Backfill sub_theme_id from sub_theme text (Level 2 categories)
update public.platform_datasets d
set sub_theme_id = c.id
from public.dataset_categories c
where c.parent_id is not null
  and c.name = d.sub_theme
  and d.sub_theme is not null
  and d.sub_theme_id is null;

create index if not exists idx_platform_datasets_theme_id
  on public.platform_datasets (theme_id);
create index if not exists idx_platform_datasets_sub_theme_id
  on public.platform_datasets (sub_theme_id);

-- ============================================================
-- 3. Storage buckets: dataset-previews, dataset-conversions (missing)
--    spatial-uploads and verification-documents already exist live.
-- ============================================================

insert into storage.buckets (id, name, public)
values ('dataset-previews', 'dataset-previews', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('dataset-conversions', 'dataset-conversions', false)
on conflict (id) do nothing;

-- Storage policies for dataset-previews (private bucket)
drop policy if exists "Public can view preview assets" on storage.objects;
create policy "Authenticated users can view preview assets"
on storage.objects for select
to authenticated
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

-- Storage policies for dataset-conversions (private bucket)
drop policy if exists "Owners can upload conversion assets" on storage.objects;
create policy "Owners can upload conversion assets"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'dataset-conversions'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Owners can view conversion assets" on storage.objects;
create policy "Owners can view conversion assets"
on storage.objects for select
to authenticated
using (
  bucket_id = 'dataset-conversions'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Owners can delete conversion assets" on storage.objects;
create policy "Owners can delete conversion assets"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'dataset-conversions'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- ============================================================
-- 4. Missing tables (30 tables + 1 view), dependency order.
--    Each table: CREATE IF NOT EXISTS, enable RLS, add policies.
-- ============================================================

-- 4a. subscription_tiers (migration_payments.sql)
create table if not exists public.subscription_tiers (
  id text primary key,
  name text not null,
  price_kes_per_year integer not null,
  description text,
  created_at timestamptz not null default now()
);

insert into public.subscription_tiers (id, name, price_kes_per_year, description) values
  ('small', 'Small', 15000, 'Up to 5 datasets per month'),
  ('medium', 'Medium', 35000, 'Up to 20 datasets per month'),
  ('large', 'Large', 75000, 'Unlimited datasets')
on conflict (id) do nothing;

alter table public.subscription_tiers enable row level security;

drop policy if exists "Authenticated users can view subscription tiers" on public.subscription_tiers;
create policy "Authenticated users can view subscription tiers"
on public.subscription_tiers for select
to authenticated
using (true);

-- 4b. price_bands (migration_payments.sql)
create table if not exists public.price_bands (
  id uuid primary key default gen_random_uuid(),
  document_type text not null,
  coverage text not null check (coverage in ('single_project', 'county_wide', 'national')),
  min_price_kes integer not null,
  max_price_kes integer not null,
  currency text not null default 'KES',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (document_type, coverage)
);

insert into public.price_bands (document_type, coverage, min_price_kes, max_price_kes) values
  ('CIDP', 'county_wide', 5000, 50000),
  ('CIDP', 'national', 50000, 200000),
  ('County Spatial Plan', 'county_wide', 10000, 100000),
  ('County Spatial Plan', 'national', 100000, 500000),
  ('Development Plan', 'single_project', 1000, 20000),
  ('Development Plan', 'county_wide', 20000, 100000),
  ('GIS Dataset', 'single_project', 500, 10000),
  ('GIS Dataset', 'county_wide', 10000, 50000),
  ('GIS Dataset', 'national', 50000, 200000),
  ('Survey Data', 'single_project', 1000, 20000),
  ('Survey Data', 'county_wide', 20000, 100000),
  ('Report', 'single_project', 500, 5000),
  ('Report', 'county_wide', 5000, 20000),
  ('Policy Document', 'single_project', 1000, 10000),
  ('Policy Document', 'county_wide', 10000, 50000),
  ('BIM Model', 'single_project', 5000, 50000),
  ('BIM Model', 'county_wide', 50000, 200000),
  ('Other', 'single_project', 500, 10000),
  ('Other', 'county_wide', 10000, 50000),
  ('Other', 'national', 50000, 200000)
on conflict (document_type, coverage) do nothing;

alter table public.price_bands enable row level security;

drop policy if exists "Authenticated users can view price bands" on public.price_bands;
create policy "Authenticated users can view price bands"
on public.price_bands for select
to authenticated
using (true);

-- 4c. payments (migration_payments.sql)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete restrict,
  payer_id uuid not null references auth.users(id) on delete restrict,
  payer_organization_id uuid references public.organizations(id) on delete set null,
  amount_kes integer not null,
  currency text not null default 'KES',
  pricing_model text not null check (pricing_model in ('fixed', 'subscription')),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'refunded', 'reversed')),
  mpesa_checkout_request_id text,
  mpesa_receipt_number text,
  mpesa_result_code text,
  mpesa_result_desc text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  refunded_at timestamptz,
  refund_reason text
);

create index if not exists idx_payments_dataset on public.payments (dataset_id);
create index if not exists idx_payments_payer on public.payments (payer_id);
create index if not exists idx_payments_status on public.payments (status);
create index if not exists idx_payments_mpesa_checkout on public.payments (mpesa_checkout_request_id);

alter table public.payments enable row level security;

drop policy if exists "Payers can view their payments" on public.payments;
create policy "Payers can view their payments"
on public.payments for select
to authenticated
using (payer_id = auth.uid());

drop policy if exists "Dataset owners can view payments for their datasets" on public.payments;
create policy "Dataset owners can view payments for their datasets"
on public.payments for select
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = payments.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Service role can manage payments" on public.payments;
create policy "Service role can manage payments"
on public.payments for all
to service_role
using (true);

-- 4d. dataset_access_grants (migration_payments.sql)
create table if not exists public.dataset_access_grants (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  grantee_id uuid not null references auth.users(id) on delete cascade,
  grantee_organization_id uuid references public.organizations(id) on delete set null,
  request_id uuid references public.dataset_access_requests(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  grant_type text not null check (grant_type in ('full', 'preview_only')),
  access_duration text not null check (access_duration in ('30_days', '90_days', '1_year', 'permanent')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  auto_granted boolean not null default false,
  free_category_policy_applied boolean not null default false,
  owner_exception boolean not null default false,
  created_at timestamptz not null default now(),
  unique (dataset_id, grantee_id)
);

create index if not exists idx_access_grants_dataset on public.dataset_access_grants (dataset_id);
create index if not exists idx_access_grants_grantee on public.dataset_access_grants (grantee_id);
create index if not exists idx_access_grants_active on public.dataset_access_grants (dataset_id, grantee_id)
  where revoked_at is null;

alter table public.dataset_access_grants enable row level security;

drop policy if exists "Grantees can view their grants" on public.dataset_access_grants;
create policy "Grantees can view their grants"
on public.dataset_access_grants for select
to authenticated
using (grantee_id = auth.uid());

drop policy if exists "Dataset owners can view grants for their datasets" on public.dataset_access_grants;
create policy "Dataset owners can view grants for their datasets"
on public.dataset_access_grants for select
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_access_grants.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Dataset owners can create grants" on public.dataset_access_grants;
create policy "Dataset owners can create grants"
on public.dataset_access_grants for insert
to authenticated
with check (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_access_grants.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Dataset owners can revoke grants" on public.dataset_access_grants;
create policy "Dataset owners can revoke grants"
on public.dataset_access_grants for update
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_access_grants.dataset_id and d.owner_id = auth.uid()
))
with check (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_access_grants.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Service role can manage grants" on public.dataset_access_grants;
create policy "Service role can manage grants"
on public.dataset_access_grants for all
to service_role
using (true);

-- 4e. conversion_jobs (migration_conversion_jobs.sql)
create table if not exists public.conversion_jobs (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  source_format text not null,
  source_crs text,
  target_format text not null,
  target_crs text,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  progress integer not null default 0,
  output_path text,
  output_size_bytes bigint,
  error_message text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  conversion_notes text,
  licence_included boolean not null default true
);

create index if not exists idx_conversion_jobs_dataset on public.conversion_jobs (dataset_id);
create index if not exists idx_conversion_jobs_user on public.conversion_jobs (requested_by);
create index if not exists idx_conversion_jobs_status on public.conversion_jobs (status);

alter table public.conversion_jobs enable row level security;

drop policy if exists "Users can view their conversion jobs" on public.conversion_jobs;
create policy "Users can view their conversion jobs"
on public.conversion_jobs for select
to authenticated
using (requested_by = auth.uid());

drop policy if exists "Users can create conversion jobs" on public.conversion_jobs;
create policy "Users can create conversion jobs"
on public.conversion_jobs for insert
to authenticated
with check (requested_by = auth.uid());

drop policy if exists "Dataset owners can view conversion jobs" on public.conversion_jobs;
create policy "Dataset owners can view conversion jobs"
on public.conversion_jobs for select
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = conversion_jobs.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Admins can manage all conversion jobs" on public.conversion_jobs;
create policy "Admins can manage all conversion jobs"
on public.conversion_jobs for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4f. monthly_impact_summary (migration_analytics.sql)
create table if not exists public.monthly_impact_summary (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  month timestamptz not null,
  total_uploads integer not null default 0,
  total_datasets integer not null default 0,
  total_requests integer not null default 0,
  total_downloads integer not null default 0,
  total_revenue_kes bigint not null default 0,
  total_alerts_triggered integer not null default 0,
  top_datasets jsonb not null default '[]'::jsonb,
  demand_by_category jsonb not null default '{}'::jsonb,
  demand_by_county jsonb not null default '{}'::jsonb,
  organisations_used jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (owner_id, month)
);

create index if not exists idx_monthly_impact_owner on public.monthly_impact_summary (owner_id, month desc);

alter table public.monthly_impact_summary enable row level security;

drop policy if exists "Owners can view their impact summaries" on public.monthly_impact_summary;
create policy "Owners can view their impact summaries"
on public.monthly_impact_summary for select
to authenticated
using (owner_id = auth.uid());

-- 4g. metadata_templates (migration_metadata_templates.sql)
create table if not exists public.metadata_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  metadata jsonb not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create index if not exists idx_metadata_templates_org on public.metadata_templates (organization_id);

alter table public.metadata_templates enable row level security;

drop policy if exists "Organization members can view templates" on public.metadata_templates;
create policy "Organization members can view templates"
on public.metadata_templates for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.organization_id = metadata_templates.organization_id
));

drop policy if exists "Organization admins can manage templates" on public.metadata_templates;
create policy "Organization admins can manage templates"
on public.metadata_templates for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = metadata_templates.organization_id
    and ua.role in ('admin', 'manager')
))
with check (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = metadata_templates.organization_id
    and ua.role in ('admin', 'manager')
));

-- 4h. api_keys (migration_api_keys.sql)
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  key_hash text not null,
  key_prefix text not null,
  scopes text[] not null default '{}',
  rate_limit_per_minute integer not null default 60,
  rate_limit_per_day integer not null default 10000,
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  last_used_at timestamptz,
  expires_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  unique (organisation_id, name)
);

create index if not exists idx_api_keys_org on public.api_keys (organisation_id);
create index if not exists idx_api_keys_hash on public.api_keys (key_hash);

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
  where ua.user_id = auth.uid() and ua.organization_id = api_keys.organisation_id
));

-- 4i. api_key_usage (migration_api_keys.sql)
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

create index if not exists idx_api_key_usage_key on public.api_key_usage (api_key_id, created_at desc);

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

-- 4j. ogc_endpoints (migration_api_keys.sql)
create table if not exists public.ogc_endpoints (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  service_type text not null check (service_type in ('wfs', 'wms', 'wmts', 'ogcapi-features')),
  enabled boolean not null default true,
  requires_api_key boolean not null default true,
  allowed_api_keys uuid[] not null default '{}',
  base_url text not null,
  layer_name text,
  crs text not null default 'EPSG:4326',
  bounding_box jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dataset_id, service_type)
);

create index if not exists idx_ogc_endpoints_dataset on public.ogc_endpoints (dataset_id);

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
      and exists (
        select 1 from public.user_authorizations ua
        where ua.user_id = auth.uid()
          and ua.organization_id = ak.organisation_id
      )
  )
));

-- 4k. message_threads (migration_messaging.sql)
create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid references public.platform_datasets(id) on delete set null,
  student_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references auth.users(id) on delete cascade,
  subject text,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_message_threads_student on public.message_threads (student_id);
create index if not exists idx_message_threads_provider on public.message_threads (provider_id);
create index if not exists idx_message_threads_dataset on public.message_threads (dataset_id);

alter table public.message_threads enable row level security;

drop policy if exists "Participants can view their threads" on public.message_threads;
create policy "Participants can view their threads"
on public.message_threads for select
to authenticated
using (student_id = auth.uid() or provider_id = auth.uid());

drop policy if exists "Students can create threads" on public.message_threads;
create policy "Students can create threads"
on public.message_threads for insert
to authenticated
with check (student_id = auth.uid() and exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.account_category in ('student', 'researcher')
));

drop policy if exists "Participants can update their threads" on public.message_threads;
create policy "Participants can update their threads"
on public.message_threads for update
to authenticated
using (student_id = auth.uid() or provider_id = auth.uid())
with check (student_id = auth.uid() or provider_id = auth.uid());

-- 4l. messages (migration_messaging.sql)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  message_type text not null default 'text' check (message_type in ('text', 'dataset_link', 'dataset_upload')),
  linked_dataset_id uuid references public.platform_datasets(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_messages_thread on public.messages (thread_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "Participants can view messages in their threads" on public.messages;
create policy "Participants can view messages in their threads"
on public.messages for select
to authenticated
using (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
on public.messages for insert
to authenticated
with check (sender_id = auth.uid() and exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

drop policy if exists "Participants can mark messages as read" on public.messages;
create policy "Participants can mark messages as read"
on public.messages for update
to authenticated
using (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
))
with check (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

-- 4m. data_wanted_posts (migration_data_wanted.sql)
create table if not exists public.data_wanted_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  theme_id uuid references public.dataset_categories(id) on delete set null,
  sub_theme_id uuid references public.dataset_categories(id) on delete set null,
  description text not null,
  county text,
  spatial_extent jsonb,
  time_period_start date,
  time_period_end date,
  preferred_formats text[] not null default '{}',
  purpose text not null,
  status text not null default 'open' check (status in ('open', 'answered', 'closed', 'expired')),
  answered_dataset_id uuid references public.platform_datasets(id) on delete set null,
  answered_at timestamptz,
  answered_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '90 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  renewed_at timestamptz,
  renewal_count integer not null default 0
);

create index if not exists idx_data_wanted_user on public.data_wanted_posts (user_id);
create index if not exists idx_data_wanted_theme on public.data_wanted_posts (theme_id);
create index if not exists idx_data_wanted_county on public.data_wanted_posts (county);
create index if not exists idx_data_wanted_status on public.data_wanted_posts (status);
create index if not exists idx_data_wanted_expires on public.data_wanted_posts (expires_at)
  where status = 'open';

alter table public.data_wanted_posts enable row level security;

drop policy if exists "Anyone can view open posts" on public.data_wanted_posts;
create policy "Anyone can view open posts"
on public.data_wanted_posts for select
to anon, authenticated
using (status in ('open', 'answered'));

drop policy if exists "Users can view their own posts" on public.data_wanted_posts;
create policy "Users can view their own posts"
on public.data_wanted_posts for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can create posts" on public.data_wanted_posts;
create policy "Users can create posts"
on public.data_wanted_posts for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can update their own posts" on public.data_wanted_posts;
create policy "Users can update their own posts"
on public.data_wanted_posts for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Admins can manage all posts" on public.data_wanted_posts;
create policy "Admins can manage all posts"
on public.data_wanted_posts for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4n. data_wanted_responses (migration_data_wanted.sql)
create table if not exists public.data_wanted_responses (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.data_wanted_posts(id) on delete cascade,
  responder_id uuid not null references auth.users(id) on delete cascade,
  response_type text not null check (response_type in ('link_existing', 'can_provide', 'message')),
  linked_dataset_id uuid references public.platform_datasets(id) on delete set null,
  message_thread_id uuid,
  message text,
  created_at timestamptz not null default now(),
  unique (post_id, responder_id, response_type)
);

create index if not exists idx_data_wanted_responses_post on public.data_wanted_responses (post_id);

alter table public.data_wanted_responses enable row level security;

drop policy if exists "Post owners and responders can view responses" on public.data_wanted_responses;
create policy "Post owners and responders can view responses"
on public.data_wanted_responses for select
to authenticated
using (exists (
  select 1 from public.data_wanted_posts p
  where p.id = data_wanted_responses.post_id
    and (p.user_id = auth.uid() or data_wanted_responses.responder_id = auth.uid())
));

drop policy if exists "Users can respond to posts" on public.data_wanted_responses;
create policy "Users can respond to posts"
on public.data_wanted_responses for insert
to authenticated
with check (responder_id = auth.uid());

drop policy if exists "Admins can manage all responses" on public.data_wanted_responses;
create policy "Admins can manage all responses"
on public.data_wanted_responses for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4o. notifications (migration_notifications.sql)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('access_request', 'access_approved', 'access_denied', 'payment_received', 'payment_refunded', 'auto_grant', 'access_expiring', 'access_revoked', 'message', 'dispute_update', 'search_alert', 'dataset_version', 'problem_report', 'security_alert')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  group_id uuid,
  group_count integer not null default 1
);

create index if not exists idx_notifications_user on public.notifications (user_id, read, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can view their notifications" on public.notifications;
create policy "Users can view their notifications"
on public.notifications for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can mark their notifications as read" on public.notifications;
create policy "Users can mark their notifications as read"
on public.notifications for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and read = true);

drop policy if exists "Service role can create notifications" on public.notifications;
create policy "Service role can create notifications"
on public.notifications for insert
to service_role
with check (true);

-- 4p. notification_settings (migration_notification_settings.sql)
create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_requests boolean not null default true,
  email_payments boolean not null default true,
  email_messages boolean not null default true,
  email_alerts boolean not null default true,
  email_reports boolean not null default true,
  email_security boolean not null default true,
  in_app_requests boolean not null default true,
  in_app_payments boolean not null default true,
  in_app_messages boolean not null default true,
  in_app_alerts boolean not null default true,
  in_app_reports boolean not null default true,
  in_app_security boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notification_settings_user on public.notification_settings (user_id);

alter table public.notification_settings enable row level security;

drop policy if exists "Users can manage their notification settings" on public.notification_settings;
create policy "Users can manage their notification settings"
on public.notification_settings for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- 4q1. saved_searches (migration_saved_searches.sql)
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  criteria jsonb not null default '{}'::jsonb,
  alert_frequency text not null default 'off' check (alert_frequency in ('off', 'instant', 'daily')),
  alert_email boolean not null default true,
  alert_in_app boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_triggered_at timestamptz,
  unique (user_id, name)
);

create index if not exists idx_saved_searches_user on public.saved_searches (user_id);

alter table public.saved_searches enable row level security;

drop policy if exists "Users can manage their saved searches" on public.saved_searches;
create policy "Users can manage their saved searches"
on public.saved_searches for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- 4q2. search_alerts (migration_saved_searches.sql)
create table if not exists public.search_alerts (
  id uuid primary key default gen_random_uuid(),
  saved_search_id uuid not null references public.saved_searches(id) on delete cascade,
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  trigger_type text not null check (trigger_type in ('new_dataset', 'new_version')),
  details jsonb not null default '{}'::jsonb,
  sent_email boolean not null default false,
  sent_in_app boolean not null default false,
  created_at timestamptz not null default now(),
  unique (saved_search_id, dataset_id, trigger_type)
);

create index if not exists idx_search_alerts_search on public.search_alerts (saved_search_id);
create index if not exists idx_search_alerts_dataset on public.search_alerts (dataset_id);

alter table public.search_alerts enable row level security;

drop policy if exists "Users can view alerts for their searches" on public.search_alerts;
create policy "Users can view alerts for their searches"
on public.search_alerts for select
to authenticated
using (exists (
  select 1 from public.saved_searches ss
  where ss.id = search_alerts.saved_search_id and ss.user_id = auth.uid()
));

-- 4q. dispute_cases (migration_disputes.sql)
create table if not exists public.dispute_cases (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  type text not null check (type in ('payment', 'licence_violation', 'misrepresentation')),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'closed', 'appealed')),
  complainant_id uuid not null references auth.users(id) on delete restrict,
  respondent_id uuid not null references auth.users(id) on delete restrict,
  dataset_id uuid references public.platform_datasets(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  access_grant_id uuid references public.dataset_access_grants(id) on delete set null,
  title text not null,
  description text not null,
  evidence jsonb not null default '[]'::jsonb,
  resolution text,
  resolution_type text check (resolution_type in ('dismissed', 'agreed', 'refund_ordered', 'dataset_taken_down', 'enforcement_action')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  enforcement_action_id uuid,
  appealed boolean not null default false,
  appeal_deadline timestamptz,
  appeal_submitted_at timestamptz,
  appeal_resolved_at timestamptz,
  appeal_resolution text,
  appeal_resolved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dispute_cases_complainant on public.dispute_cases (complainant_id);
create index if not exists idx_dispute_cases_respondent on public.dispute_cases (respondent_id);
create index if not exists idx_dispute_cases_dataset on public.dispute_cases (dataset_id);
create index if not exists idx_dispute_cases_status on public.dispute_cases (status);
create index if not exists idx_dispute_cases_type on public.dispute_cases (type);

alter table public.dispute_cases enable row level security;

drop policy if exists "Parties can view their dispute cases" on public.dispute_cases;
create policy "Parties can view their dispute cases"
on public.dispute_cases for select
to authenticated
using (complainant_id = auth.uid() or respondent_id = auth.uid());

drop policy if exists "Complainants can create cases" on public.dispute_cases;
create policy "Complainants can create cases"
on public.dispute_cases for insert
to authenticated
with check (complainant_id = auth.uid());

drop policy if exists "Parties can update their cases" on public.dispute_cases;
create policy "Parties can update their cases"
on public.dispute_cases for update
to authenticated
using (complainant_id = auth.uid() or respondent_id = auth.uid())
with check (complainant_id = auth.uid() or respondent_id = auth.uid());

drop policy if exists "Admins can manage all cases" on public.dispute_cases;
create policy "Admins can manage all cases"
on public.dispute_cases for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4r. case_evidence (migration_disputes.sql)
create table if not exists public.case_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.dispute_cases(id) on delete cascade,
  submitted_by uuid not null references auth.users(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('document', 'screenshot', 'link', 'text', 'file')),
  title text not null,
  description text,
  file_path text,
  url text,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_case_evidence_case on public.case_evidence (case_id);

alter table public.case_evidence enable row level security;

drop policy if exists "Parties can view case evidence" on public.case_evidence;
create policy "Parties can view case evidence"
on public.case_evidence for select
to authenticated
using (exists (
  select 1 from public.dispute_cases dc
  where dc.id = case_evidence.case_id
    and (dc.complainant_id = auth.uid() or dc.respondent_id = auth.uid())
));

drop policy if exists "Parties can submit evidence" on public.case_evidence;
create policy "Parties can submit evidence"
on public.case_evidence for insert
to authenticated
with check (submitted_by = auth.uid() and exists (
  select 1 from public.dispute_cases dc
  where dc.id = case_evidence.case_id
    and (dc.complainant_id = auth.uid() or dc.respondent_id = auth.uid())
));

drop policy if exists "Admins can manage all evidence" on public.case_evidence;
create policy "Admins can manage all evidence"
on public.case_evidence for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4s. enforcement_actions (migration_disputes.sql)
create table if not exists public.enforcement_actions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.dispute_cases(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('warning', 'feature_restriction', 'suspension', 'ban')),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  description text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_enforcement_actions_user on public.enforcement_actions (target_user_id, is_active);
create index if not exists idx_enforcement_actions_case on public.enforcement_actions (case_id);

alter table public.enforcement_actions enable row level security;

drop policy if exists "Target users can view their enforcement actions" on public.enforcement_actions;
create policy "Target users can view their enforcement actions"
on public.enforcement_actions for select
to authenticated
using (target_user_id = auth.uid());

drop policy if exists "Admins can manage enforcement actions" on public.enforcement_actions;
create policy "Admins can manage enforcement actions"
on public.enforcement_actions for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4t. breach_reports (migration_security.sql)
create table if not exists public.breach_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  affected_users_count integer not null default 0,
  reported_by uuid references auth.users(id) on delete set null,
  reported_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'notified_authorities')),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  notification_sent boolean not null default false,
  notification_sent_at timestamptz
);

create index if not exists idx_breach_reports_status on public.breach_reports (status);

alter table public.breach_reports enable row level security;

drop policy if exists "Admins can manage breach reports" on public.breach_reports;
create policy "Admins can manage breach reports"
on public.breach_reports for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4u. settings_audit_log (migration_admin_settings.sql)
create table if not exists public.settings_audit_log (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null,
  old_value text,
  new_value text not null,
  changed_by uuid not null references auth.users(id) on delete restrict,
  changed_at timestamptz not null default now(),
  change_reason text
);

create index if not exists idx_settings_audit_setting on public.settings_audit_log (setting_key);
create index if not exists idx_settings_audit_changed_by on public.settings_audit_log (changed_by);
create index if not exists idx_settings_audit_changed_at on public.settings_audit_log (changed_at desc);

alter table public.settings_audit_log enable row level security;

drop policy if exists "Admins can view settings audit log" on public.settings_audit_log;
create policy "Admins can view settings audit log"
on public.settings_audit_log for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- 4v. account_deletion_requests (migration_security.sql)
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'confirming', 'processing', 'completed', 'cancelled')),
  confirmation_token text,
  confirmed_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_account_deletion_requests_user on public.account_deletion_requests (user_id);

alter table public.account_deletion_requests enable row level security;

drop policy if exists "Users can manage their deletion requests" on public.account_deletion_requests;
create policy "Users can manage their deletion requests"
on public.account_deletion_requests for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- 4w. data_export_requests (migration_security.sql)
create table if not exists public.data_export_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'expired')),
  file_path text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_data_export_requests_user on public.data_export_requests (user_id);

alter table public.data_export_requests enable row level security;

drop policy if exists "Users can manage their export requests" on public.data_export_requests;
create policy "Users can manage their export requests"
on public.data_export_requests for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- 4x. device_alerts (migration_security.sql)
create table if not exists public.device_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_info text not null,
  ip_address inet,
  location text,
  alert_type text not null check (alert_type in ('new_device', 'new_location', 'suspicious_activity')),
  status text not null default 'unread' check (status in ('unread', 'read', 'dismissed')),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_device_alerts_user on public.device_alerts (user_id, status)
  where status = 'unread';

alter table public.device_alerts enable row level security;

drop policy if exists "Users can view their device alerts" on public.device_alerts;
create policy "Users can view their device alerts"
on public.device_alerts for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can mark their alerts as read" on public.device_alerts;
create policy "Users can mark their alerts as read"
on public.device_alerts for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and status in ('read', 'dismissed'));

-- 4y. user_sessions (migration_security.sql)
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_token text not null,
  device_info text,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  is_current boolean not null default false
);

create index if not exists idx_user_sessions_user on public.user_sessions (user_id, revoked_at)
  where revoked_at is null;

alter table public.user_sessions enable row level security;

drop policy if exists "Users can view their sessions" on public.user_sessions;
create policy "Users can view their sessions"
on public.user_sessions for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can revoke their sessions" on public.user_sessions;
create policy "Users can revoke their sessions"
on public.user_sessions for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and revoked_at is not null);

-- 4z. platform_settings (migration_admin_settings.sql)
create table if not exists public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value text not null,
  description text,
  category text not null,
  value_type text not null default 'string' check (value_type in ('string', 'integer', 'boolean', 'json')),
  is_admin_only boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_platform_settings_category on public.platform_settings (category);

insert into public.platform_settings (key, value, description, category, value_type) values
  ('price_band_cidp_county_min', '5000', 'Minimum price for county-wide CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_county_max', '50000', 'Maximum price for county-wide CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_national_min', '50000', 'Minimum price for national CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_national_max', '200000', 'Maximum price for national CIDP (KES)', 'pricing', 'integer'),
  ('price_band_spatial_county_min', '10000', 'Minimum price for county-wide GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_county_max', '50000', 'Maximum price for county-wide GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_national_min', '50000', 'Minimum price for national GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_national_max', '200000', 'Maximum price for national GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_survey_county_min', '10000', 'Minimum price for county-wide Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_county_max', '50000', 'Maximum price for county-wide Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_national_min', '50000', 'Minimum price for national Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_national_max', '200000', 'Maximum price for national Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_report_county_min', '5000', 'Minimum price for county-wide Report (KES)', 'pricing', 'integer'),
  ('price_band_report_county_max', '20000', 'Maximum price for county-wide Report (KES)', 'pricing', 'integer'),
  ('price_band_bim_county_min', '5000', 'Minimum price for county-wide BIM Model (KES)', 'pricing', 'integer'),
  ('price_band_bim_county_max', '50000', 'Maximum price for county-wide BIM Model (KES)', 'pricing', 'integer'),
  ('price_band_other_county_min', '1000', 'Minimum price for county-wide Other (KES)', 'pricing', 'integer'),
  ('price_band_other_county_max', '50000', 'Maximum price for county-wide Other (KES)', 'pricing', 'integer'),
  ('price_band_other_national_min', '50000', 'Minimum price for national Other (KES)', 'pricing', 'integer'),
  ('price_band_other_national_max', '200000', 'Maximum price for national Other (KES)', 'pricing', 'integer'),
  ('preview_vector_max_features', '1000', 'Maximum features in vector preview', 'preview', 'integer'),
  ('preview_vector_max_size_mb', '2', 'Maximum vector preview file size (MB)', 'preview', 'integer'),
  ('preview_raster_max_dimension', '1024', 'Maximum raster preview dimension (pixels)', 'preview', 'integer'),
  ('preview_pdf_max_width', '800', 'Maximum PDF thumbnail width (pixels)', 'preview', 'integer'),
  ('preview_tabular_preview_rows', '20', 'Number of preview rows for tabular data', 'preview', 'integer'),
  ('preview_total_max_size_mb', '5', 'Maximum total preview assets per dataset (MB)', 'preview', 'integer'),
  ('preview_retry_count', '1', 'Number of preview generation retries', 'preview', 'integer'),
  ('ifc_3d_preview_max_size_mb', '50', 'Maximum IFC file size for 3D preview (MB)', 'preview', 'integer'),
  ('georeferencing_rmse_warning_meters', '15', 'RMSE warning threshold in meters', 'georeferencing', 'integer'),
  ('georeferencing_min_control_points', '4', 'Minimum control points required', 'georeferencing', 'integer'),
  ('georeferencing_retry_count', '1', 'Number of georeferencing retries', 'georeferencing', 'integer'),
  ('signed_link_lifetime_hours', '24', 'Signed download link lifetime (hours)', 'security', 'integer'),
  ('session_timeout_hours', '24', 'Session timeout (hours)', 'security', 'integer'),
  ('password_min_length', '12', 'Minimum password length', 'security', 'integer'),
  ('2fa_required_for_admins', 'true', 'Require 2FA for org admins and uploaders', 'security', 'boolean'),
  ('2fa_required_for_uploaders', 'true', 'Require 2FA for uploaders', 'security', 'boolean'),
  ('device_alert_enabled', 'true', 'Send new device sign-in alerts', 'security', 'boolean'),
  ('report_threshold', '3', 'Number of unresolved reports to flag dataset', 'limits', 'integer'),
  ('saved_search_limit', '20', 'Maximum saved searches per user', 'limits', 'integer'),
  ('data_wanted_expiry_days', '90', 'Data Wanted post expiry (days)', 'limits', 'integer'),
  ('data_wanted_renewal_days', '90', 'Data Wanted renewal period (days)', 'limits', 'integer'),
  ('max_upload_size_mb', '200', 'Maximum upload size for IFC (MB)', 'limits', 'integer'),
  ('max_pointcloud_size_mb', '500', 'Maximum upload size for point clouds (MB)', 'limits', 'integer'),
  ('api_rate_limit_per_minute', '60', 'Default API rate limit per minute', 'api', 'integer'),
  ('api_rate_limit_per_day', '10000', 'Default API rate limit per day', 'api', 'integer'),
  ('maintenance_mode', 'false', 'Enable maintenance mode', 'general', 'boolean'),
  ('registration_open', 'true', 'Allow new user registrations', 'general', 'boolean'),
  ('default_approval_mode', 'manual', 'Default dataset approval mode', 'general', 'string'),
  ('default_access_duration', '90_days', 'Default access duration', 'general', 'string')
on conflict (key) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "Admins can manage platform settings" on public.platform_settings;
create policy "Admins can manage platform settings"
on public.platform_settings for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
))
with check (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

drop policy if exists "Anyone can read non-admin settings" on public.platform_settings;
create policy "Anyone can read non-admin settings"
on public.platform_settings for select
to anon, authenticated
using (is_admin_only = false);

-- 4aa. dataset_relationships (migration_dataset_relationships.sql)
create table if not exists public.dataset_relationships (
  id uuid primary key default gen_random_uuid(),
  source_dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  target_dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  relationship_type text not null check (relationship_type in ('Supersedes', 'Derived from', 'Part of')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (source_dataset_id, target_dataset_id, relationship_type)
);

create index if not exists idx_dataset_relationships_source on public.dataset_relationships (source_dataset_id);
create index if not exists idx_dataset_relationships_target on public.dataset_relationships (target_dataset_id);

alter table public.dataset_relationships enable row level security;

drop policy if exists "Dataset owners can manage relationships" on public.dataset_relationships;
create policy "Dataset owners can manage relationships"
on public.dataset_relationships for all
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_relationships.source_dataset_id and d.owner_id = auth.uid()
))
with check (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_relationships.source_dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Anyone can view dataset relationships" on public.dataset_relationships;
create policy "Anyone can view dataset relationships"
on public.dataset_relationships for select
to anon, authenticated
using (true);

-- 4bb. dataset_problem_reports (migration_problem_reports.sql)
create table if not exists public.dataset_problem_reports (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('wrong_location', 'corrupt_file', 'outdated_data', 'other')),
  description text not null,
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dataset_problem_reports_dataset on public.dataset_problem_reports (dataset_id);
create index if not exists idx_dataset_problem_reports_status on public.dataset_problem_reports (dataset_id, status)
  where status in ('open', 'investigating');

alter table public.dataset_problem_reports enable row level security;

drop policy if exists "Reporters can view their reports" on public.dataset_problem_reports;
create policy "Reporters can view their reports"
on public.dataset_problem_reports for select
to authenticated
using (reporter_id = auth.uid());

drop policy if exists "Dataset owners can view reports on their datasets" on public.dataset_problem_reports;
create policy "Dataset owners can view reports on their datasets"
on public.dataset_problem_reports for select
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_problem_reports.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Anyone can create problem reports" on public.dataset_problem_reports;
create policy "Anyone can create problem reports"
on public.dataset_problem_reports for insert
to authenticated
with check (reporter_id = auth.uid());

drop policy if exists "Dataset owners can update reports on their datasets" on public.dataset_problem_reports;
create policy "Dataset owners can update reports on their datasets"
on public.dataset_problem_reports for update
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_problem_reports.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Admins can manage all reports" on public.dataset_problem_reports;
create policy "Admins can manage all reports"
on public.dataset_problem_reports for all
to service_role
using (true);

-- 4cc. dataset_cross_references (migration_duplicate_detection.sql)
create table if not exists public.dataset_cross_references (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  cross_dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  relationship_type text not null check (relationship_type in ('duplicate', 'also_published_by', 'supersedes', 'superseded_by', 'derived_from', 'part_of')),
  confidence text not null default 'confirmed' check (confidence in ('suspected', 'confirmed', 'disputed')),
  notes text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (dataset_id, cross_dataset_id, relationship_type)
);

create index if not exists idx_dataset_cross_refs_dataset on public.dataset_cross_references (dataset_id);
create index if not exists idx_dataset_cross_refs_cross on public.dataset_cross_references (cross_dataset_id);

alter table public.dataset_cross_references enable row level security;

drop policy if exists "Dataset owners can manage cross references" on public.dataset_cross_references;
create policy "Dataset owners can manage cross references"
on public.dataset_cross_references for all
to authenticated
using (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_cross_references.dataset_id and d.owner_id = auth.uid()
))
with check (exists (
  select 1 from public.platform_datasets d
  where d.id = dataset_cross_references.dataset_id and d.owner_id = auth.uid()
));

drop policy if exists "Anyone can view cross references" on public.dataset_cross_references;
create policy "Anyone can view cross references"
on public.dataset_cross_references for select
to anon, authenticated
using (true);

-- ============================================================
-- 5. View: dataset_categories_with_counts (migration_category_tree.sql)
-- ============================================================

create or replace view public.dataset_categories_with_counts as
select
  c.id,
  c.name,
  c.parent_id,
  c.retired,
  c.sort_order,
  (
    select count(*)
    from public.platform_datasets d
    where d.theme_id = c.id
       or d.sub_theme_id = c.id
  ) as dataset_count,
  (
    select count(*)
    from public.dataset_categories sub
    where sub.parent_id = c.id
  ) as sub_theme_count
from public.dataset_categories c
where not c.retired
order by c.sort_order;

-- ============================================================
-- 6. Backported live RLS fixes (not in any migration file)
-- ============================================================

-- 6a. is_org_admin(p_org_id) function — live policies call it, not defined in any repo file.
--     Live definition: NO access_status/is_active checks, SET row_security TO 'off' as function attribute.
create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.organization_id = p_org_id
      and ua.org_role = 'admin'
  );
$function$;

-- 6b. row_security = off on is_platform_admin, can_manage_users, can_moderate_content
--     fix_recursive_rls.sql applied these live; migration files lack them (infinite recursion risk).
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$function$;

create or replace function public.can_manage_users()
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$function$;

create or replace function public.can_moderate_content()
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$function$;

-- 6c. user_authorizations "Admins can manage org members" policy — live has it, no repo file does.
--     Live form: only public.is_org_admin(organization_id), no subquery (avoids RLS recursion).
drop policy if exists "Admins can manage org members" on public.user_authorizations;
create policy "Admins can manage org members"
on public.user_authorizations for all
to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

commit;