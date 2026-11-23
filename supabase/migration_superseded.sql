-- Apply after migration_georeferencing.sql
-- Adds superseded_by column for version chaining

begin;

alter table public.platform_datasets
  add column if not exists superseded_by uuid references public.platform_datasets(id) on delete set null;

create index if not exists idx_platform_datasets_superseded_by
  on public.platform_datasets (superseded_by);

commit;