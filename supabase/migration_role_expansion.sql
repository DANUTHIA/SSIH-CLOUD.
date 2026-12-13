-- Apply after migration_account_category.sql and migration_security.sql
-- Expands account_category and role enums for Administrator and Organization/NGO user types
-- Adds admin enforcement columns

begin;

-- 1. Expand account_category enum in user_authorizations
alter table public.user_authorizations
  drop constraint if exists user_authorizations_account_category_check;

alter table public.user_authorizations
  add constraint user_authorizations_account_category_check
  check (account_category in ('student', 'researcher', 'professional', 'administrator', 'organization'));

-- 2. Expand role enum in user_authorizations
alter table public.user_authorizations
  drop constraint if exists user_authorizations_role_check;

alter table public.user_authorizations
  add constraint user_authorizations_role_check
  check (role in ('student', 'professional', 'reviewer', 'admin', 'manager', 'member', 'organization'));

-- 3. Add admin enforcement columns
alter table public.user_authorizations
  add column if not exists is_platform_admin boolean not null default false,
  add column if not exists admin_2fa_enforced boolean not null default true;

-- 4. Index for new categories
create index if not exists idx_user_authorizations_admin_category
  on public.user_authorizations (account_category)
  where account_category in ('administrator', 'organization');

create index if not exists idx_user_authorizations_is_platform_admin
  on public.user_authorizations (is_platform_admin)
  where is_platform_admin = true;

-- 5. Update registration_applications portal check constraint
alter table public.registration_applications
  drop constraint if exists registration_applications_portal_check;

alter table public.registration_applications
  add constraint registration_applications_portal_check
  check (portal in ('student', 'professional', 'administrator', 'organization'));

-- 6. Add admin-specific fields to registration_applications
alter table public.registration_applications
  add column if not exists admin_access_code text,
  add column if not exists organization_registration_number text;

-- 7. Update on_registration_approved trigger to handle new portals
create or replace function public.on_registration_approved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_trimmed_org_name text;
begin
  if new.status = 'approved' then
    insert into public.user_authorizations (
      user_id,
      registration_id,
      portal,
      role,
      account_category,
      access_status,
      is_active,
      can_upload,
      can_publish,
      is_platform_admin,
      admin_2fa_enforced,
      granted_by,
      granted_at
    )
    values (
      new.auth_user_id,
      new.id,
      new.portal,
      case new.portal
        when 'student' then 'student'
        when 'researcher' then 'professional'
        when 'professional' then 'professional'
        when 'organization' then 'organization'
        when 'administrator' then 'admin'
        else 'professional'
      end,
      new.portal,
      'approved',
      true,
      false,
      false,
      case when new.portal = 'administrator' then true else false end,
      case when new.portal = 'administrator' then true else false end,
      coalesce(auth.uid(), new.reviewed_by),
      coalesce(new.reviewed_at, now())
    )
    on conflict (registration_id) do update
    set
      user_id = excluded.user_id,
      portal = excluded.portal,
      role = excluded.role,
      account_category = excluded.account_category,
      access_status = excluded.access_status,
      is_active = true,
      is_platform_admin = excluded.is_platform_admin,
      admin_2fa_enforced = excluded.admin_2fa_enforced,
      granted_by = excluded.granted_by,
      granted_at = excluded.granted_at,
      updated_at = now();

    v_trimmed_org_name := nullif(trim(coalesce(new.organization_name, '')), '');
    if (new.portal = 'organization' or new.portal = 'professional')
       and v_trimmed_org_name is not null then
      select id into v_org_id
      from public.organizations
      where canonical_name = v_trimmed_org_name
      limit 1;

      if v_org_id is null then
        insert into public.organizations (
          canonical_name,
          organization_type,
          verification_status
        )
        values (
          v_trimmed_org_name,
          case
            when lower(coalesce(new.organization_type, '')) like '%government%' then 'government_agency'
            else 'approved_organization'
          end,
          'pending'
        )
        on conflict (canonical_name) do update
        set canonical_name = excluded.canonical_name
        returning id into v_org_id;
      end if;

      update public.user_authorizations
      set organization_id = v_org_id
      where registration_id = new.id;
    end if;
  else
    update public.user_authorizations
    set access_status = 'revoked',
        is_active = false,
        is_platform_admin = false,
        admin_2fa_enforced = false,
        revoked_at = now(),
        revoked_reason = 'Registration is no longer approved',
        updated_at = now()
    where registration_id = new.id;
  end if;

  return new;
end;
$$;

-- 8. Update is_platform_admin function to use new column
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

-- 9. Add can_manage_users and can_moderate_content functions
create or replace function public.can_manage_users()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

create or replace function public.can_moderate_content()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

-- 10. Grant execute on new functions
revoke all on function public.can_manage_users() from public, anon;
revoke all on function public.can_moderate_content() from public, anon;
grant execute on function public.can_manage_users() to authenticated;
grant execute on function public.can_moderate_content() to authenticated;

-- 11. Add RLS policies for admin content moderation
-- Admins can delete any dataset
drop policy if exists "Admins can delete any dataset" on public.platform_datasets;
create policy "Admins can delete any dataset"
on public.platform_datasets for delete
to authenticated
using (public.can_moderate_content());

-- Admins can delete any document
drop policy if exists "Admins can delete any document" on public.documents;
create policy "Admins can delete any document"
on public.documents for delete
to authenticated
using (public.can_moderate_content());

-- Admins can delete any document version
drop policy if exists "Admins can delete any document version" on public.document_versions;
create policy "Admins can delete any document version"
on public.document_versions for delete
to authenticated
using (public.can_moderate_content());

-- Admins can delete any message
drop policy if exists "Admins can delete any message" on public.messages;
create policy "Admins can delete any message"
on public.messages for delete
to authenticated
using (public.can_moderate_content());

-- Admins can ban/suspend users (update user_authorizations)
drop policy if exists "Admins can ban users" on public.user_authorizations;
create policy "Admins can ban users"
on public.user_authorizations for update
to authenticated
using (public.can_manage_users() and user_id <> auth.uid())
with check (public.can_manage_users() and user_id <> auth.uid());

commit;