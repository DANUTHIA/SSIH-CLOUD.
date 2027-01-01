begin;

alter table public.payments
  add column if not exists refund_status text not null default 'none';

update public.payments
set refund_status = 'none'
where refund_status is null;

alter table public.payments
  alter column refund_status set default 'none',
  alter column refund_status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.payments'::regclass
      and conname = 'payments_refund_status_check'
  ) then
    alter table public.payments
      add constraint payments_refund_status_check
      check (refund_status in ('none', 'review_pending', 'approved', 'paid', 'rejected'));
  end if;
end
$$;

create or replace function public.can_access_dataset_file(
  p_dataset_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  return (
  select case
    when d.id is null then false
    when d.access_level = 'open' then true
    when p_user_id is null or p_user_id is distinct from auth.uid() then false
    when d.owner_id = p_user_id then true
    else
      exists (
        select 1
        from public.dataset_access_grants g
        join public.user_authorizations ua on ua.user_id = g.grantee_id
        left join public.payments p on p.id = g.payment_id
        where g.dataset_id = d.id
          and g.grantee_id = p_user_id
          and g.revoked_at is null
          and ua.access_status = 'approved'
          and ua.is_active
          and not g.pending_owner_approval
          and (g.expires_at is null or g.expires_at > now())
          and (d.pricing_model <> 'fixed' or g.payment_id is not null)
          and (
            g.payment_id is null
            or (
              p.status = 'completed'
              and p.refund_status not in ('review_pending', 'approved', 'rejected', 'paid')
            )
          )
          and (
            d.pricing_model <> 'subscription'
            or exists (
              select 1
              from public.organization_subscriptions s
              join public.subscription_tiers st on st.id = s.tier_id
              join public.subscription_tiers required on required.id = d.subscription_tier
              where s.subscriber_org_id = ua.organization_id
                and s.provider_org_id = d.owner_organization_id
                and ua.account_category = 'organization'
                and s.status = 'active'
                and s.current_period_end > now()
                and case st.id
                  when 'small' then 1
                  when 'medium' then 2
                  when 'large' then 3
                  else 0
                end >= case required.id
                  when 'small' then 1
                  when 'medium' then 2
                  when 'large' then 3
                  else 4
                end
            )
          )
          and (
            (ua.account_category = 'student'
              and (
                not coalesce((d.free_category_policy ->> 'verified_students')::boolean, false)
                or ua.category_verified
              ))
            or (ua.account_category = 'researcher'
              and (
                not coalesce((d.free_category_policy ->> 'verified_researchers')::boolean, false)
                or ua.category_verified
              ))
            or ua.account_category not in ('student', 'researcher')
          )
      )
      or (
        d.pricing_model = 'subscription'
        and d.approval_mode = 'automatic'
        and d.owner_organization_id is not null
        and exists (
          select 1
          from public.user_authorizations ua
          join public.organization_subscriptions s
            on s.subscriber_org_id = ua.organization_id
          join public.subscription_tiers st on st.id = s.tier_id
          join public.subscription_tiers required on required.id = d.subscription_tier
          where ua.user_id = p_user_id
            and ua.access_status = 'approved'
            and ua.is_active
            and ua.account_category = 'organization'
            and s.provider_org_id = d.owner_organization_id
            and s.status = 'active'
            and s.current_period_end > now()
            and case st.id
              when 'small' then 1
              when 'medium' then 2
              when 'large' then 3
              else 0
            end >= case required.id
              when 'small' then 1
              when 'medium' then 2
              when 'large' then 3
              else 4
            end
        )
      )
  end
  from public.platform_datasets d
  where d.id = p_dataset_id
  );
end
$$;

revoke all on function public.can_access_dataset_file(uuid, uuid) from public;
grant execute on function public.can_access_dataset_file(uuid, uuid) to anon, authenticated;

drop policy if exists "Open or approved catalogue files are accessible" on storage.objects;
drop policy if exists "Authenticated users can view spatial files" on storage.objects;
drop policy if exists "Public can view open files" on storage.objects;
drop policy if exists "Dataset owners and grantees can view catalogue files" on storage.objects;
do $$
declare
  policy_row record;
begin
  for policy_row in
    select policy.polname
    from pg_policy policy
    where policy.polrelid = 'storage.objects'::regclass
      and policy.polcmd = 'r'
      and coalesce(pg_get_expr(policy.polqual, policy.polrelid), '') ilike '%spatial-uploads%'
  loop
    execute format('drop policy %I on storage.objects', policy_row.polname);
  end loop;
end
$$;

create policy "Dataset files require canonical access authorization"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'spatial-uploads'
  and exists (
    select 1
    from public.platform_datasets d
    where d.storage_path = storage.objects.name
      and public.can_access_dataset_file(d.id, auth.uid())
  )
);

commit;
