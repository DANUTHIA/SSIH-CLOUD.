-- Apply after migration_notifications.sql
-- Creates tables for saved searches and alerts

begin;

-- Saved searches
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  
  -- Search criteria (stored as JSON)
  criteria jsonb not null default '{}'::jsonb,
  -- criteria structure: { keyword, documentType, year, county, format, organization, publisher, access, spatialFilter, themeId, subThemeId }
  
  -- Alert settings
  alert_frequency text not null default 'off' check (alert_frequency in ('off', 'instant', 'daily')),
  alert_email boolean not null default true,
  alert_in_app boolean not null default true,
  
  -- Metadata
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_triggered_at timestamptz,
  
  unique (user_id, name)
);

create index if not exists idx_saved_searches_user
  on public.saved_searches (user_id);

-- Alert notifications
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

create index if not exists idx_search_alerts_search
  on public.search_alerts (saved_search_id);
create index if not exists idx_search_alerts_dataset
  on public.search_alerts (dataset_id);

-- RLS policies
alter table public.saved_searches enable row level security;

drop policy if exists "Users can manage their saved searches" on public.saved_searches;
create policy "Users can manage their saved searches"
on public.saved_searches for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

alter table public.search_alerts enable row level security;

drop policy if exists "Users can view alerts for their searches" on public.search_alerts;
create policy "Users can view alerts for their searches"
on public.search_alerts for select
to authenticated
using (exists (
  select 1 from public.saved_searches ss
  where ss.id = search_alerts.saved_search_id and ss.user_id = auth.uid()
));

commit;