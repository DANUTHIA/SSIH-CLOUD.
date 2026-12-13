-- Idempotent policy: members can view their organization
-- Run after migration_document_metadata_rbac.sql

drop policy if exists "Members can view their organization" on public.organizations;
create policy "Members can view their organization"
  on public.organizations for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_authorizations ua
      where ua.user_id = auth.uid()
        and ua.organization_id = public.organizations.id
        and ua.access_status = 'approved'
        and ua.is_active
    )
  );
