-- Apply after migration_dataset_interoperability.sql
-- Adds problem reports table and flagged_under_review column

begin;

-- Problem reports table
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

create index if not exists idx_dataset_problem_reports_dataset
  on public.dataset_problem_reports (dataset_id);
create index if not exists idx_dataset_problem_reports_status
  on public.dataset_problem_reports (dataset_id, status)
  where status in ('open', 'investigating');

-- Add flagged_under_review column to platform_datasets
alter table public.platform_datasets
  add column if not exists flagged_under_review boolean not null default false;

-- RLS policies for problem reports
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

commit;