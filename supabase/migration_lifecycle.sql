-- Apply after migration_dataset_interoperability.sql
-- Adds lifecycle states and withdrawal columns

begin;

-- Add lifecycle state and withdrawal columns
alter table public.platform_datasets
  add column if not exists lifecycle_state text not null default 'published'
    check (lifecycle_state in ('draft', 'published', 'archived', 'withdrawn')),
  add column if not exists withdrawal_reason text,
  add column if not exists withdrawn_at timestamptz,
  add column if not exists withdrawn_by uuid references auth.users(id) on delete set null,
  add column if not exists withdrawal_notified_buyers boolean not null default false;

-- Add index for lifecycle state
create index if not exists idx_platform_datasets_lifecycle_state
  on public.platform_datasets (lifecycle_state);

-- RLS policy for lifecycle state changes (only owner can change)
drop policy if exists "Owners can update dataset lifecycle" on public.platform_datasets;
create policy "Owners can update dataset lifecycle"
on public.platform_datasets for update
to authenticated
using (owner_id = auth.uid())
with check (
  owner_id = auth.uid()
  and (
    lifecycle_state in ('draft', 'published', 'archived', 'withdrawn')
  )
);

-- Only admins can force withdraw
drop policy if exists "Admins can force withdraw datasets" on public.platform_datasets;
create policy "Admins can force withdraw datasets"
on public.platform_datasets for update
to authenticated
using (
  exists (
    select 1 from public.user_authorizations ua
    where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
  )
  and lifecycle_state = 'withdrawn'
);

commit;