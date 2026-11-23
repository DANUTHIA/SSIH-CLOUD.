-- Apply after migration_payments.sql and migration_delivery_transformation.sql
-- Creates conversion job tracking tables

begin;

-- Conversion jobs
create table if not exists public.conversion_jobs (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  
  -- Source info
  source_format text not null,
  source_crs text,
  
  -- Target info
  target_format text not null,
  target_crs text,
  
  -- Job status
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  progress integer not null default 0,
  
  -- Output
  output_path text,
  output_size_bytes bigint,
  error_message text,
  
  -- Timing
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  
  -- Metadata
  conversion_notes text,
  licence_included boolean not null default true,
);

create index if not exists idx_conversion_jobs_dataset
  on public.conversion_jobs (dataset_id);
create index if not exists idx_conversion_jobs_user
  on public.conversion_jobs (requested_by);
create index if not exists idx_conversion_jobs_status
  on public.conversion_jobs (status);

-- RLS policies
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

commit;