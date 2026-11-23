-- Apply after migration_payments.sql and migration_problem_reports.sql
-- Creates dispute and enforcement tables

begin;

-- Dispute cases
create table if not exists public.dispute_cases (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  type text not null check (type in ('payment', 'licence_violation', 'misrepresentation')),
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'closed', 'appealed')),
  
  -- Parties
  complainant_id uuid not null references auth.users(id) on delete restrict,
  respondent_id uuid not null references auth.users(id) on delete restrict,
  
  -- Related entities
  dataset_id uuid references public.platform_datasets(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  access_grant_id uuid references public.dataset_access_grants(id) on delete set null,
  
  -- Case details
  title text not null,
  description text not null,
  evidence jsonb not null default '[]'::jsonb,
  
  -- Resolution
  resolution text,
  resolution_type text check (resolution_type in ('dismissed', 'agreed', 'refund_ordered', 'dataset_taken_down', 'enforcement_action')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  
  -- Enforcement
  enforcement_action_id uuid,
  
  -- Appeal
  appealed boolean not null default false,
  appeal_deadline timestamptz,
  appeal_submitted_at timestamptz,
  appeal_resolved_at timestamptz,
  appeal_resolution text,
  appeal_resolved_by uuid references auth.users(id) on delete set null,
  
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dispute_cases_complainant
  on public.dispute_cases (complainant_id);
create index if not exists idx_dispute_cases_respondent
  on public.dispute_cases (respondent_id);
create index if not exists idx_dispute_cases_dataset
  on public.dispute_cases (dataset_id);
create index if not exists idx_dispute_cases_status
  on public.dispute_cases (status);
create index if not exists idx_dispute_cases_type
  on public.dispute_cases (type);

-- Enforcement actions
create table if not exists public.enforcement_actions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.dispute_cases(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('warning', 'feature_restriction', 'suspension', 'ban')),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  description text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_enforcement_actions_user
  on public.enforcement_actions (target_user_id, is_active);
create index if not exists idx_enforcement_actions_case
  on public.enforcement_actions (case_id);

-- Case evidence
create table if not exists public.case_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.dispute_cases(id) on delete cascade,
  submitted_by uuid not null references auth.users(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('document', 'screenshot', 'link', 'text', 'file')),
  title text not null,
  description text,
  file_path text,
  url text,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_case_evidence_case
  on public.case_evidence (case_id);

-- RLS policies for dispute_cases
alter table public.dispute_cases enable row level security;

drop policy if exists "Parties can view their dispute cases" on public.dispute_cases;
create policy "Parties can view their dispute cases"
on public.dispute_cases for select
to authenticated
using (complainant_id = auth.uid() or respondent_id = auth.uid());

drop policy if exists "Complainants can create cases" on public.dispute_cases;
create policy "Complainants can create cases"
on public.dispute_cases for insert
to authenticated
with check (complainant_id = auth.uid());

drop policy if exists "Parties can update their cases" on public.dispute_cases;
create policy "Parties can update their cases"
on public.dispute_cases for update
to authenticated
using (complainant_id = auth.uid() or respondent_id = auth.uid())
with check (complainant_id = auth.uid() or respondent_id = auth.uid());

drop policy if exists "Admins can manage all cases" on public.dispute_cases;
create policy "Admins can manage all cases"
on public.dispute_cases for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- RLS policies for enforcement_actions
alter table public.enforcement_actions enable row level security;

drop policy if exists "Target users can view their enforcement actions" on public.enforcement_actions;
create policy "Target users can view their enforcement actions"
on public.enforcement_actions for select
to authenticated
using (target_user_id = auth.uid());

drop policy if exists "Admins can manage enforcement actions" on public.enforcement_actions;
create policy "Admins can manage enforcement actions"
on public.enforcement_actions for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

-- RLS policies for case_evidence
alter table public.case_evidence enable row level security;

drop policy if exists "Parties can view case evidence" on public.case_evidence;
create policy "Parties can view case evidence"
on public.case_evidence for select
to authenticated
using (exists (
  select 1 from public.dispute_cases dc
  where dc.id = case_evidence.case_id
    and (dc.complainant_id = auth.uid() or dc.respondent_id = auth.uid())
));

drop policy if exists "Parties can submit evidence" on public.case_evidence;
create policy "Parties can submit evidence"
on public.case_evidence for insert
to authenticated
with check (submitted_by = auth.uid() and exists (
  select 1 from public.dispute_cases dc
  where dc.id = case_evidence.case_id
    and (dc.complainant_id = auth.uid() or dc.respondent_id = auth.uid())
));

drop policy if exists "Admins can manage all evidence" on public.case_evidence;
create policy "Admins can manage all evidence"
on public.case_evidence for all
to authenticated
using (exists (
  select 1 from public.user_authorizations ua
  where ua.user_id = auth.uid() and ua.role in ('admin', 'super_admin')
));

commit;