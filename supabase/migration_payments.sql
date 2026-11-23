-- Apply after migration_superseded.sql
-- Creates payment and pricing tables

begin;

-- Price bands reference table (admin configurable)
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

-- Insert default price bands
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

-- Dataset pricing
alter table public.platform_datasets
  add column if not exists pricing_model text not null default 'free'
    check (pricing_model in ('free', 'fixed', 'subscription')),
  add column if not exists fixed_price_kes integer,
  add column if not exists subscription_tier text
    check (subscription_tier in ('small', 'medium', 'large')),
  add column if not exists coverage text
    check (coverage in ('single_project', 'county_wide', 'national')),
  add column if not exists price_band_review boolean not null default false,
  add column if not exists approval_mode text not null default 'manual'
    check (approval_mode in ('manual', 'automatic')),
  add column if not exists auto_approval_duration text
    check (auto_approval_duration in ('30_days', '90_days', '1_year', 'permanent')),
  add column if not exists free_category_policy jsonb not null default '{}'::jsonb;
  -- free_category_policy structure: { "verified_students": boolean, "verified_researchers": boolean }

-- Subscription tiers reference
create table if not exists public.subscription_tiers (
  id text primary key, -- 'small', 'medium', 'large'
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

-- Organizational subscriptions
create table if not exists public.organization_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscriber_org_id uuid not null references public.organizations(id) on delete cascade,
  provider_org_id uuid not null references public.organizations(id) on delete cascade,
  tier_id text not null references public.subscription_tiers(id),
  status text not null default 'active' check (status in ('active', 'cancelled', 'expired', 'past_due')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  cancelled_at timestamptz,
  mpesa_subscription_id text, -- M-Pesa STK Push subscription reference
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscriber_org_id, provider_org_id)
);

-- Payments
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

-- Access grants (separate from requests)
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
create index if not exists idx_access_grants_active on public.dataset_access_grants (dataset_id, grantee_id) where revoked_at is null and (expires_at is null or expires_at > now());

-- Add subscription_id to organizations for provider subscriptions
alter table public.organizations
  add column if not exists subscription_provider_id uuid references public.organizations(id) on delete set null,
  add column if not exists subscription_tier_id text references public.subscription_tiers(id) on delete set null,
  add column if not exists subscription_status text check (subscription_status in ('active', 'cancelled', 'expired')),
  add column if not exists subscription_expires_at timestamptz;

-- Update RLS for payments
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

-- Update RLS for access grants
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

-- Update RLS for subscriptions
alter table public.organization_subscriptions enable row level security;

drop policy if exists "Subscriber org can view their subscriptions" on public.organization_subscriptions;
create policy "Subscriber org can view their subscriptions"
on public.organization_subscriptions for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.organization_id = organization_subscriptions.subscriber_org_id
));

drop policy if exists "Provider org can view subscriptions to their datasets" on public.organization_subscriptions;
create policy "Provider org can view subscriptions to their datasets"
on public.organization_subscriptions for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.organization_id = organization_subscriptions.provider_org_id
));

drop policy if exists "Service role can manage subscriptions" on public.organization_subscriptions;
create policy "Service role can manage subscriptions"
on public.organization_subscriptions for all
to service_role
using (true);

commit;