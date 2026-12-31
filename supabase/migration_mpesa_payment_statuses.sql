-- Expand M-Pesa payments status constraint to include 'flagged' and 'timeout'
-- Reference: payments.status originally allows ('pending','completed','failed','refunded','reversed')

begin;

alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('pending','completed','failed','refunded','reversed','flagged','timeout'));

commit;
