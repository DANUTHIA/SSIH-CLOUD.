-- Apply after migration_dataset_interoperability.sql
-- Adds content_sha256 column for duplicate detection

begin;

-- Add content_sha256 column for duplicate detection
alter table public.platform_datasets
  add column if not exists content_sha256 text;

-- Index for duplicate detection
create index if not exists idx_platform_datasets_content_sha256
  on public.platform_datasets (content_sha256)
  where content_sha256 is not null;

commit;