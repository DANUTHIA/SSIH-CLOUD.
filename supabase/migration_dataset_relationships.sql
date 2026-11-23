-- Apply after migration_superseded.sql
-- Creates dataset relationships table

begin;

create table if not exists public.dataset_relationships (
  id uuid primary key default gen_random_uuid(),
  source_dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  target_dataset_id uuid not null references public.platform_datasets(id) on delete cascade,
  relationship_type text not null check (relationship_type in ('Supersedes', 'Derived from', 'Part of')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (source_dataset_id, target_dataset_id, relationship_type)
);

create index if not exists idx_dataset_relationships_source
  on public.dataset_relationships (source_dataset_id);
create index if not exists idx_dataset_relationships_target
  on public.dataset_relationships (target_dataset_id);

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

commit;