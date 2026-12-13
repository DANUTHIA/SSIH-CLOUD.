-- Apply after schema.sql or migration_final.sql.
-- Existing uploads remain in storage; new writes require an explicit verified grant.

begin;

create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null,
  organization_type text not null check (
    organization_type in ('government_agency', 'licensed_practice', 'approved_organization')
  ),
  jurisdiction_code text,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verified', 'suspended', 'revoked')
  ),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  verification_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (
      verification_status = 'verified'
      and verified_at is not null
      and verified_by is not null
    )
    or verification_status <> 'verified'
  )
);

create index if not exists idx_organizations_verified_name
  on public.organizations (canonical_name)
  where verification_status = 'verified';

alter table public.user_authorizations
  add column if not exists organization_id uuid
    references public.organizations(id) on delete restrict,
  add column if not exists license_number text,
  add column if not exists license_verified_at timestamptz,
  add column if not exists license_expires_at date,
  add column if not exists can_upload boolean not null default false,
  add column if not exists can_publish boolean not null default false;

create index if not exists idx_user_authorizations_org
  on public.user_authorizations (organization_id)
  where is_active and access_status = 'approved';

create table if not exists public.fiscal_calendars (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  jurisdiction_code text not null,
  calendar_name text not null,
  timezone_name text not null default 'UTC',
  fiscal_year_start_month smallint not null check (fiscal_year_start_month between 1 and 12),
  fiscal_year_start_day smallint not null check (fiscal_year_start_day between 1 and 31),
  valid_from date not null,
  valid_to date,
  rule_version text not null default '1',
  created_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from)
);

create index if not exists idx_fiscal_calendars_jurisdiction_dates
  on public.fiscal_calendars (jurisdiction_code, valid_from, valid_to);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  document_type text not null,
  jurisdiction_code text,
  classification text not null default 'unclassified' check (
    classification in ('unclassified', 'public', 'internal', 'restricted')
  ),
  visibility text not null default 'restricted' check (
    visibility in ('public', 'workspace', 'restricted')
  ),
  owner_organization_id uuid references public.organizations(id) on delete restrict,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (visibility <> 'public' or classification = 'public')
);

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete restrict,
  version_number integer not null check (version_number > 0),
  version_label text,
  status text not null default 'draft' check (
    status in ('draft', 'pending_review', 'published', 'withdrawn')
  ),
  document_date date not null,
  calendar_year smallint generated always as (
    extract(year from document_date)::smallint
  ) stored,
  fiscal_calendar_id uuid not null references public.fiscal_calendars(id) on delete restrict,
  fiscal_year_label text not null,
  fiscal_year_start date not null,
  fiscal_year_end date not null,
  source_organization_id uuid not null references public.organizations(id) on delete restrict,
  source_reference text,
  source_verified_at timestamptz,
  source_verified_by uuid references auth.users(id),
  uploaded_at timestamptz not null default clock_timestamp(),
  uploaded_by uuid not null references auth.users(id),
  storage_key text not null unique,
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  published_at timestamptz,
  supersedes_version_id uuid references public.document_versions(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (fiscal_year_start <= document_date and document_date <= fiscal_year_end),
  unique (document_id, version_number)
);

create index if not exists idx_documents_owner_created
  on public.documents (owner_organization_id, created_at desc);

create index if not exists idx_documents_type_jurisdiction
  on public.documents (document_type, jurisdiction_code);

create index if not exists idx_documents_search
  on public.documents using gin (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(document_type, '') || ' ' ||
      coalesce(jurisdiction_code, '')
    )
  );

create index if not exists idx_document_versions_year_status
  on public.document_versions (calendar_year, status, document_id);

create index if not exists idx_document_versions_fiscal_year
  on public.document_versions (fiscal_calendar_id, fiscal_year_label, status);

create index if not exists idx_document_versions_source_uploaded
  on public.document_versions (source_organization_id, uploaded_at desc);

create index if not exists idx_document_versions_uploader_uploaded
  on public.document_versions (uploaded_by, uploaded_at desc);

create table if not exists public.hub_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  old_status text,
  new_status text,
  occurred_at timestamptz not null default clock_timestamp()
);

create index if not exists idx_hub_audit_log_resource_time
  on public.hub_audit_log (resource_type, resource_id, occurred_at desc);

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

create or replace function public.is_active_hub_user()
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
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

create or replace function public.is_authorization_reviewer()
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
  select exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.portal = 'professional'
      and ua.role = 'admin'
      and ua.access_status = 'approved'
      and ua.is_active
  );
$$;

create or replace function public.current_authorized_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ua.organization_id
  from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.access_status = 'approved'
    and ua.is_active
  limit 1;
$$;

create or replace function public.can_read_spatial_document(target_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.documents d
    where d.id = target_document_id
      and public.is_active_hub_user()
      and (
        d.created_by = auth.uid()
        or (
            exists (
              select 1
              from public.document_versions v
              where v.document_id = d.id
                and v.uploaded_by = auth.uid()
            )
            or exists (
              select 1
              from public.document_versions v
              where v.document_id = d.id
                and v.status = 'published'
                and (
                  (
                    d.visibility = 'public'
                    and d.classification = 'public'
                    and v.source_verified_at is not null
                  )
                  or d.visibility = 'workspace'
                  or (
                    d.visibility = 'restricted'
                    and d.owner_organization_id =
                      public.current_authorized_organization_id()
                  )
                )
                and exists (
                  select 1
                  from public.organizations o
                  where o.id = v.source_organization_id
                    and o.verification_status = 'verified'
                    and (o.verification_expires_at is null or o.verification_expires_at > now())
                )
            )
        )
      )
  );
$$;

create or replace function public.can_upload_spatial_data()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_authorizations ua
    left join public.organizations o on o.id = ua.organization_id
    where ua.user_id = auth.uid()
      and ua.portal = 'professional'
      and ua.access_status = 'approved'
      and ua.is_active
      and ua.can_upload
      and (
        (
          o.verification_status = 'verified'
          and (o.verification_expires_at is null or o.verification_expires_at > now())
        )
        or (
          ua.license_number is not null
          and ua.license_verified_at is not null
          and ua.license_expires_at > current_date
        )
      )
  );
$$;

create or replace function public.can_publish_spatial_data()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_authorizations ua
    left join public.organizations o on o.id = ua.organization_id
    where ua.user_id = auth.uid()
      and ua.portal = 'professional'
      and ua.access_status = 'approved'
      and ua.is_active
      and ua.can_publish
      and (
        (
          o.verification_status = 'verified'
          and (o.verification_expires_at is null or o.verification_expires_at > now())
        )
        or (
          ua.license_number is not null
          and ua.license_verified_at is not null
          and ua.license_expires_at > current_date
        )
      )
  );
$$;

revoke all on function public.is_active_hub_user() from public, anon;
revoke all on function public.is_authorization_reviewer() from public, anon;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.current_authorized_organization_id() from public, anon;
revoke all on function public.can_read_spatial_document(uuid) from public, anon;
revoke all on function public.can_upload_spatial_data() from public, anon;
revoke all on function public.can_publish_spatial_data() from public, anon;
grant execute on function public.is_active_hub_user() to authenticated;
grant execute on function public.is_authorization_reviewer() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.current_authorized_organization_id() to authenticated;
grant execute on function public.can_read_spatial_document(uuid) to authenticated;
grant execute on function public.can_upload_spatial_data() to authenticated;
grant execute on function public.can_publish_spatial_data() to authenticated;

create or replace function public.stamp_spatial_document_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.uploaded_by := auth.uid();
    new.uploaded_at := clock_timestamp();
    new.source_verified_at := null;
    new.source_verified_by := null;
    new.published_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_stamp_spatial_document_version
  on public.document_versions;
create trigger trg_stamp_spatial_document_version
before insert on public.document_versions
for each row execute function public.stamp_spatial_document_version();

create or replace function public.protect_source_attestation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and (
    new.source_verified_at is distinct from old.source_verified_at
    or new.source_verified_by is distinct from old.source_verified_by
  ) then
    raise exception 'Source attestations can only be changed by an authorized verifier';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_source_attestation
  on public.document_versions;
create trigger trg_protect_source_attestation
before update on public.document_versions
for each row execute function public.protect_source_attestation();

create or replace function public.stamp_spatial_document_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    new.published_at := clock_timestamp();
  elsif new.status <> 'published' then
    new.published_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_stamp_spatial_document_published_at
  on public.document_versions;
create trigger trg_stamp_spatial_document_published_at
before update of status on public.document_versions
for each row execute function public.stamp_spatial_document_published_at();

create or replace function public.audit_hub_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op <> 'INSERT' then
    old_row := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    new_row := to_jsonb(new);
  end if;

  insert into public.hub_audit_log (
    actor_id,
    action,
    resource_type,
    resource_id,
    old_status,
    new_status
  )
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce(new_row ->> 'id', old_row ->> 'id'),
    coalesce(old_row ->> 'status', old_row ->> 'access_status', old_row ->> 'verification_status'),
    coalesce(new_row ->> 'status', new_row ->> 'access_status', new_row ->> 'verification_status')
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.audit_hub_row_change() from public, anon, authenticated;

drop trigger if exists trg_audit_registration_applications
  on public.registration_applications;
create trigger trg_audit_registration_applications
after insert or update or delete on public.registration_applications
for each row execute function public.audit_hub_row_change();

drop trigger if exists trg_audit_user_authorizations
  on public.user_authorizations;
create trigger trg_audit_user_authorizations
after insert or update or delete on public.user_authorizations
for each row execute function public.audit_hub_row_change();

drop trigger if exists trg_audit_organizations on public.organizations;
create trigger trg_audit_organizations
after insert or update or delete on public.organizations
for each row execute function public.audit_hub_row_change();

drop trigger if exists trg_audit_documents on public.documents;
create trigger trg_audit_documents
after insert or update or delete on public.documents
for each row execute function public.audit_hub_row_change();

drop trigger if exists trg_audit_document_versions on public.document_versions;
create trigger trg_audit_document_versions
after insert or update or delete on public.document_versions
for each row execute function public.audit_hub_row_change();

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

drop trigger if exists trg_documents_updated_at on public.documents;
create trigger trg_documents_updated_at
before update on public.documents
for each row execute function public.set_updated_at();

create or replace function public.on_registration_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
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
      can_upload,
      can_publish,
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
      false,
      false,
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
  else
    update public.user_authorizations
    set access_status = 'revoked',
        is_active = false,
        revoked_at = now(),
        revoked_reason = 'Registration is no longer approved',
        updated_at = now()
    where registration_id = new.id;
  end if;

  return new;
end;
$$;

alter table public.organizations enable row level security;
alter table public.fiscal_calendars enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.hub_audit_log enable row level security;

drop policy if exists "Authenticated users can upload spatial files" on storage.objects;
drop policy if exists "Verified professionals can upload spatial files" on storage.objects;
create policy "Verified professionals can upload spatial files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'spatial-uploads'
  and public.can_upload_spatial_data()
);

drop policy if exists "Authenticated users can view spatial files" on storage.objects;
drop policy if exists "Approved users can view spatial files" on storage.objects;
drop policy if exists "Users can view authorized spatial files" on storage.objects;
create policy "Users can view authorized spatial files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'spatial-uploads'
  and exists (
    select 1
    from public.document_versions v
    where v.storage_key = storage.objects.name
      and public.can_read_spatial_document(v.document_id)
  )
);

drop policy if exists "Authenticated users can upload verification documents"
  on storage.objects;
drop policy if exists "Users can upload own verification documents"
  on storage.objects;
create policy "Users can upload own verification documents"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Authenticated users can view verification documents"
  on storage.objects;
drop policy if exists "Users can view own verification documents"
  on storage.objects;
create policy "Users can view own verification documents"
on storage.objects for select
to authenticated
using (
  bucket_id = 'verification-documents'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_authorization_reviewer()
  )
);

drop policy if exists "Applicants can insert their own registration"
  on public.registration_applications;
drop policy if exists "Applicants can insert pending registration"
  on public.registration_applications;
create policy "Applicants can insert pending registration"
on public.registration_applications for insert
to authenticated
with check (
  auth_user_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and (
    verification_document_path is null
    or (storage.foldername(verification_document_path))[1] = auth.uid()::text
  )
);

drop policy if exists "Applicants can update their own registration before approval"
  on public.registration_applications;
drop policy if exists "Reviewers can manage registrations"
  on public.registration_applications;
drop policy if exists "Reviewers can view registrations"
  on public.registration_applications;
drop policy if exists "Reviewers can review other registrations"
  on public.registration_applications;

create policy "Reviewers can view registrations"
on public.registration_applications for select
to authenticated
using (public.is_authorization_reviewer());

create policy "Reviewers can review other registrations"
on public.registration_applications for update
to authenticated
using (
  public.is_authorization_reviewer()
  and auth_user_id <> auth.uid()
)
with check (
  public.is_authorization_reviewer()
  and auth_user_id <> auth.uid()
  and reviewed_by = auth.uid()
  and reviewed_at is not null
);

drop policy if exists "Reviewers can manage authorizations"
  on public.user_authorizations;
drop policy if exists "Admins can view authorizations"
  on public.user_authorizations;
drop policy if exists "Admins can manage other authorizations"
  on public.user_authorizations;
create policy "Admins can view authorizations"
on public.user_authorizations for select
to authenticated
using (user_id = auth.uid() or public.is_platform_admin());

create policy "Admins can manage other authorizations"
on public.user_authorizations for update
to authenticated
using (public.is_platform_admin() and user_id <> auth.uid())
with check (public.is_platform_admin() and user_id <> auth.uid());

drop policy if exists "Applicants can view their own registration"
  on public.registration_applications;
create policy "Applicants can view their own registration"
on public.registration_applications for select
to authenticated
using (auth_user_id = auth.uid());

drop policy if exists "Users can view own authorization"
  on public.user_authorizations;

revoke all on public.registration_applications from anon;
revoke insert, update, delete on public.registration_applications from authenticated;
grant select on public.registration_applications to authenticated;
grant insert (
  auth_user_id,
  portal,
  email,
  full_name,
  institution,
  program,
  student_id,
  organization_name,
  organization_type,
  occupation,
  role,
  phone,
  verification_document_path
) on public.registration_applications to authenticated;
grant update (status, review_notes, reviewed_by, reviewed_at)
  on public.registration_applications to authenticated;

revoke all on public.user_authorizations from anon;
revoke insert, update, delete on public.user_authorizations from authenticated;
grant select on public.user_authorizations to authenticated;
grant update (
  organization_id,
  license_number,
  license_verified_at,
  license_expires_at,
  can_upload,
  can_publish,
  role,
  access_status,
  is_active,
  granted_by,
  granted_at,
  revoked_at,
  revoked_reason
) on public.user_authorizations to authenticated;

alter table public.data_requests
  add column if not exists recipient_user_id uuid references auth.users(id),
  add column if not exists recipient_organization_id uuid
    references public.organizations(id) on delete restrict;

create index if not exists idx_data_requests_recipient_user_created
  on public.data_requests (recipient_user_id, created_at desc)
  where recipient_user_id is not null;

create index if not exists idx_data_requests_recipient_org_created
  on public.data_requests (recipient_organization_id, created_at desc)
  where recipient_organization_id is not null;

drop policy if exists "Authenticated users can view exchange records"
  on public.data_requests;
drop policy if exists "Approved users can view exchange records"
  on public.data_requests;
create policy "Approved users can view exchange records"
on public.data_requests for select
to authenticated
using (
  public.is_active_hub_user()
  and (
    sender_id = auth.uid()
    or recipient_user_id = auth.uid()
    or recipient_organization_id =
      public.current_authorized_organization_id()
  )
);

drop policy if exists "Authenticated users can create exchange records"
  on public.data_requests;
drop policy if exists "Approved users can create exchange records"
  on public.data_requests;
create policy "Approved users can create exchange records"
on public.data_requests for insert
to authenticated
with check (
  public.is_active_hub_user()
  and sender_id = auth.uid()
  and direction = 'outgoing'
  and (
    kind = 'request'
    or (kind = 'share' and public.can_publish_spatial_data())
  )
);

revoke all on public.data_requests from anon, authenticated;
grant select, insert on public.data_requests to authenticated;

revoke all on public.data_requests from anon;
revoke update, delete on public.data_requests from authenticated;
grant select, insert on public.data_requests to authenticated;

drop policy if exists "Authenticated users can view verified organizations"
  on public.organizations;
create policy "Authenticated users can view verified organizations"
on public.organizations for select
to authenticated
using (
  verification_status = 'verified'
  and (verification_expires_at is null or verification_expires_at > now())
);

drop policy if exists "Authenticated users can view fiscal calendars"
  on public.fiscal_calendars;
create policy "Authenticated users can view fiscal calendars"
on public.fiscal_calendars for select
to authenticated
using (true);

drop policy if exists "Authorized users can view documents"
  on public.documents;
create policy "Authorized users can view documents"
on public.documents for select
to authenticated
using (public.can_read_spatial_document(id));

drop policy if exists "Verified uploaders can create documents"
  on public.documents;
create policy "Verified uploaders can create documents"
on public.documents for insert
to authenticated
with check (
  public.can_upload_spatial_data()
  and created_by = auth.uid()
  and owner_organization_id is not distinct from
    public.current_authorized_organization_id()
);

drop policy if exists "Owners can edit document drafts"
  on public.documents;
create policy "Owners can edit document drafts"
on public.documents for update
to authenticated
using (
  public.can_upload_spatial_data()
  and
  created_by = auth.uid()
  and exists (
    select 1
    from public.document_versions v
    where v.document_id = documents.id
      and v.status = 'draft'
  )
  and not exists (
    select 1
    from public.document_versions v
    where v.document_id = documents.id
      and v.status = 'published'
  )
)
with check (
  public.can_upload_spatial_data()
  and
  created_by = auth.uid()
  and owner_organization_id is not distinct from
    public.current_authorized_organization_id()
  and exists (
    select 1
    from public.document_versions v
    where v.document_id = documents.id
      and v.status = 'draft'
  )
  and not exists (
    select 1
    from public.document_versions v
    where v.document_id = documents.id
      and v.status = 'published'
  )
);

drop policy if exists "Approved users can view document versions"
  on public.document_versions;
create policy "Approved users can view document versions"
on public.document_versions for select
to authenticated
using (
  public.is_active_hub_user()
  and (
    uploaded_by = auth.uid()
    or public.can_read_spatial_document(document_id)
  )
);

drop policy if exists "Verified uploaders can add document versions"
  on public.document_versions;
create policy "Verified uploaders can add document versions"
on public.document_versions for insert
to authenticated
with check (
  public.can_upload_spatial_data()
  and uploaded_by = auth.uid()
  and status = 'draft'
  and source_verified_at is null
  and source_verified_by is null
  and published_at is null
  and exists (
    select 1
    from public.documents d
    where d.id = document_versions.document_id
      and d.owner_organization_id is not distinct from
        public.current_authorized_organization_id()
  )
);

drop policy if exists "Publishers can publish verified document versions"
  on public.document_versions;
create policy "Publishers can publish verified document versions"
on public.document_versions for update
to authenticated
using (
  public.can_publish_spatial_data()
  and status in ('draft', 'pending_review', 'published')
  and exists (
    select 1
    from public.documents d
    where d.id = document_versions.document_id
      and d.owner_organization_id is not distinct from
        public.current_authorized_organization_id()
  )
)
with check (
  public.can_publish_spatial_data()
  and status in ('published', 'withdrawn')
  and source_verified_at is not null
  and source_verified_by is not null
  and exists (
    select 1
    from public.organizations o
    where o.id = document_versions.source_organization_id
      and o.verification_status = 'verified'
      and (o.verification_expires_at is null or o.verification_expires_at > now())
  )
  and exists (
    select 1
    from public.documents d
    where d.id = document_versions.document_id
      and d.owner_organization_id is not distinct from
        public.current_authorized_organization_id()
  )
);

drop policy if exists "Admins can view hub audit log" on public.hub_audit_log;
create policy "Admins can view hub audit log"
on public.hub_audit_log for select
to authenticated
using (public.is_platform_admin());

revoke all on public.organizations, public.fiscal_calendars,
  public.documents, public.document_versions, public.hub_audit_log
  from anon, authenticated;
revoke all on public.approved_user_access from anon, authenticated;
grant select on public.organizations, public.fiscal_calendars to authenticated;
grant select, insert, update on public.documents to authenticated;
grant select, insert on public.document_versions to authenticated;
grant update (status, published_at)
  on public.document_versions to authenticated;
grant select on public.hub_audit_log to authenticated;

do $$
begin
  if to_regclass('public.spatial_documents') is not null then
    execute 'revoke insert, update, delete on table public.spatial_documents from public, anon, authenticated';
  end if;
end;
$$;

-- Verification and fiscal-calendar changes are performed by trusted operators
-- or service_role, not directly by applicant accounts.
revoke insert, update, delete on public.organizations from anon, authenticated;
revoke insert, update, delete on public.fiscal_calendars from anon, authenticated;

commit;
