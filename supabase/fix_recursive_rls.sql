-- Fix infinite recursion in user_authorizations RLS policies
-- The SECURITY DEFINER functions querying user_authorizations cause infinite recursion
-- when called from RLS policies on the same table.
-- Fix: SET row_security = off inside the functions to bypass RLS for the lookup.

begin;

-- Fix is_platform_admin() - add row_security = off
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  set local row_security = off;
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

-- Fix can_manage_users() - add row_security = off
create or replace function public.can_manage_users()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  set local row_security = off;
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

-- Fix can_moderate_content() - add row_security = off
create or replace function public.can_moderate_content()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  set local row_security = off;
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.is_platform_admin = true
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

commit;