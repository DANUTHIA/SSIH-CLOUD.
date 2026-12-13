-- Add subscription_tier column to platform_datasets (idempotent)
-- Run after migration_payments.sql

begin;

alter table public.platform_datasets
  add column if not exists subscription_tier text
  check (subscription_tier in ('small', 'medium', 'large'));

create index if not exists idx_platform_datasets_subscription_tier
  on public.platform_datasets (subscription_tier)
  where subscription_tier is not null;

commit;