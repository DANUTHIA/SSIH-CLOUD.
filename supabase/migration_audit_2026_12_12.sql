-- Idempotent migration recording database constraints applied live (audit 2026-12-12).
-- Safe to re-run: constraints and indexes are only added when absent.

-- platform_datasets: fixed pricing requires a positive price (defence in depth for stk-push)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.platform_datasets'::regclass
      and conname = 'platform_datasets_fixed_price_positive'
  ) then
    alter table public.platform_datasets
      add constraint platform_datasets_fixed_price_positive
      check (pricing_model <> 'fixed' or (fixed_price_kes is not null and fixed_price_kes > 0));
  end if;
end $$;

-- payments: amount must be positive
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.payments'::regclass
      and conname = 'payments_amount_positive'
  ) then
    alter table public.payments
      add constraint payments_amount_positive check (amount_kes > 0);
  end if;
end $$;

-- payments: unique checkout request id (when set)
create unique index if not exists payments_mpesa_checkout_request_id_unique
  on public.payments (mpesa_checkout_request_id)
  where mpesa_checkout_request_id is not null;

-- payments: unique receipt number (when set)
create unique index if not exists payments_mpesa_receipt_number_unique
  on public.payments (mpesa_receipt_number)
  where mpesa_receipt_number is not null;
