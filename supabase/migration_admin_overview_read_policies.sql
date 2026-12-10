-- Apply after migration_document_metadata_rbac.sql, migration_dataset_interoperability.sql,
-- and migration_payments.sql. Allows platform admins to see the records shown in
-- administrative overview and organization verification.

begin;

drop policy if exists "Platform admins can view all organizations"
  on public.organizations;
create policy "Platform admins can view all organizations"
on public.organizations for select
to authenticated
using (public.is_platform_admin());

drop policy if exists "Platform admins can view all access requests"
  on public.dataset_access_requests;
create policy "Platform admins can view all access requests"
on public.dataset_access_requests for select
to authenticated
using (public.is_platform_admin());

drop policy if exists "Platform admins can view all access grants"
  on public.dataset_access_grants;
create policy "Platform admins can view all access grants"
on public.dataset_access_grants for select
to authenticated
using (public.is_platform_admin());

commit;
