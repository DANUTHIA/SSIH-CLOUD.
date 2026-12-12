-- Idempotent fix for registration_applications schema drift.
-- Adds columns the /api/auth/onboarding route inserts per portal type
-- that are missing from the live schema. Nullable, text unless noted.
-- No drops, no renames, no RLS/policy changes. Joseph applies SQL.

alter table public.registration_applications
  add column if not exists field_of_study text;

comment on column public.registration_applications.field_of_study is
  'Researcher field of study / major. Inserted by /api/auth/onboarding for researcher portal.';

alter table public.registration_applications
  add column if not exists researcher_id text;

comment on column public.registration_applications.researcher_id is
  'Researcher ID / staff number. Inserted by /api/auth/onboarding for researcher portal.';

alter table public.registration_applications
  add column if not exists researcher_email text;

comment on column public.registration_applications.researcher_email is
  'Researcher institutional email. Inserted by /api/auth/onboarding for researcher portal.';

alter table public.registration_applications
  add column if not exists admin_email text;

comment on column public.registration_applications.admin_email is
  'Administrator email. Inserted by /api/auth/onboarding for administrator portal.';

alter table public.registration_applications
  add column if not exists org_email text;

comment on column public.registration_applications.org_email is
  'Organization contact email. Inserted by /api/auth/onboarding for organization portal.';
