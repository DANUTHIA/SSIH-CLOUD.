-- Idempotent migration: add cover_image_path to platform_datasets.
-- Apply this to the live DB; do NOT commit.
--
-- cover_image_path text null stores the dataset-previews storage path of an
-- optional owner-uploaded catalogue cover image, at
-- '<owner_id>/<dataset_id>/cover.<ext>'.
--
-- The cover is catalogue-card only. The generated preview remains the
-- honest look-inside on dataset detail views; the cover never replaces it.

begin;

alter table public.platform_datasets
  add column if not exists cover_image_path text;

commit;
