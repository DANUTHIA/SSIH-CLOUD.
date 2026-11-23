-- Apply after migration_dataset_interoperability.sql
-- Adds duplicate detection support

begin;

-- Already have content_sha256 in document_versions and platform_datasets
-- Add index for faster duplicate checks
create index if not exists idx_platform_datasets_content_sha256
  on public.platform_datasets (content_sha256)
  where content_sha256 is not null;

-- Also published by links table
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

create index if not exists idx_dataset_cross_refs_dataset
  on public.dataset_cross_references (dataset_id);
create index if not exists idx_dataset_cross_refs_cross
  on public.dataset_cross_references (cross_dataset_id);

-- RLS policies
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

commit;