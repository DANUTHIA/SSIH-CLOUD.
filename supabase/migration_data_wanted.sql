-- Apply after migration_category_tree.sql and migration_account_category.sql
-- Creates Data Wanted board tables

begin;

-- Data Wanted posts
create table if not exists public.data_wanted_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  
  -- What data is needed
  theme_id uuid references public.dataset_categories(id) on delete set null,
  sub_theme_id uuid references public.dataset_categories(id) on delete set null,
  description text not null,
  
  -- Where
  county text,
  spatial_extent jsonb, -- GeoJSON polygon
  
  -- When
  time_period_start date,
  time_period_end date,
  
  -- Format preferences
  preferred_formats text[] not null default '{}',
  
  -- Purpose
  purpose text not null,
  
  -- Status
  status text not null default 'open' check (status in ('open', 'answered', 'closed', 'expired')),
  answered_dataset_id uuid references public.platform_datasets(id) on delete set null,
  answered_at timestamptz,
  answered_by uuid references auth.users(id) on delete set null,
  
  -- Expiry
  expires_at timestamptz not null default (now() + interval '90 days'),
  
  -- Metadata
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  -- Renewal
  renewed_at timestamptz,
  renewal_count integer not null default 0
);

create index if not exists idx_data_wanted_user
  on public.data_wanted_posts (user_id);
create index if not exists idx_data_wanted_theme
  on public.data_wanted_posts (theme_id);
create index if not exists idx_data_wanted_county
  on public.data_wanted_posts (county);
create index if not exists idx_data_wanted_status
  on public.data_wanted_posts (status);
create index if not exists idx_data_wanted_expires
  on public.data_wanted_posts (expires_at)
  where status = 'open';

-- Responses to Data Wanted posts
create table if not exists public.data_wanted_responses (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.data_wanted_posts(id) on delete cascade,
  responder_id uuid not null references auth.users(id) on delete cascade,
  
  -- Response type
  response_type text not null check (response_type in ('link_existing', 'can_provide', 'message')),
  
  -- If linking existing dataset
  linked_dataset_id uuid references public.platform_datasets(id) on delete set null,
  
  -- If can provide, message thread
  message_thread_id uuid,
  
  -- Message content
  message text,
  
  created_at timestamptz not null default now(),
  
  unique (post_id, responder_id, response_type)
);

create index if not exists idx_data_wanted_responses_post
  on public.data_wanted_responses (post_id);

-- RLS policies
alter table public.data_wanted_posts enable row level security;

drop policy if exists "Anyone can view open posts" on public.data_wanted_posts;
create policy "Anyone can view open posts"
on public.data_wanted_posts for select
to anon, authenticated
using (status in ('open', 'answered'));

drop policy if exists "Users can view their own posts" on public.data_wanted_posts;
create policy "Users can view their own posts"
on public.data_wanted_posts for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can create posts" on public.data_wanted_posts;
create policy "Users can create posts"
on public.data_wanted_posts for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users can update their own posts" on public.data_wanted_posts;
create policy "Users can update their own posts"
on public.data_wanted_posts for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Admins can manage all posts" on public.data_wanted_posts;
create policy "Admins can manage all posts"
on public.data_wanted_posts for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

alter table public.data_wanted_responses enable row level security;

drop policy if exists "Post owners and responders can view responses" on public.data_wanted_responses;
create policy "Post owners and responders can view responses"
on public.data_wanted_responses for select
to authenticated
using (exists (
  select 1 from public.data_wanted_posts p
  where p.id = data_wanted_responses.post_id
    and (p.user_id = auth.uid() or data_wanted_responses.responder_id = auth.uid())
));

drop policy if exists "Users can respond to posts" on public.data_wanted_responses;
create policy "Users can respond to posts"
on public.data_wanted_responses for insert
to authenticated
with check (responder_id = auth.uid());

drop policy if exists "Admins can manage all responses" on public.data_wanted_responses;
create policy "Admins can manage all responses"
on public.data_wanted_responses for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

commit;