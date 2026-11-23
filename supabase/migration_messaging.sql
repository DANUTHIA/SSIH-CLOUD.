-- Apply after migration_payments.sql
-- Creates messaging tables for student/researcher to provider communication

begin;

-- Message threads
create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid references public.platform_datasets(id) on delete set null,
  student_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references auth.users(id) on delete cascade,
  subject text,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_message_threads_student
  on public.message_threads (student_id);
create index if not exists idx_message_threads_provider
  on public.message_threads (provider_id);
create index if not exists idx_message_threads_dataset
  on public.message_threads (dataset_id);

-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  message_type text not null default 'text' check (message_type in ('text', 'dataset_link', 'dataset_upload')),
  linked_dataset_id uuid references public.platform_datasets(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_messages_thread
  on public.messages (thread_id, created_at);

-- RLS policies for message threads
alter table public.message_threads enable row level security;

drop policy if exists "Participants can view their threads" on public.message_threads;
create policy "Participants can view their threads"
on public.message_threads for select
to authenticated
using (student_id = auth.uid() or provider_id = auth.uid());

drop policy if exists "Students can create threads" on public.message_threads;
create policy "Students can create threads"
on public.message_threads for insert
to authenticated
with check (student_id = auth.uid() and exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.account_category in ('student', 'researcher')
));

drop policy if exists "Participants can update their threads" on public.message_threads;
create policy "Participants can update their threads"
on public.message_threads for update
to authenticated
using (student_id = auth.uid() or provider_id = auth.uid());

-- RLS policies for messages
alter table public.messages enable row level security;

drop policy if exists "Participants can view messages in their threads" on public.messages;
create policy "Participants can view messages in their threads"
on public.messages for select
to authenticated
using (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
on public.messages for insert
to authenticated
with check (sender_id = auth.uid() and exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

drop policy if exists "Participants can mark messages as read" on public.messages;
create policy "Participants can mark messages as read"
on public.messages for update
to authenticated
using (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
))
with check (exists (
  select 1 from public.message_threads mt
  where mt.id = messages.thread_id
    and (mt.student_id = auth.uid() or mt.provider_id = auth.uid())
));

commit;