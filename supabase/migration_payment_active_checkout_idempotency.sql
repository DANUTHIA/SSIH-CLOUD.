begin;

do $$
declare
  duplicate_row record;
begin
  select dataset_id, payer_id, count(*) as payment_count
  into duplicate_row
  from public.payments
  where status in ('pending', 'flagged')
  group by dataset_id, payer_id
  having count(*) > 1
  limit 1;

  if found then
    raise exception 'Cannot add active checkout reservation: dataset % has % unresolved payments for payer %. Review these payments before retrying.',
      duplicate_row.dataset_id, duplicate_row.payment_count, duplicate_row.payer_id;
  end if;
end
$$;

do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.payments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
      and array_length(conkey, 1) = 1
      and (
        select attname
        from pg_attribute
        where attrelid = conrelid and attnum = conkey[1]
      ) = 'status'
  loop
    execute format('alter table public.payments drop constraint %I', constraint_row.conname);
  end loop;
end
$$;

alter table public.payments
  add constraint payments_status_check
  check (status in ('pending', 'completed', 'failed', 'refunded', 'reversed', 'timeout', 'flagged'));

alter table public.payments
  add column if not exists refund_status text not null default 'none',
  add column if not exists refund_reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists refund_reviewed_at timestamptz,
  add column if not exists refund_paid_at timestamptz;

update public.payments
set refund_status = 'none'
where refund_status is null;

alter table public.payments
  alter column refund_status set default 'none',
  alter column refund_status set not null;

alter table public.payments
  drop constraint if exists payments_refund_status_check;

alter table public.payments
  add constraint payments_refund_status_check
  check (refund_status in ('none', 'review_pending', 'approved', 'paid', 'rejected'));
create index if not exists idx_payments_refund_review
  on public.payments (refund_status, created_at)
  where refund_status in ('review_pending', 'approved');

create unique index if not exists idx_payments_one_active_checkout_per_dataset_payer
  on public.payments (dataset_id, payer_id)
  where status in ('pending', 'flagged');

commit;
