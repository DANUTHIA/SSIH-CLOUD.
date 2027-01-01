-- Legacy Stripe billing storage. Daraja subscriptions use migration_payments.sql.

begin;

create table if not exists public.organization_stripe_subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text,
  tier text not null check (tier in ('small', 'medium', 'large')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly')),
  status text not null default 'active' check (status in ('active', 'past_due', 'canceled', 'trialing', 'incomplete')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_start timestamptz,
  trial_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id)
);

create index if not exists idx_organization_subscriptions_stripe_customer
  on public.organization_stripe_subscriptions (stripe_customer_id);

create index if not exists idx_organization_subscriptions_stripe_subscription
  on public.organization_stripe_subscriptions (stripe_subscription_id);

create index if not exists idx_organization_subscriptions_status
  on public.organization_stripe_subscriptions (status)
  where status in ('active', 'trialing', 'past_due');

alter table public.organization_stripe_subscriptions enable row level security;

drop policy if exists "Organization members can view subscription" on public.organization_stripe_subscriptions;
create policy "Organization members can view subscription"
on public.organization_stripe_subscriptions for select
to authenticated
using (
  exists (
    select 1 from public.user_authorizations ua
    where ua.user_id = auth.uid()
      and ua.organization_id = organization_stripe_subscriptions.organization_id
      and ua.org_role in ('admin', 'uploader')
  )
  or public.is_platform_admin()
);

drop policy if exists "Admins can manage subscriptions" on public.organization_stripe_subscriptions;
create policy "Admins can manage subscriptions"
on public.organization_stripe_subscriptions for all
to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

-- Trigger for updated_at
drop trigger if exists trg_organization_stripe_subscriptions_updated_at on public.organization_stripe_subscriptions;
create trigger trg_organization_stripe_subscriptions_updated_at
before update on public.organization_stripe_subscriptions
for each row execute function public.set_updated_at();

commit;