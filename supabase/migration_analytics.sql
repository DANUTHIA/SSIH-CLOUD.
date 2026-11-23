-- Apply after migration_payments.sql and migration_audit_log.sql
-- Creates analytics aggregation tables for owner dashboard

begin;

-- Owner analytics summary (materialized view refreshed periodically)
create table if not exists public.owner_analytics_summary (
  owner_id uuid not null references auth.users(id) on delete cascade,
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  
  -- View metrics
  listing_views bigint not null default 0,
  preview_opens bigint not null default 0,
  
  -- Request metrics
  access_requests bigint not null default 0,
  requests_approved bigint not null default 0,
  requests_denied bigint not null default 0,
  approval_rate numeric(5,2) not null default 0,
  
  -- Download metrics
  downloads bigint not null default 0,
  preview_only_grants bigint not null default 0,
  
  -- Revenue metrics
  revenue_kes bigint not null default 0,
  
  -- Alert metrics
  alerts_triggered bigint not null default 0,
  
  -- Time window
  period_start timestamptz not null,
  period_end timestamptz not null,
  
  updated_at timestamptz not null default now(),
  
  primary key (owner_id, dataset_id, period_start, period_end)
);

create index if not exists idx_owner_analytics_owner
  on public.owner_analytics_summary (owner_id, period_end desc);

-- Monthly impact summary (for email)
create table if not exists public.monthly_impact_summary (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  
  month timestamptz not null, -- First day of month
  
  -- Summary metrics
  total_uploads integer not null default 0,
  total_datasets integer not null default 0,
  total_requests integer not null default 0,
  total_downloads integer not null default 0,
  total_revenue_kes bigint not null default 0,
  total_alerts_triggered integer not null default 0,
  
  -- Top datasets by new demand
  top_datasets jsonb not null default '[]'::jsonb,
  -- top_datasets: [{ dataset_id, title, new_requests, new_downloads, revenue }]
  
  -- Demand by category
  demand_by_category jsonb not null default '{}'::jsonb,
  -- demand_by_category: { "Roads & Transport": { requests: 5, downloads: 3 }, ... }
  
  -- Demand by county
  demand_by_county jsonb not null default '{}'::jsonb,
  
  -- Organisation usage (for impact view)
  organisations_used jsonb not null default '[]'::jsonb,
  -- organisations_used: [{ org_id, org_name, request_count, download_count }]
  
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  
  unique (owner_id, month)
);

create index if not exists idx_monthly_impact_owner
  on public.monthly_impact_summary (owner_id, month desc);

-- RLS policies
alter table public.owner_analytics_summary enable row level security;

drop policy if exists "Owners can view their analytics" on public.owner_analytics_summary;
create policy "Owners can view their analytics"
on public.owner_analytics_summary for select
to authenticated
using (owner_id = auth.uid());

alter table public.monthly_impact_summary enable row level security;

drop policy if exists "Owners can view their impact summaries" on public.monthly_impact_summary;
create policy "Owners can view their impact summaries"
on public.monthly_impact_summary for select
to authenticated
using (owner_id = auth.uid());

commit;