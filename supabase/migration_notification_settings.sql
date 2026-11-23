-- Apply after migration_notifications.sql
-- Creates notification settings table with email/in-app controls

begin;

create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  
  -- Email delivery preferences
  email_requests boolean not null default true,
  email_payments boolean not null default true,
  email_messages boolean not null default true,
  email_alerts boolean not null default true,
  email_reports boolean not null default true,
  email_security boolean not null default true,  -- Always true, cannot be disabled
  
  -- In-app notification preferences
  in_app_requests boolean not null default true,
  in_app_payments boolean not null default true,
  in_app_messages boolean not null default true,
  in_app_alerts boolean not null default true,
  in_app_reports boolean not null default true,
  in_app_security boolean not null default true,  -- Always true, cannot be disabled
  
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notification_settings_user
  on public.notification_settings (user_id);

alter table public.notification_settings enable row level security;

drop policy if exists "Users can manage their notification settings" on public.notification_settings;
create policy "Users can manage their notification settings"
on public.notification_settings for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Function to ensure security notifications cannot be disabled
create or replace function public.ensure_security_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_security = false then
    raise exception 'Security email notifications cannot be disabled';
  end if;
  if new.in_app_security = false then
    raise exception 'Security in-app notifications cannot be disabled';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ensure_security_notifications on public.notification_settings;
create trigger trg_ensure_security_notifications
before update on public.notification_settings
for each row
execute function public.ensure_security_notifications();

commit;