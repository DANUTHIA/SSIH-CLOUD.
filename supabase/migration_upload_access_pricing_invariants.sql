begin;

alter table public.platform_datasets
  add column if not exists owner_organization_id uuid;

update public.platform_datasets d
set owner_organization_id = o.id
from public.organizations o
where d.owner_organization_id is null
  and lower(trim(d.owner_organization)) = lower(trim(o.canonical_name))
  and (
    select count(*)
    from public.organizations match
    where lower(trim(match.canonical_name)) = lower(trim(d.owner_organization))
  ) = 1;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.platform_datasets'::regclass
      and conname = 'platform_datasets_owner_organization_id_fkey'
  ) then
    alter table public.platform_datasets
      add constraint platform_datasets_owner_organization_id_fkey
      foreign key (owner_organization_id)
      references public.organizations(id)
      on delete restrict
      not valid;
  end if;
end
$$;

alter table public.platform_datasets
  validate constraint platform_datasets_owner_organization_id_fkey;

alter table public.platform_datasets
  drop constraint if exists platform_datasets_upload_access_pricing_check;

alter table public.platform_datasets
  add constraint platform_datasets_upload_access_pricing_check
  check (
    approval_mode in ('automatic', 'manual')
    and (
      (
        access_level = 'open'
        and pricing_model = 'free'
        and approval_mode = 'automatic'
        and fixed_price_kes is null
        and subscription_tier is null
      )
      or (
        access_level = 'restricted'
        and pricing_model = 'free'
        and fixed_price_kes is null
        and subscription_tier is null
      )
      or (
        access_level = 'restricted'
        and pricing_model = 'fixed'
        and fixed_price_kes > 0
        and subscription_tier is null
      )
      or (
        access_level = 'restricted'
        and pricing_model = 'subscription'
        and fixed_price_kes is null
        and subscription_tier in ('small', 'medium', 'large')
        and owner_organization_id is not null
      )
    )
  ) not valid;

alter table public.platform_datasets
  validate constraint platform_datasets_upload_access_pricing_check;

drop policy if exists "Active users can publish catalogue datasets"
  on public.platform_datasets;
do $$
declare
  policy_row record;
begin
  for policy_row in
    select policy.polname
    from pg_policy policy
    where policy.polrelid = 'public.platform_datasets'::regclass
      and policy.polcmd in ('a', '*')
  loop
    execute format('drop policy %I on public.platform_datasets', policy_row.polname);
  end loop;
end
$$;
create policy "Active users can publish catalogue datasets"
on public.platform_datasets for insert
to authenticated
with check (
  owner_id = auth.uid()
  and storage_path like auth.uid()::text || '/%'
  and exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.access_status = 'approved'
      and ua.is_active
      and ua.can_upload
      and ua.account_category in ('professional', 'organization')
      and (
        pricing_model <> 'subscription'
        or ua.account_category = 'organization'
      )
      and (
        owner_organization_id is null
        or (
          ua.organization_id is not null
          and ua.organization_id = owner_organization_id
          and ua.org_role in ('admin', 'uploader')
        )
      )
  )
);

drop policy if exists "Active users can upload their catalogue dataset files"
  on storage.objects;
drop policy if exists "Authenticated users can upload spatial files"
  on storage.objects;
do $$
declare
  policy_row record;
begin
  for policy_row in
    select policy.polname
    from pg_policy policy
    where policy.polrelid = 'storage.objects'::regclass
      and policy.polcmd in ('a', '*')
      and coalesce(pg_get_expr(policy.polwithcheck, policy.polrelid), '') ilike '%spatial-uploads%'
  loop
    execute format('drop policy %I on storage.objects', policy_row.polname);
  end loop;
end
$$;
create policy "Authorized publishers can upload catalogue files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'spatial-uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.access_status = 'approved'
      and ua.is_active
      and ua.can_upload
      and ua.account_category in ('professional', 'organization')
      and (
        ua.account_category = 'professional'
        or (
          ua.organization_id is not null
          and ua.org_role in ('admin', 'uploader')
        )
      )
  )
);

drop policy if exists "Active users can request restricted datasets"
  on public.dataset_access_requests;
create policy "Active users can request restricted free datasets"
on public.dataset_access_requests for insert
to authenticated
with check (
  public.is_active_hub_user()
  and requester_id = auth.uid()
  and exists (
    select 1
    from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id
      and d.access_level = 'restricted'
      and d.pricing_model = 'free'
      and d.owner_id <> auth.uid()
  )
);

drop policy if exists "Dataset owners can review access requests"
  on public.dataset_access_requests;
create policy "Dataset owners can review free access requests"
on public.dataset_access_requests for update
to authenticated
using (
  status = 'pending'
  and exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id
      and d.owner_id = auth.uid()
      and d.access_level = 'restricted'
      and d.pricing_model = 'free'
  )
)
with check (
  status in ('approved', 'denied')
  and exists (
    select 1 from public.platform_datasets d
    where d.id = dataset_access_requests.dataset_id
      and d.owner_id = auth.uid()
      and d.access_level = 'restricted'
      and d.pricing_model = 'free'
  )
);

commit;
