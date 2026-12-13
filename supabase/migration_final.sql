-- After this baseline migration, apply migration_document_metadata_rbac.sql.

create extension if not exists pgcrypto;
create extension if not exists citext;

insert into storage.buckets (id, name, public)
values ('spatial-uploads', 'spatial-uploads', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('verification-documents', 'verification-documents', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated users can upload spatial files" on storage.objects;
create policy "Authenticated users can upload spatial files"
on storage.objects for insert
to authenticated
with check (bucket_id = 'spatial-uploads');

drop policy if exists "Authenticated users can view spatial files" on storage.objects;
create policy "Authenticated users can view spatial files"
on storage.objects for select
to authenticated
using (bucket_id = 'spatial-uploads');

drop policy if exists "Authenticated users can upload verification documents" on storage.objects;
create policy "Authenticated users can upload verification documents"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Authenticated users can view verification documents" on storage.objects;
create policy "Authenticated users can view verification documents"
on storage.objects for select
to authenticated
using (
  bucket_id = 'verification-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create table if not exists public.registration_applications (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  portal text not null check (portal in ('student', 'professional')),
  email citext not null unique,
  full_name text not null,
  institution text,
  program text,
  student_id text,
  organization_name text,
  organization_type text,
  occupation text,
  role text,
  phone text,
  verification_document_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'archived')),
  review_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'registration_applications'
      and column_name = 'verification_document_url'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'registration_applications'
      and column_name = 'verification_document_path'
  ) then
    alter table public.registration_applications
    rename column verification_document_url to verification_document_path;
  end if;
end;
$$;

create index if not exists idx_registration_applications_status
on public.registration_applications(status);

create index if not exists idx_registration_applications_portal
on public.registration_applications(portal);

create table if not exists public.user_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  registration_id uuid not null unique references public.registration_applications(id) on delete restrict,
  portal text not null check (portal in ('student', 'professional')),
  role text not null default 'member' check (
    role in ('student', 'professional', 'reviewer', 'admin', 'manager', 'member')
  ),
  access_status text not null default 'approved' check (
    access_status in ('approved', 'suspended', 'rejected', 'revoked')
  ),
  is_active boolean not null default true,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_authorizations_access_status
on public.user_authorizations(access_status);

create index if not exists idx_user_authorizations_portal
on public.user_authorizations(portal);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_registration_applications_updated_at on public.registration_applications;
create trigger trg_registration_applications_updated_at
before update on public.registration_applications
for each row
execute function public.set_updated_at();

drop trigger if exists trg_user_authorizations_updated_at on public.user_authorizations;
create trigger trg_user_authorizations_updated_at
before update on public.user_authorizations
for each row
execute function public.set_updated_at();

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
      access_status,
      is_active,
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
      'approved',
      true,
      coalesce(auth.uid(), new.reviewed_by),
      coalesce(new.reviewed_at, now())
    )
    on conflict (registration_id) do update
    set
      user_id = excluded.user_id,
      portal = excluded.portal,
      role = excluded.role,
      access_status = excluded.access_status,
      is_active = true,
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
  end if;

  return new;
end;
$$;

drop trigger if exists trg_auto_create_authorization on public.registration_applications;
create trigger trg_auto_create_authorization
after insert or update of status on public.registration_applications
for each row
execute function public.on_registration_approved();

alter table public.registration_applications enable row level security;
alter table public.user_authorizations enable row level security;

drop policy if exists "Applicants can view their own registration" on public.registration_applications;
create policy "Applicants can view their own registration"
on public.registration_applications for select
to authenticated
using (auth_user_id = auth.uid());

drop policy if exists "Applicants can insert their own registration" on public.registration_applications;
create policy "Applicants can insert their own registration"
on public.registration_applications for insert
to authenticated
with check (auth_user_id = auth.uid());

drop policy if exists "Applicants can update their own registration before approval" on public.registration_applications;
drop policy if exists "Reviewers can manage registrations" on public.registration_applications;

drop policy if exists "Users can view own authorization" on public.user_authorizations;
create policy "Users can view own authorization"
on public.user_authorizations for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Reviewers can manage authorizations" on public.user_authorizations;

create or replace view public.approved_user_access as
select
  ua.id,
  ua.user_id,
  ra.email,
  ra.full_name,
  ua.portal,
  ua.role,
  ua.access_status,
  ua.is_active,
  ua.granted_at,
  ua.last_login_at
from public.user_authorizations ua
join public.registration_applications ra
  on ra.id = ua.registration_id
where ua.access_status = 'approved' and ua.is_active = true;

create table if not exists public.data_requests (
  id bigint generated by default as identity primary key,
  kind text not null check (kind in ('request', 'share')),
  direction text not null check (direction in ('incoming', 'outgoing')),
  sender_id uuid not null references auth.users(id),
  recipient text not null,
  subject text not null,
  details text not null,
  file_path text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.data_requests enable row level security;

drop policy if exists "Authenticated users can view exchange records" on public.data_requests;
create policy "Authenticated users can view exchange records"
on public.data_requests for select
to authenticated
using (true);

drop policy if exists "Authenticated users can create exchange records" on public.data_requests;
create policy "Authenticated users can create exchange records"
on public.data_requests for insert
to authenticated
with check (sender_id = auth.uid());
