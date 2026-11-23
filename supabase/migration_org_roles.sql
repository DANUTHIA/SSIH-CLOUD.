-- Apply after migration_document_metadata_rbac.sql and migration_account_category.sql
-- Adds organization roles (Admin, Uploader, Member) and verification badge

begin;

-- Add org_role to user_authorizations (org-scoped role)
alter table public.user_authorizations
  add column if not exists org_role text
    check (org_role in ('admin', 'uploader', 'member'));

-- Add verification badge asset URL to organizations
alter table public.organizations
  add column if not exists badge_asset_url text,
  add column if not exists verified_at_admin timestamptz,
  add column if not exists verified_by_admin uuid references auth.users(id);

-- Create index for org role queries
create index if not exists idx_user_authorizations_org_role
  on public.user_authorizations (organization_id, org_role)
  where org_role is not null;

-- Update RLS for organizations - admins can manage members
drop policy if exists "Admins can manage org members" on public.user_authorizations;
create policy "Admins can manage org members"
on public.user_authorizations for all
to authenticated
using (
  exists (
    select 1 from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.organization_id = user_authorizations.organization_id
      and ua.org_role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.organization_id = user_authorizations.organization_id
      and ua.org_role = 'admin'
  )
);

-- Only admins and uploaders can publish datasets for their org
drop policy if exists "Org uploaders can publish" on public.platform_datasets;
create policy "Org uploaders can publish"
on public.platform_datasets for insert
to authenticated
with check (
  exists (
    select 1 from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.organization_id = platform_datasets.owner_organization
      and ua.org_role in ('admin', 'uploader')
  )
);

-- Only admins and uploaders can approve access requests for their org
drop policy if exists "Org uploaders can approve requests" on public.dataset_access_requests;
create policy "Org uploaders can approve requests"
on public.dataset_access_requests for update
to authenticated
using (
  exists (
    select 1 from public.platform_datasets d
    join public.user_authorizations ua on ua.organization_id = d.owner_organization
    where d.id = dataset_access_requests.dataset_id
      and ua.user_id = auth.uid()
      and ua.org_role in ('admin', 'uploader')
  )
);

-- Only admins can change other members' roles
-- This is enforced via the user_authorizations RLS policy above

commit;