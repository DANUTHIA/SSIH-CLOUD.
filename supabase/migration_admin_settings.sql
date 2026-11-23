-- Apply after migration_payments.sql and other settings migrations
-- Creates admin platform settings table with audit trail

begin;

-- Platform settings table (admin configurable)
create table if not exists public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value text not null,
  description text,
  category text not null, -- e.g., 'pricing', 'preview', 'georeferencing', 'security', 'limits', 'api'
  value_type text not null default 'string' check (value_type in ('string', 'integer', 'boolean', 'json')),
  is_admin_only boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_platform_settings_category
  on public.platform_settings (category);

-- Insert default platform settings
insert into public.platform_settings (key, value, description, category, value_type) values
  -- Pricing
  ('price_band_cidp_county_min', '5000', 'Minimum price for county-wide CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_county_max', '50000', 'Maximum price for county-wide CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_national_min', '50000', 'Minimum price for national CIDP (KES)', 'pricing', 'integer'),
  ('price_band_cidp_national_max', '200000', 'Maximum price for national CIDP (KES)', 'pricing', 'integer'),
  ('price_band_spatial_county_min', '10000', 'Minimum price for county-wide GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_county_max', '50000', 'Maximum price for county-wide GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_national_min', '50000', 'Minimum price for national GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_spatial_national_max', '200000', 'Maximum price for national GIS Dataset (KES)', 'pricing', 'integer'),
  ('price_band_survey_county_min', '10000', 'Minimum price for county-wide Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_county_max', '50000', 'Maximum price for county-wide Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_national_min', '50000', 'Minimum price for national Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_survey_national_max', '200000', 'Maximum price for national Survey Data (KES)', 'pricing', 'integer'),
  ('price_band_report_county_min', '5000', 'Minimum price for county-wide Report (KES)', 'pricing', 'integer'),
  ('price_band_report_county_max', '20000', 'Maximum price for county-wide Report (KES)', 'pricing', 'integer'),
  ('price_band_bim_county_min', '5000', 'Minimum price for county-wide BIM Model (KES)', 'pricing', 'integer'),
  ('price_band_bim_county_max', '50000', 'Maximum price for county-wide BIM Model (KES)', 'pricing', 'integer'),
  ('price_band_other_county_min', '1000', 'Minimum price for county-wide Other (KES)', 'pricing', 'integer'),
  ('price_band_other_county_max', '50000', 'Maximum price for county-wide Other (KES)', 'pricing', 'integer'),
  ('price_band_other_national_min', '50000', 'Minimum price for national Other (KES)', 'pricing', 'integer'),
  ('price_band_other_national_max', '200000', 'Maximum price for national Other (KES)', 'pricing', 'integer'),
  
  -- Preview limits
  ('preview_vector_max_features', '1000', 'Maximum features in vector preview', 'preview', 'integer'),
  ('preview_vector_max_size_mb', '2', 'Maximum vector preview file size (MB)', 'preview', 'integer'),
  ('preview_raster_max_dimension', '1024', 'Maximum raster preview dimension (pixels)', 'preview', 'integer'),
  ('preview_pdf_max_width', '800', 'Maximum PDF thumbnail width (pixels)', 'preview', 'integer'),
  ('preview_tabular_preview_rows', '20', 'Number of preview rows for tabular data', 'preview', 'integer'),
  ('preview_total_max_size_mb', '5', 'Maximum total preview assets per dataset (MB)', 'preview', 'integer'),
  ('preview_retry_count', '1', 'Number of preview generation retries', 'preview', 'integer'),
  ('ifc_3d_preview_max_size_mb', '50', 'Maximum IFC file size for 3D preview (MB)', 'preview', 'integer'),
  
  -- Georeferencing
  ('georeferencing_rmse_warning_meters', '15', 'RMSE warning threshold in meters', 'georeferencing', 'integer'),
  ('georeferencing_min_control_points', '4', 'Minimum control points required', 'georeferencing', 'integer'),
  ('georeferencing_retry_count', '1', 'Number of georeferencing retries', 'georeferencing', 'integer'),
  
  -- Security
  ('signed_link_lifetime_hours', '24', 'Signed download link lifetime (hours)', 'security', 'integer'),
  ('session_timeout_hours', '24', 'Session timeout (hours)', 'security', 'integer'),
  ('password_min_length', '12', 'Minimum password length', 'security', 'integer'),
  ('2fa_required_for_admins', 'true', 'Require 2FA for org admins and uploaders', 'security', 'boolean'),
  ('2fa_required_for_uploaders', 'true', 'Require 2FA for uploaders', 'security', 'boolean'),
  ('device_alert_enabled', 'true', 'Send new device sign-in alerts', 'security', 'boolean'),
  
  -- Limits
  ('report_threshold', '3', 'Number of unresolved reports to flag dataset', 'limits', 'integer'),
  ('saved_search_limit', '20', 'Maximum saved searches per user', 'limits', 'integer'),
  ('data_wanted_expiry_days', '90', 'Data Wanted post expiry (days)', 'limits', 'integer'),
  ('data_wanted_renewal_days', '90', 'Data Wanted renewal period (days)', 'limits', 'integer'),
  ('max_upload_size_mb', '200', 'Maximum upload size for IFC (MB)', 'limits', 'integer'),
  ('max_pointcloud_size_mb', '500', 'Maximum upload size for point clouds (MB)', 'limits', 'integer'),
  
  -- API
  ('api_rate_limit_per_minute', '60', 'Default API rate limit per minute', 'api', 'integer'),
  ('api_rate_limit_per_day', '10000', 'Default API rate limit per day', 'api', 'integer'),
  
  -- General
  ('maintenance_mode', 'false', 'Enable maintenance mode', 'general', 'boolean'),
  ('registration_open', 'true', 'Allow new user registrations', 'general', 'boolean'),
  ('default_approval_mode', 'manual', 'Default dataset approval mode', 'general', 'string'),
  ('default_access_duration', '90_days', 'Default access duration', 'general', 'string')
on conflict (key) do nothing;

-- Settings audit log
create table if not exists public.settings_audit_log (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null,
  old_value text,
  new_value text not null,
  changed_by uuid not null references auth.users(id) on delete restrict,
  changed_at timestamptz not null default now(),
  change_reason text
);

create index if not exists idx_settings_audit_setting
  on public.settings_audit_log (setting_key);
create index if not exists idx_settings_audit_changed_by
  on public.settings_audit_log (changed_by);
create index if not exists idx_settings_audit_changed_at
  on public.settings_audit_log (changed_at desc);

-- RLS policies
alter table public.platform_settings enable row level security;

drop policy if exists "Admins can manage platform settings" on public.platform_settings;
create policy "Admins can manage platform settings"
on public.platform_settings for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
))
with check (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

drop policy if exists "Anyone can read non-admin settings" on public.platform_settings;
create policy "Anyone can read non-admin settings"
on public.platform_settings for select
to anon, authenticated
using (is_admin_only = false);

alter table public.settings_audit_log enable row level security;

drop policy if exists "Admins can view settings audit log" on public.settings_audit_log;
create policy "Admins can view settings audit log"
on public.settings_audit_log for select
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- Function to audit settings changes
create or replace function public.audit_setting_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    insert into public.settings_audit_log (setting_key, old_value, new_value, changed_by, change_reason)
    values (new.key, old.value, new.value, 
      current_setting('request.jwt.claim.sub', true)::uuid,
      current_setting('request.jwt.claim.change_reason', true));
    return new;
  elsif tg_op = 'INSERT' then
    insert into public.settings_audit_log (setting_key, old_value, new_value, changed_by, change_reason)
    values (new.key, null, new.value,
      current_setting('request.jwt.claim.sub', true)::uuid,
      'Initial creation');
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_settings on public.platform_settings;
create trigger trg_audit_settings
after insert or update on public.platform_settings
for each row
execute function public.audit_setting_change();

commit;