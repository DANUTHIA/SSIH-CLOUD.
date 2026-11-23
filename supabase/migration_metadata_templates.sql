-- Apply after migration_account_category.sql
-- Creates metadata templates table for bulk upload

begin;

create table if not exists public.metadata_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  metadata jsonb not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create index if not exists idx_metadata_templates_org
  on public.metadata_templates (organization_id);

alter table public.metadata_templates enable row level security;

drop policy if exists "Organization members can view templates" on public.metadata_templates;
create policy "Organization members can view templates"
on public.metadata_templates for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.organization_id = metadata_templates.organization_id
));

drop policy if exists "Organization admins can manage templates" on public.metadata_templates;
create policy "Organization admins can manage templates"
on public.metadata_templates for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() 
    and ua.organization_id = metadata_templates.organization_id
    and ua.role in ('admin', 'manager')
));

commit;