-- Apply after migration_payments.sql
-- Adds account category and verification for Student/Researcher

begin;

-- Add account category to user_authorizations
alter table public.user_authorizations
  add column if not exists account_category text not null default 'professional'
    check (account_category in ('professional', 'researcher', 'student')),
  add column if not exists category_verified boolean not null default false,
  add column if not exists category_verified_at timestamptz,
  add column if not exists category_verified_by uuid references auth.users(id) on delete set null,
  add column if not exists institution_email text,
  add column if not exists institution_name text;

-- Add free_category_policy to platform_datasets (already added in migration_payments.sql as jsonb)
-- Structure: { "verified_students": boolean, "verified_researchers": boolean }

-- Add owner exception grants (already supported by owner_exception column in dataset_access_grants)

-- Index for category queries
create index if not exists idx_user_authorizations_category
  on public.user_authorizations (account_category)
  where account_category in ('student', 'researcher');

create index if not exists idx_user_authorizations_category_verified
  on public.user_authorizations (category_verified)
  where category_verified = true;

commit;