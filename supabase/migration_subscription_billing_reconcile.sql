begin;

do $$
begin
  if to_regclass('public.organization_subscriptions') is not null
    and not exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'organization_subscriptions'
        and column_name = 'subscriber_org_id'
    ) then
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'organization_subscriptions'
        and column_name in ('stripe_customer_id', 'stripe_subscription_id')
    ) then
      if to_regclass('public.organization_stripe_subscriptions') is not null then
        raise exception 'Both Stripe and Daraja subscription tables exist; reconcile organization_stripe_subscriptions before continuing.';
      end if;
      alter table public.organization_subscriptions
        rename to organization_stripe_subscriptions;
    else
      raise exception 'organization_subscriptions has an unsupported schema; inspect its columns and reconcile it before continuing.';
    end if;
  end if;
end
$$;

create table if not exists public.organization_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscriber_org_id uuid not null references public.organizations(id) on delete cascade,
  provider_org_id uuid not null references public.organizations(id) on delete cascade,
  tier_id text not null references public.subscription_tiers(id),
  status text not null default 'active'
    check (status in ('active', 'cancelled', 'expired', 'past_due')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  cancelled_at timestamptz,
  mpesa_subscription_id text,
  last_payment_id uuid references public.payments(id) on delete restrict,
  billing_cycle text not null default 'yearly'
    check (billing_cycle in ('yearly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscriber_org_id, provider_org_id)
);

alter table public.organization_subscriptions
  add column if not exists last_payment_id uuid references public.payments(id) on delete restrict,
  add column if not exists billing_cycle text not null default 'yearly';

do $$
declare
  missing_columns text;
begin
  select string_agg(required.column_name, ', ')
  into missing_columns
  from unnest(array[
    'subscriber_org_id', 'provider_org_id', 'tier_id', 'status',
    'current_period_start', 'current_period_end', 'cancelled_at', 'mpesa_subscription_id',
    'last_payment_id', 'billing_cycle'
  ]) as required(column_name)
  where not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'organization_subscriptions'
      and column_name = required.column_name
  );
  if missing_columns is not null then
    raise exception 'organization_subscriptions is missing required Daraja columns: %.', missing_columns;
  end if;
end
$$;

update public.organization_subscriptions
set status = 'past_due',
    updated_at = now()
where status = 'active'
  and last_payment_id is null;

create unique index if not exists idx_organization_subscriptions_last_payment
  on public.organization_subscriptions (last_payment_id)
  where last_payment_id is not null;

create index if not exists idx_organization_subscriptions_provider_tier_status
  on public.organization_subscriptions (provider_org_id, tier_id, status, current_period_end);

do $$
declare
  duplicate_pair record;
begin
  select subscriber_org_id, provider_org_id, count(*) as row_count
  into duplicate_pair
  from public.organization_subscriptions
  group by subscriber_org_id, provider_org_id
  having count(*) > 1
  limit 1;
  if found then
    raise exception 'Duplicate active subscription records exist for subscriber % and provider %; resolve them before continuing.',
      duplicate_pair.subscriber_org_id, duplicate_pair.provider_org_id;
  end if;
end
$$;

create unique index if not exists idx_organization_subscriptions_subscriber_provider
  on public.organization_subscriptions (subscriber_org_id, provider_org_id);

alter table public.organization_subscriptions enable row level security;

drop policy if exists "Subscriber org can view their subscriptions" on public.organization_subscriptions;
create policy "Subscriber org can view their subscriptions"
on public.organization_subscriptions for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = organization_subscriptions.subscriber_org_id
    and ua.access_status = 'approved'
    and ua.is_active
));

drop policy if exists "Provider org can view subscriptions to their datasets" on public.organization_subscriptions;
create policy "Provider org can view subscriptions to their datasets"
on public.organization_subscriptions for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid()
    and ua.organization_id = organization_subscriptions.provider_org_id
    and ua.access_status = 'approved'
    and ua.is_active
));

drop policy if exists "Service role can manage subscriptions" on public.organization_subscriptions;
create policy "Service role can manage subscriptions"
on public.organization_subscriptions for all
to service_role
using (true)
with check (true);

create or replace function public.activate_subscription_for_payment(p_payment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payment public.payments%rowtype;
  v_dataset public.platform_datasets%rowtype;
  v_existing public.organization_subscriptions%rowtype;
  v_subscriber_id uuid;
  v_provider_id uuid;
  v_tier_id text;
  v_tier_price integer;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_subscription_id uuid;
begin
  select * into v_payment
  from public.payments
  where id = p_payment_id and status = 'completed'
    and refund_status not in ('review_pending', 'approved', 'paid', 'rejected')
  for update;

  if not found or v_payment.pricing_model <> 'subscription'
    or v_payment.metadata ->> 'payment_kind' <> 'subscription' then
    raise exception 'A completed subscription payment is required.';
  end if;

  select * into v_dataset
  from public.platform_datasets
  where id = v_payment.dataset_id;

  v_subscriber_id := nullif(v_payment.metadata ->> 'subscriber_org_id', '')::uuid;
  v_provider_id := nullif(v_payment.metadata ->> 'provider_org_id', '')::uuid;
  v_tier_id := v_payment.metadata ->> 'subscription_tier';

  if v_dataset.pricing_model <> 'subscription'
    or v_dataset.access_level <> 'restricted'
    or v_dataset.owner_organization_id is null
    or v_dataset.owner_organization_id <> v_provider_id
    or v_dataset.subscription_tier <> v_tier_id
    or v_payment.payer_organization_id is distinct from v_subscriber_id
    or v_subscriber_id = v_provider_id then
    raise exception 'Subscription payment does not match the dataset owner, buyer, or tier.';
  end if;

  select price_kes_per_year into v_tier_price
  from public.subscription_tiers
  where id = v_tier_id;

  if v_tier_price is null or v_tier_price <> v_payment.amount_kes then
    raise exception 'Subscription payment amount does not match the published annual tier price.';
  end if;

  select * into v_existing
  from public.organization_subscriptions
  where subscriber_org_id = v_subscriber_id
    and provider_org_id = v_provider_id
  for update;

  if found and v_existing.last_payment_id = v_payment.id then
    return v_existing.id;
  end if;

  v_period_start := case
    when found and v_existing.current_period_end > now() then v_existing.current_period_end
    else now()
  end;
  v_period_end := v_period_start + interval '1 year';

  if v_existing.id is null then
    insert into public.organization_subscriptions (
      subscriber_org_id, provider_org_id, tier_id, status,
      current_period_start, current_period_end, cancelled_at,
      mpesa_subscription_id, last_payment_id, billing_cycle
    )
    values (
      v_subscriber_id, v_provider_id, v_tier_id, 'active',
      v_period_start, v_period_end, null,
      v_payment.mpesa_checkout_request_id, v_payment.id, 'yearly'
    )
    returning id into v_subscription_id;
  else
    update public.organization_subscriptions
    set tier_id = v_tier_id,
        status = 'active',
        current_period_start = v_period_start,
        current_period_end = v_period_end,
        cancelled_at = null,
        mpesa_subscription_id = v_payment.mpesa_checkout_request_id,
        last_payment_id = v_payment.id,
        billing_cycle = 'yearly',
        updated_at = now()
    where id = v_existing.id
    returning id into v_subscription_id;
  end if;

  return v_subscription_id;
end
$$;

revoke all on function public.activate_subscription_for_payment(uuid) from public, anon, authenticated;
grant execute on function public.activate_subscription_for_payment(uuid) to service_role;

commit;
