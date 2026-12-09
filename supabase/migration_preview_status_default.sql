-- Idempotent migration: fix preview_status default to avoid deadlock.
--
-- Root cause: platform_datasets.preview_status defaulted to 'processing', and
-- app/api/preview/generate/route.ts returned 200 "already in progress" when
-- preview_status === 'processing', skipping the generate-preview edge function
-- fetch entirely. Every dataset was born 'processing', so the fetch never ran.
--
-- Change the default to 'pending' and backfill stuck 'processing' rows whose
-- preview_error is NULL (never actually triggered) to 'pending'.
-- Run manually (e.g. supabase db push / psql). This file is not auto-applied.

alter table public.platform_datasets
  alter column preview_status set default 'pending';

update public.platform_datasets
set preview_status = 'pending'
where preview_status = 'processing'
  and preview_error is null;
