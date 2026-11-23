-- Apply after migration_dataset_interoperability.sql
-- Seeds the category/theme tree with 12 Level 1 themes and their Level 2 sub-themes

begin;

-- Clear existing categories (idempotent)
truncate table public.dataset_categories restart identity cascade;

-- Level 1 Themes
insert into public.dataset_categories (id, name, parent_id, sort_order) values
  ('a0000000-0000-0000-0000-000000000001', 'Roads & Transport', null, 1),
  ('a0000000-0000-0000-0000-000000000002', 'Land & Cadastre', null, 2),
  ('a0000000-0000-0000-0000-000000000003', 'Water & Sanitation', null, 3),
  ('a0000000-0000-0000-0000-000000000004', 'Environment & Natural Resources', null, 4),
  ('a0000000-0000-0000-0000-000000000005', 'Planning & Development', null, 5),
  ('a0000000-0000-0000-0000-000000000006', 'Agriculture', null, 6),
  ('a0000000-0000-0000-0000-000000000007', 'Health', null, 7),
  ('a0000000-0000-0000-0000-000000000008', 'Education', null, 8),
  ('a0000000-0000-0000-0000-000000000009', 'Energy', null, 9),
  ('a0000000-0000-0000-0000-000000000010', 'Boundaries & Administrative Units', null, 10),
  ('a0000000-0000-0000-0000-000000000011', 'Topography & Imagery', null, 11),
  ('a0000000-0000-0000-0000-000000000012', 'Climate & Disaster Risk', null, 12);

-- Level 2 Sub-themes
insert into public.dataset_categories (id, name, parent_id, sort_order) values
  -- Roads & Transport
  ('b0000000-0000-0000-0000-000000000001', 'Highways', 'a0000000-0000-0000-0000-000000000001', 1),
  ('b0000000-0000-0000-0000-000000000002', 'Urban Roads', 'a0000000-0000-0000-0000-000000000001', 2),
  ('b0000000-0000-0000-0000-000000000003', 'Rural Roads', 'a0000000-0000-0000-0000-000000000001', 3),
  -- Land & Cadastre
  ('b0000000-0000-0000-0000-000000000004', 'Survey & Deed Plans', 'a0000000-0000-0000-0000-000000000002', 1),
  ('b0000000-0000-0000-0000-000000000005', 'Land Use', 'a0000000-0000-0000-0000-000000000002', 2),
  ('b0000000-0000-0000-0000-000000000006', 'Parcels', 'a0000000-0000-0000-0000-000000000002', 3),
  -- Water & Sanitation
  ('b0000000-0000-0000-0000-000000000007', 'Water Supply', 'a0000000-0000-0000-0000-000000000003', 1),
  ('b0000000-0000-0000-0000-000000000008', 'Sanitation', 'a0000000-0000-0000-0000-000000000003', 2),
  ('b0000000-0000-0000-0000-000000000009', 'Water Resources', 'a0000000-0000-0000-0000-000000000003', 3),
  -- Planning & Development
  ('b0000000-0000-0000-0000-000000000010', 'County Plans', 'a0000000-0000-0000-0000-000000000005', 1),
  ('b0000000-0000-0000-0000-000000000011', 'Urban Plans', 'a0000000-0000-0000-0000-000000000005', 2),
  ('b0000000-0000-0000-0000-000000000012', 'Development Control', 'a0000000-0000-0000-0000-000000000005', 3);

-- Add theme_id and sub_theme_id foreign keys to platform_datasets
alter table public.platform_datasets
  add column if not exists theme_id uuid references public.dataset_categories(id) on delete restrict,
  add column if not exists sub_theme_id uuid references public.dataset_categories(id) on delete restrict;

-- Migrate existing theme/sub_theme text to foreign keys
update public.platform_datasets d
set theme_id = c.id
from public.dataset_categories c
where c.parent_id is null
  and c.name = d.theme
  and d.theme is not null;

update public.platform_datasets d
set sub_theme_id = c.id
from public.dataset_categories c
where c.parent_id is not null
  and c.name = d.sub_theme
  and d.sub_theme is not null;

-- Add index for category browsing
create index if not exists idx_platform_datasets_theme
  on public.platform_datasets (theme_id);
create index if not exists idx_platform_datasets_sub_theme
  on public.platform_datasets (sub_theme_id);

-- View for category tree with dataset counts
create or replace view public.dataset_categories_with_counts as
select
  c.id,
  c.name,
  c.parent_id,
  c.retired,
  c.sort_order,
  (
    select count(*)
    from public.platform_datasets d
    where d.theme_id = c.id
       or d.sub_theme_id = c.id
  ) as dataset_count,
  (
    select count(*)
    from public.dataset_categories sub
    where sub.parent_id = c.id
  ) as sub_theme_count
from public.dataset_categories c
where not c.retired
order by c.sort_order;

commit;