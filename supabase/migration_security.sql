-- Apply after migration_account_category.sql
-- Adds 2FA, device tracking, and security tables

begin;

-- Add 2FA and device tracking columns to user_authorizations
alter table public.user_authorizations
  add column if not exists two_factor_enabled boolean not null default false,
  add column if not exists two_factor_secret text,
  add column if not exists two_factor_backup_codes text[],
  add column if not exists last_login_ip inet,
  add column if not exists last_login_at timestamptz,
  add column if not exists last_login_device text,
  add column if not exists password_changed_at timestamptz;

-- User sessions table
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_token text not null,
  device_info text,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  is_current boolean not null default false
);

create index if not exists idx_user_sessions_user
  on public.user_sessions (user_id, revoked_at)
  where revoked_at is null;

-- Device alerts table
create table if not exists public.device_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_info text not null,
  ip_address inet,
  location text,
  alert_type text not null check (alert_type in ('new_device', 'new_location', 'suspicious_activity')),
  status text not null default 'unread' check (status in ('unread', 'read', 'dismissed')),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_device_alerts_user
  on public.device_alerts (user_id, status)
  where status = 'unread';

-- Breach reports table
create table if not exists public.breach_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  affected_users_count integer not null default 0,
  reported_by uuid references auth.users(id) on delete set null,
  reported_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'notified_authorities')),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  notification_sent boolean not null default false,
  notification_sent_at timestamptz
);

create index if not exists idx_breach_reports_status
  on public.breach_reports (status);

-- Data export requests
create table if not exists public.data_export_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'expired')),
  file_path text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_data_export_requests_user
  on public.data_export_requests (user_id);

-- Account deletion requests
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'confirming', 'processing', 'completed', 'cancelled')),
  confirmation_token text,
  confirmed_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_account_deletion_requests_user
  on public.account_deletion_requests (user_id);

-- RLS policies for user_sessions
alter table public.user_sessions enable row level security;

drop policy if exists "Users can view their sessions" on public.user_sessions;
create policy "Users can view their sessions"
on public.user_sessions for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can revoke their sessions" on public.user_sessions;
create policy "Users can revoke their sessions"
on public.user_sessions for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and revoked_at is not null);

-- RLS policies for device_alerts
alter table public.device_alerts enable row level security;

drop policy if exists "Users can view their device alerts" on public.device_alerts;
create policy "Users can view their device alerts"
on public.device_alerts for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can mark their alerts as read" on public.device_alerts;
create policy "Users can mark their alerts as read"
on public.device_alerts for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and status in ('read', 'dismissed'));

-- RLS policies for breach_reports (admin only)
alter table public.breach_reports enable row level security;

drop policy if exists "Admins can manage breach reports" on public.breach_reports;
create policy "Admins can manage breach reports"
on public.breach_reports for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- RLS policies for data_export_requests
alter table public.data_export_requests enable row level security;

drop policy if exists "Users can manage their export requests" on public.data_export_requests;
create policy "Users can manage their export requests"
on public.data_export_requests for all
to authenticated
using (user_id = auth.uid());

-- RLS policies for account_deletion_requests
alter table public.account_deletion_requests enable row level security;

drop policy if exists "Users can manage their deletion requests" on public.account_deletion_requests;
create policy "Users can manage their deletion requests"
on public.account_deletion_requests for all
to authenticated
using (user_id = auth.uid());

commit;