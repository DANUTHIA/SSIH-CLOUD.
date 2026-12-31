-- Add pending_owner_approval column to dataset_access_grants for manual approval gate
-- Default false preserves existing grant behavior; callback sets true for manual-mode datasets

begin;

alter table public.dataset_access_grants
  add column if not exists pending_owner_approval boolean not null default false;

-- Index for efficient filtering of pending grants
create index if not exists idx_access_grants_pending_approval
  on public.dataset_access_grants (pending_owner_approval)
  where pending_owner_approval = true;

commit;