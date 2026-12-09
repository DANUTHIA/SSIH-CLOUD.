-- Idempotent seed for the public.dataset_categories theme/sub-theme tree.
-- Safe to re-run: every insert uses ON CONFLICT (id) DO NOTHING.
-- Does NOT truncate; does not alter platform_datasets or create indexes/views.
-- The fixed UUIDs below match the hardcoded theme/sub-theme IDs the upload form
-- sends (features/datasets/catalogue.ts) so theme_id/sub_theme_id FKs resolve.

-- Level 1 Themes (parent_id = null)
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
  ('a0000000-0000-0000-0000-000000000012', 'Climate & Disaster Risk', null, 12)
on conflict (id) do nothing;

-- Level 2 Sub-themes (parent_id references a Level 1 theme)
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
  ('b0000000-0000-0000-0000-000000000012', 'Development Control', 'a0000000-0000-0000-0000-000000000005', 3)
on conflict (id) do nothing;
