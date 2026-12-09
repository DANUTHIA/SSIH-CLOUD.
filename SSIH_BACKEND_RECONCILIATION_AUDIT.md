# SSIH Backend Reconciliation Audit — Report Only (Read-Only)

**Status:** Phase A complete; Phase B reachability assessed; Phase C diff **blocked** pending live database inspection (per guardrails, no write SQL was run and no files were edited).

**App:** `C:\Users\SOOQ ELASER\Desktop\ssih-cloud` (Next.js, localhost:3000)
**Supabase project:** "data sharing framework" — `https://txquelwfwzepbuweyddn.supabase.co` (FREE, Frankfurt)
**Dashboard:** reports "No migrations" — master schema migration has never run; live objects drifted from repo files.

---

## Phase A — What the frontend/code expects (static inventory)

### A.1 Tables referenced in code (`.from('table')`)
Source: grep of `app/`, `features/`, `components/`, `lib/`, `supabase/functions/`, `app/api/`. ~42 distinct tables.

| # | Table | Key files using it | Notes |
|---|-------|-------------------|-------|
| 1 | platform_datasets | UploadWorkspace.jsx, bulk/route.ts, preview/generate, georeference, org-dashboard, research, analytics, search, categories, map, payments/*, admin/*, many | Central dataset table. Code writes `auto_approval_duration`, `content_sha256`, `pricing_model`, `fixed_price_kes` that are NOT in canonical `database.types.ts` |
| 2 | user_authorizations | middleware.ts (x5), auth/callback, auth/complete, search, dashboard, admin-login, api/*, lib/supabase.ts, lib/admin-server.ts | AuthZ gate for every portal route |
| 3 | dataset_access_requests | search, org-dashboard, org-dashboard/analytics, UploadWorkspace, DashboardPage, api/data-wanted | |
| 4 | dataset_access_grants | org-dashboard, UploadWorkspace, api/payments/stk-push, api/admin/users/content | reads `revoked_at`, `grantee_id` |
| 5 | hub_audit_log | org-dashboard, notifications, UploadWorkspace, api/admin/*, generate-monthly-impact | |
| 6 | payments | UploadWorkspace, api/payments/stk-push, callback, refund, api/admin/users/content | M-Pesa payments; writes `mpesa_checkout_request_id`, `amount_kes`, `pricing_model`, `payer_organization_id` |
| 7 | registration_applications | auth/complete, auth/callback, AdminApprovals, account, api/admin/approvals, api/admin/overview | |
| 8 | verification-documents | (storage bucket, also referenced as table path) auth/complete | bucket + upload path |
| 9 | saved_searches | research/saved-searches, research, org-dashboard, trigger-alerts, DashboardPage | |
| 10 | search_alerts | api/saved-searches/[id], trigger-alerts | |
| 11 | notifications | notificationService, api/notifications/*, api/data-wanted | |
| 12 | notification_settings | app/settings/notifications | |
| 13 | metadata_templates | api/upload/templates | writes `name`, `metadata`, `organization_id`, `created_by` |
| 14 | api_keys | lib/api-auth.ts, api/api-keys/* | writes `last_used_at`; reads `key_hash`, `organisation_id`, `scopes`, `rate_limit_per_minute`, `rate_limit_per_day`, `status`, `expires_at` |
| 15 | api_key_usage | lib/api-auth.ts, lib/rate-limit.ts | writes `api_key_id`, `endpoint`, `method`, `status_code`, `response_time_ms`, `ip_address`, `user_agent` |
| 16 | message_threads | app/messages, api/messages/threads/* | |
| 17 | messages | app/messages, api/messages/threads/* | writes `read_at`, `updated_at` |
| 18 | data_wanted_posts | features/data-wanted, app/data-wanted, api/data-wanted/* | writes `theme_id`, `sub_theme_id`, `county`, `purpose`, `time_period_start`, `time_period_end`, `preferred_formats`, `expires_at` |
| 19 | data_wanted_responses | features/data-wanted, api/data-wanted/* | writes `post_id` |
| 20 | subscription_tiers | api/payments/subscription | |
| 21 | organizations | api/payments/subscription, app/admin/organizations, app/admin/categories | writes `badge_asset_url`, `organization_name` |
| 22 | organization_subscriptions | api/payments/subscription, features/billing/stripeService | writes `status`, `cancelled_at`, `stripe_subscription_id` |
| 23 | conversion_jobs | supabase/functions/convert-dataset, api/conversion/* | writes `status`, `progress` |
| 24 | monthly_impact_summary | supabase/functions/generate-monthly-impact, api/analytics/owner/monthly | writes `sent_at` |
| 25 | ogc_endpoints | api/ogc/endpoints/* | |
| 26 | dataset_relationships | api/datasets/*/relationships/* | |
| 27 | dataset_problem_reports | api/datasets/report-problem | writes `flagged_under_review` |
| 28 | dispute_cases | api/disputes/*, api/disputes/[caseId] | |
| 29 | case_evidence | api/disputes/[caseId] | |
| 30 | enforcement_actions | api/admin/enforcement | writes `is_active` |
| 31 | breach_reports | api/admin/breach-reports | |
| 32 | settings_audit_log | api/admin/settings/audit | |
| 33 | account_deletion_requests | api/auth/delete-account | |
| 34 | data_export_requests | api/auth/export-data | |
| 35 | device_alerts | api/auth/device-alerts | |
| 36 | user_sessions | api/auth/sessions | writes `revoked_at` |
| 37 | platform_settings | app/admin/settings, api/admin/settings | writes `value`, `updated_by`, `updated_at` |
| 38 | dataset_categories | app/admin/categories, data-wanted (FK theme_id/sub_theme_id) | writes `name`, `parent_id`, `sort_order` |
| 39 | dataset_categories_with_counts | app/admin/categories | (view) |
| 40 | documents | api/admin/users/content | |
| 41 | document_versions | api/admin/users/content | |
| 42 | dataset_cross_references | api/duplicates/*, api/duplicates/[id] | |

### A.2 Columns the code reads/writes (per table)

Confirmed from canonical `app/lib/database.types.ts` **PLUS** direct code inspection. `database.types.ts` is STALE (only 14 tables; code references ~42), so columns below marked `[code]` are observed in `.select`/`.insert`/`.update` calls and may be absent from `database.types.ts`.

**platform_datasets** (canonical + code)
- Canonical Row: `access_conditions, access_level, approval_mode, county, created_at, custom_licence_terms, description, document_type, extent, file_name, file_pending, format, free_category_policy, geom, id, licence, lifecycle_state, lineage, owner_id, owner_organization, preview_enabled, preview_status, publisher, quality, scheduled_publish_at, source_crs, storage_path, sub_theme, theme, title, version, year`
- Code ALSO writes/reads `[code]`: `auto_approval_duration` (UploadWorkspace.jsx:378), `content_sha256` (UploadWorkspace.jsx:380), `pricing_model` (stk-push:77,96), `fixed_price_kes` (stk-push:97), `title` (stk-push:154), `preview_retry_count` (generate-preview:366)
- UploadWorkspace.jsx insert (line 350-383) writes: `title, document_type, year, county, format, description, owner_id, owner_organization, access_level, access_conditions, version, publisher, theme_id, sub_theme_id, licence, custom_licence_terms, quality, lineage, file_name, storage_path, file_pending, approval_mode, auto_approval_duration, free_category_policy, content_sha256, lifecycle_state, scheduled_publish_at`
- NOTE: code uses `theme_id`/`sub_theme_id`; canonical types use `theme`/`sub_theme` — naming mismatch.

**user_authorizations** (canonical)
`access_status, account_category, admin_2fa_enforced, can_publish, can_upload, category_verified, category_verified_at, category_verified_by, created_at, granted_at, granted_by, id, institution_email, institution_name, is_active, is_platform_admin, last_login_at, license_expires_at, license_number, license_verified_at, org_role, organization_id, portal, registration_id, revoked_at, revoked_reason, role, updated_at, user_id`
- middleware reads: `is_platform_admin, access_status, is_active, account_category, role`

**organizations** (canonical, partial)
`badge_asset_url, canonical_name, created_at, id, jurisdiction_code, organization_type, updated_at, verification_expires_at, verification_status, verified_at, verified_at_admin, verified_by, verified_by_admin`
- code writes `name` (AdminApprovals.tsx:35)

**data_requests** (canonical): `created_at, details, direction, file_path, id, kind, recipient, recipient_organization_id, recipient_user_id, sender_id, status, subject`

**dataset_access_requests** (canonical): `condition_checks, created_at, dataset_id, id, intended_use, requested_format, requester_id, requester_organization, reviewed_at, status`

**hub_audit_log** (canonical): `action, actor_id, id, new_status, occurred_at, old_status, resource_id, resource_type`

**organization_subscriptions** (canonical): `billing_cycle, cancel_at_period_end, created_at, current_period_end, current_period_start, id, organization_id, status, stripe_customer_id, stripe_subscription_id, tier, trial_end, trial_start, updated_at`

**registration_applications** (canonical): `admin_access_code, auth_user_id, created_at, email, full_name, id, institution, occupation, organization_name, organization_registration_number, organization_type, phone, portal, program, review_notes, reviewed_at, reviewed_by, role, status, student_id, submitted_at, updated_at, verification_document_path`

**documents** (canonical): `classification, created_at, created_by, document_type, id, jurisdiction_code, owner_organization_id, title, updated_at, visibility`

**document_versions** (canonical): `calendar_year, content_sha256, created_at, document_date, document_id, fiscal_calendar_id, fiscal_year_end, fiscal_year_label, fiscal_year_start, id, published_at, source_organization_id, source_reference, source_verified_at, source_verified_by, status, storage_key, supersedes_version_id, uploaded_at, uploaded_by, version_label, version_number`

**dataset_categories** (canonical): `id, name, parent_id, retired, sort_order`

**fiscal_calendars** (canonical): `calendar_name, created_at, fiscal_year_start_day, fiscal_year_start_month, id, jurisdiction_code, organization_id, rule_version, timezone_name, valid_from, valid_to`

**payments** [code-observed]: `id, dataset_id, payer_id, payer_organization_id, amount_kes, pricing_model, status, metadata, mpesa_checkout_request_id, completed_at`
**dataset_access_grants** [code-observed]: `id, dataset_id, grantee_id, revoked_at, download_count, status`
**notifications** [code-observed]: insert in notificationService.ts:383
**saved_searches** [code-observed]: `id, user_id, updated_at, alert_frequency, deleted_at` (trigger-alerts)
**search_alerts** [code-observed]: `id, saved_search_id, dataset_id, trigger_type`
**metadata_templates** [code-observed]: `id, name, metadata, organization_id, created_by`
**api_keys** [code-observed]: `id, organisation_id, key_hash, scopes, rate_limit_per_minute, rate_limit_per_day, status, expires_at, last_used_at`
**api_key_usage** [code-observed]: `api_key_id, endpoint, method, status_code, response_time_ms, ip_address, user_agent, created_at`
**conversion_jobs** [code-observed]: `id, status, progress`
**monthly_impact_summary** [code-observed]: `sent_at`
**message_threads** [code-observed]: `id, updated_at, read_at`
**messages** [code-observed]: `id, read_at, updated_at`
**data_wanted_posts** [code-observed]: `id, user_id, theme_id, sub_theme_id, description, county, purpose, time_period_start, time_period_end, preferred_formats, expires_at`
**data_wanted_responses** [code-observed]: `id, post_id, responder_id, linked_dataset_id`
**platform_settings** [code-observed]: `id, value, updated_by, updated_at`
**subscription_tiers, ogc_endpoints, dataset_relationships, dataset_problem_reports, dispute_cases, case_evidence, enforcement_actions, breach_reports, settings_audit_log, account_deletion_requests, data_export_requests, device_alerts, user_sessions, dataset_cross_references** — referenced in code; exact columns require live schema or per-file read.

### A.3 Storage buckets (`storage.from('bucket')`)
| Bucket | Public? | Code operations | Files |
|--------|---------|-----------------|-------|
| spatial-uploads | false (private) | upload, download, createSignedUrl, remove | UploadWorkspace.jsx, bulk/route.ts, georeference, generate-preview, convert-dataset, admin/organizations, georeference/confirm, admin/users/content |
| dataset-previews | ? | upload, createSignedUrl | generate-preview:35, dashboard/DatasetPreview:36 |
| dataset-conversions | ? | upload | convert-dataset:30 |
| verification-documents | false (private) | (referenced as upload path) | auth/complete |

schema.sql (bootstrap) creates `spatial-uploads` and `verification-documents` only — **dataset-previews and dataset-conversions buckets are NOT in schema.sql**.

### A.4 RPC / functions
- Grep for `.rpc(` across `app/`, `features/`, `lib/`, `supabase/functions/` returned **no matches** — no Supabase RPC calls from client code.
- Edge functions in `supabase/functions/`: `trigger-alerts`, `georeference`, `generate-preview`, `convert-dataset`, `generate-monthly-impact`. These are invoked via HTTP (`fetch` to `/functions/v1/...`), not via `supabase.rpc()`.
- Canonical `database.types.ts` Functions section lists many PostGIS functions (`_st_*`, `postgis_*`, `geometry_*`) plus custom: `is_active_hub_user`, `is_allowlisted_admin_user`, `is_authorization_reviewer`, `is_platform_admin`, `count_datasets_spatial`, `search_datasets_spatial`, `current_authorized_organization_id`, `current_verified_auth_email`, `can_upload_spatial_data`, `can_publish_spatial_data`, `can_read_spatial_document`, `addauth`.
- Views: `approved_user_access`, `geography_columns`, `geometry_columns`.

### A.5 API routes under `app/api/` (backend contract)
`api/upload/templates, api/upload/bulk, api/preview/generate, api/georeference, api/georeference/confirm, api/conversion, api/conversion/[jobId], api/payments/{subscription,stk-push,callback,refund}, api/datasets/*, api/disputes/*, api/ogc/endpoints/*, api/saved-searches/*, api/notifications/*, api/messages/*, api/data-wanted/*, api/admin/{organizations,users,settings,audit-log,enforcement,breach-reports,approvals,overview}, api/auth/{sessions,export-data,onboarding,2fa,device-alerts,delete-account}, api/api-keys/*, api/billing/{checkout,portal}, api/analytics/owner/*` — all part of the backend contract; several write directly to tables listed above.

### A.6 Schema-truth note
`app/lib/database.types.ts` (2029 lines) is the Supabase-generated TypeScript schema but is **stale/incomplete**: it defines only 14 Tables (+3 Views) while the code references ~42 tables. It is missing `payments`, `saved_searches`, `notifications`, `conversion_jobs`, `monthly_impact_summary`, `dataset_access_grants`, `metadata_templates`, `api_keys`, `platform_settings`, `data_wanted_posts`, `dispute_cases`, `enforcement_actions`, `breach_reports`, etc. It also omits columns the code writes (e.g. `platform_datasets.auto_approval_duration`, `platform_datasets.content_sha256`, `platform_datasets.pricing_model`, `platform_datasets.fixed_price_kes`).

---

## Phase B — Live database reachability

**Could not reach the live database safely.** Three attempts, all failed:

1. **Supabase CLI:** `supabase` v3.4.0 is installed but project is **not linked** (`supabase status` → "Not linked"), no `.supabase/` config dir, and Docker/Podman unavailable (container health check fails). Cannot use CLI.
2. **Service-role key from `.env.local`:** `.env.local` contains only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`. **`SUPABASE_SERVICE_ROLE_KEY` is NOT present** (it is referenced by `app/lib/api-auth.ts` and `app/lib/rate-limit.ts` but must be set in the deployment environment only). Per guardrails I did not attempt to obtain or hardcode it.
3. **Anon-key REST probe:** A read-only Node script using `NEXT_PUBLIC_SUPABASE_ANON_KEY` attempted `information_schema.tables` → PostgREST replied `Could not find the table 'public.information_schema.tables' in the schema cache`. `information_schema` is not exposed through the public API, so schema introspection is impossible via anon key.

**Conclusion:** Phase B live inventory cannot be completed by me. Per instructions, I stop here and provide the exact read-only SQL inspection queries below for you to run in the Supabase SQL Editor (project `txquelwfwzepbuweyddn`, SQL Editor). These queries are safe (SELECT only) and will expose the live drift.

---

## Phase B (for you to run) — SQL inspection queries

Run each in the Supabase SQL Editor. Copy/paste each block separately.

### B1 — Live tables + columns + types
```sql
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;
```

### B2 — Which base tables exist live
```sql
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

### B3 — RLS status + policies per table
```sql
-- RLS enabled?
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Policies
SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

### B4 — Functions (and signatures) live
```sql
SELECT n.nspname AS schema, p.proname AS function_name,
       pg_get_function_arguments(p.oid) AS arguments,
       pg_get_function_result(p.oid) AS return_type
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;
```

### B5 — Storage buckets + public/private setting
```sql
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY name;
```

### B6 — Storage object policies
```sql
SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage'
ORDER BY tablename, policyname;
```

### B7 — Postgres + PostGIS version
```sql
SELECT version() AS postgres_version;
SELECT postgis_full_version() AS postgis_version;
-- (only if postgis extension is installed; will error otherwise)
```

---

## Phase C — Diff (deliverable)

**Phase C cannot be completed without the live data from B1–B7.** I have not guessed any live state. Below is the diff **framework** pre-populated with everything the code expects, plus **Case #1 (auto_approval_duration)** fully worked out from the confirmed upload failure. Once you run the B queries, fill in the "LIVE" columns and I can produce the final ranked diff.

### C.0 How to read
- **Code expects** = column/bucket/function referenced in the app (from Phase A).
- **Live has** = what your B queries return.
- Severity: Critical = breaks a user flow (upload, login/portal access, payment); Major = degrades a feature; Minor = cosmetic/unused.

---

### C.1 CASE #1 — `auto_approval_duration` upload failure (CONFIRMED)

**The error:** `Could not find the 'auto_approval_duration' column of 'platform_datasets' in the schema cache`

**Root cause:** `features/upload/UploadWorkspace.jsx:378` inserts `auto_approval_duration` into `platform_datasets`:
```js
auto_approval_duration: approvalMode === "automatic" ? autoApprovalDuration : null,
```
The live `platform_datasets` table does not have this column, so the insert fails and the upload aborts (file already uploaded to `spatial-uploads` bucket, then metadata save fails → cleanup attempts file removal).

**Code that expects it:** `features/upload/UploadWorkspace.jsx:378` (also reads `autoApprovalDuration` state at :398, `approvalMode` at :377).

**Other columns in the same insert likely also missing live** (none are in canonical `database.types.ts` for `platform_datasets`, and the dashboard reports no migrations ran):
- `approval_mode` (:377)
- `free_category_policy` (:379)
- `content_sha256` (:380)
- `lifecycle_state` (:381)
- `scheduled_publish_at` (:382)
- Plus code elsewhere reads `platform_datasets.pricing_model`, `platform_datasets.fixed_price_kes` (stk-push:77,97) and `platform_datasets.preview_retry_count` (generate-preview:366) — none in canonical types.

**Severity:** Critical — breaks the dataset upload flow end-to-end.

**Fix:** Add the missing columns to `platform_datasets` (or run the master/migration that creates them). Suggested DDL (review before running — not run by me):
```sql
ALTER TABLE public.platform_datasets
  ADD COLUMN IF NOT EXISTS auto_approval_duration text,
  ADD COLUMN IF NOT EXISTS approval_mode text,
  ADD COLUMN IF NOT EXISTS free_category_policy jsonb,
  ADD COLUMN IF NOT EXISTS content_sha256 text,
  ADD COLUMN IF NOT EXISTS lifecycle_state text,
  ADD COLUMN IF NOT EXISTS scheduled_publish_at timestamptz,
  ADD COLUMN IF NOT EXISTS pricing_model text,
  ADD COLUMN IF NOT EXISTS fixed_price_kes numeric;
```

---

### C.2 Per-table diff template (fill in from B1/B2)

| Table | Columns code expects (Phase A) | Live columns (from B1) | Missing live | Type mismatches | Severity |
|-------|-------------------------------|------------------------|--------------|-----------------|----------|
| platform_datasets | ~33 cols incl. auto_approval_duration, content_sha256, pricing_model, fixed_price_kes, approval_mode, free_category_policy, lifecycle_state, scheduled_publish_at | — | auto_approval_duration (confirmed), others TBD | theme_id vs theme; sub_theme_id vs sub_theme | Critical |
| user_authorizations | 28 cols (is_platform_admin, access_status, account_category, role, ...) | — | TBD | — | Critical (blocks login/portal) |
| dataset_access_requests | 10 cols | — | TBD | — | Major |
| dataset_access_grants | id, dataset_id, grantee_id, revoked_at, download_count, status | — | TBD | — | Major |
| payments | id, dataset_id, payer_id, amount_kes, mpesa_checkout_request_id, ... | — | TBD | — | Critical (payments) |
| organizations | id, badge_asset_url, organization_name, ... | — | TBD | — | Major |
| saved_searches, search_alerts, notifications, conversion_jobs, monthly_impact_summary, metadata_templates, api_keys, api_key_usage, platform_settings, data_wanted_posts, message_threads, messages, dispute_cases, enforcement_actions, breach_reports, … | per A.2 | — | TBD | — | Major/Minor |

### C.3 Per-bucket diff template (fill in from B5/B6)

| Bucket | Code uses | Exists live? | Public/private | Policies present? | Severity |
|--------|-----------|--------------|----------------|-------------------|----------|
| spatial-uploads | upload/download/remove/signedUrl | ? | expected private | upload+view policies | Critical (uploads fail if missing) |
| dataset-previews | upload, createSignedUrl | ? | ? | ? | Major (previews broken) |
| dataset-conversions | upload | ? | ? | ? | Major (conversions broken) |
| verification-documents | upload path | ? | expected private | upload+view policies | Major (registration blocked) |

Note: schema.sql only creates `spatial-uploads` and `verification-documents`; `dataset-previews` and `dataset-conversions` are not bootstrapped.

### C.4 Per-function/RPC diff template (fill in from B4)

| Function | Called by code | Exists live? | Signature matches? | Severity |
|----------|----------------|--------------|--------------------|----------|
| (no `.rpc()` calls in code) | — | — | — | — |
| Edge functions (trigger-alerts, generate-preview, convert-dataset, georeference, generate-monthly-impact) | invoked via HTTP fetch | N/A (edge) | N/A | — |
| is_platform_admin, is_allowlisted_admin_user, is_authorization_reviewer, is_active_hub_user, count_datasets_spatial, search_datasets_spatial, can_upload_spatial_data, … | database.types.ts Functions | ? | ? | Minor/Major |

### C.5 Migrations diff (fill in from B + repo file listing)

Repo migration files present in `supabase/` (31 files incl. `schema.sql`):
`migration_account_category, migration_admin_email_allowlist, migration_admin_settings, migration_analytics, migration_api_keys, migration_category_tree, migration_content_hash, migration_conversion_jobs, migration_data_wanted, migration_dataset_interoperability, migration_dataset_relationships, migration_disputes, migration_document_metadata_rbac, migration_duplicate_detection, migration_final, migration_georeferencing, migration_ifc_pointcloud, migration_lifecycle, migration_messaging, migration_metadata_templates, migration_notification_settings, migration_notifications, migration_org_roles, migration_organization_subscriptions, migration_payments, migration_preview_system, migration_problem_reports, migration_role_expansion, migration_saved_searches, migration_security, migration_spatial_search, migration_superseded` + `fix_recursive_rls.sql`.

- Dashboard reports **"No migrations"** → **none of the repo migration files have run live** (all are candidates for "never ran").
- `schema.sql` header: *"After running this script, apply migration_document_metadata_rbac.sql before enabling the platform."* — implies bootstrap+RBAC are prerequisites not yet applied.
- `fix_recursive_rls.sql`: RLS fixes for `user_authorizations` applied live in SQL Editor but never saved back into migration files (live object `is_org_admin`, `row_security=off` function settings, etc. exist live but in no migration file) — **cannot confirm without B3/B4 output**.

**Migration drift items to verify once live data is available:**
- `is_org_admin` (live function/setting? in no migration file)
- `row_security=off` function settings (live? in no migration file)
- RLS policies applied live for `user_authorizations` (not in any migration file)

---

### C.6 Ranked fix list (Critical first) — placeholders pending live confirmation

1. **CRITICAL — `platform_datasets` missing `auto_approval_duration` (and likely `approval_mode`, `free_category_policy`, `content_sha256`, `lifecycle_state`, `scheduled_publish_at`, `pricing_model`, `fixed_price_kes`).** Breaks dataset upload (the reported failure). Fix: `ALTER TABLE ... ADD COLUMN` or run the missing migration. File: `features/upload/UploadWorkspace.jsx:378`; also `app/api/upload/bulk/route.ts:60`.
2. **CRITICAL — `user_authorizations` missing columns/policies or RLS misconfigured.** Blocks every portal route (middleware.ts:45-135) and login. Fix: ensure `is_platform_admin, access_status, account_category, role, is_active` columns + RLS policies exist.
3. **CRITICAL — `spatial-uploads` storage bucket missing or policies absent.** Blocks all file uploads. Fix: create bucket + insert/select policies (see schema.sql lines 7-37).
4. **Major — `payments` table missing (`mpesa_checkout_request_id`, `amount_kes`, …).** Breaks M-Pesa checkout (`app/api/payments/stk-push/route.ts:122`).
5. **Major — `dataset-previews` / `dataset-conversions` buckets missing (not in schema.sql).** Breaks preview generation and conversion.
6. **Major — remaining code-referenced tables missing:** `saved_searches`, `search_alerts`, `notifications`, `notification_settings`, `metadata_templates`, `conversion_jobs`, `monthly_impact_summary`, `dataset_access_grants`, `api_keys`, `api_key_usage`, `platform_settings`, `data_wanted_posts`, `data_wanted_responses`, `message_threads`, `messages`, `dispute_cases`, `enforcement_actions`, `breach_reports`, `dataset_cross_references`, `subscription_tiers`, `ogc_endpoints`, `dataset_relationships`, `dataset_problem_reports`, `account_deletion_requests`, `data_export_requests`, `device_alerts`, `user_sessions`.
7. **Minor — `database.types.ts` is stale** (only 14 tables; missing columns like `auto_approval_duration`). Regenerate from live schema so type-checking reflects reality.
8. **Minor — migrations never saved to files** (`is_org_admin`, `row_security=off` settings, `user_authorizations` RLS fixes). Backport live SQL changes into migration files.

---

## Next steps (for you)

1. Run the B1–B7 SQL queries in the Supabase SQL Editor for project `txquelwfwzepbuweyddn`.
2. Paste the results back; I will complete Phase C (the actual diff with live columns, type mismatches, severity, exact error, file/line, and fix per mismatch) and produce the final ranked fix list.

**Guardrails honored:** No files were edited. No write SQL (ALTER/CREATE/INSERT/UPDATE/DELETE) was run. No secrets were printed or logged. No live state was guessed.
