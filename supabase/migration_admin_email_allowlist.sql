-- Apply after migration_document_metadata_rbac.sql.
-- Administrative API access and database policies are limited to this verified account.

begin;

create or replace function public.current_verified_auth_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
  limit 1;
$$;

create or replace function public.is_allowlisted_admin_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and lower(btrim(u.email)) = 'markomars4142@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;

drop policy if exists "Applicants can insert pending registration"
  on public.registration_applications;
create policy "Applicants can insert pending registration"
on public.registration_applications for insert
to authenticated
with check (
  auth_user_id = auth.uid()
  and lower(email::text) = lower(public.current_verified_auth_email())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (
  verification_document_path is null
  or (storage.foldername(verification_document_path))[1] = auth.uid()::text
  )
);

drop policy if exists "Users can delete own unreferenced verification documents"
  on storage.objects;
create policy "Users can delete own unreferenced verification documents"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'verification-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
  and not exists (
  select 1
  from public.registration_applications application
  where application.auth_user_id = auth.uid()
    and application.verification_document_path = storage.objects.name
  )
);

create or replace function public.is_authorization_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_allowlisted_admin_user()
    and exists (
      select 1
      from public.user_authorizations ua
      where ua.user_id = auth.uid()
        and ua.portal = 'professional'
        and ua.role in ('reviewer', 'admin')
        and ua.access_status = 'approved'
        and ua.is_active
    );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_allowlisted_admin_user()
    and exists (
      select 1
      from public.user_authorizations ua
      where ua.user_id = auth.uid()
        and ua.portal = 'professional'
        and ua.role = 'admin'
        and ua.access_status = 'approved'
        and ua.is_active
    );
$$;

revoke all on function public.current_verified_auth_email() from public, anon;
revoke all on function public.is_allowlisted_admin_user() from public, anon;
revoke all on function public.is_authorization_reviewer() from public, anon;
revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.current_verified_auth_email() to authenticated;
grant execute on function public.is_allowlisted_admin_user() to authenticated;
grant execute on function public.is_authorization_reviewer() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;

commit;
