-- Apply after migration_saved_searches.sql
-- Creates notifications table for in-app notifications

begin;

-- Notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('access_request', 'access_approved', 'access_denied', 'payment_received', 'payment_refunded', 'auto_grant', 'access_expiring', 'access_revoked', 'message', 'dispute_update', 'search_alert', 'dataset_version', 'problem_report', 'security_alert')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  
  -- For grouping
  group_id uuid,
  group_count integer not null default 1
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, read, created_at desc);

-- RLS policies
alter table public.notifications enable row level security;

drop policy if exists "Users can view their notifications" on public.notifications;
create policy "Users can view their notifications"
on public.notifications for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can mark their notifications as read" on public.notifications;
create policy "Users can mark their notifications as read"
on public.notifications for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and read = true);

-- System can create notifications
drop policy if exists "Service role can create notifications" on public.notifications;
create policy "Service role can create notifications"
on public.notifications for insert
to service_role
with check (true);

commit;