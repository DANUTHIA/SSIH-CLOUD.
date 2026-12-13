-- Organization provisioning on registration approval.
-- Idempotent: re-approval reuses the existing row, never duplicates.
-- Apply after migration_document_metadata_rbac.sql.

begin;

create unique index if not exists uq_organizations_canonical_name
  on public.organizations (canonical_name);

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
      account_category,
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
      new.portal,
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
      account_category = excluded.account_category,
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

commit;