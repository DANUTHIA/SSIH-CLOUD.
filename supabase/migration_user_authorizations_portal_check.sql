-- Widen user_authorizations portal check to all five portals.
-- Idempotent: safe to re-run; drops and re-adds the named check constraint.
-- Portals: student, researcher, professional, organization, administrator.

begin;

alter table public.user_authorizations
  drop constraint if exists user_authorizations_portal_check;

alter table public.user_authorizations
  add constraint user_authorizations_portal_check
  check (portal in ('student', 'researcher', 'professional', 'organization', 'administrator'));

commit;
