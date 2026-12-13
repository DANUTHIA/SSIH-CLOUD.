-- Backfill: insert dataset_access_grants for existing approved dataset_access_requests missing one.
-- Idempotent: ON CONFLICT (dataset_id, grantee_id) DO NOTHING.
-- Grants mirror payment-grant semantics: grant_type = 'full', access_duration = '90_days',
-- expires_at = NULL (no request-carried duration terms), revoked_at = NULL.
-- Pre-check: count of approved requests without a live (non-revoked) grant:
--   SELECT count(*)
--   FROM public.dataset_access_requests r
--   LEFT JOIN public.dataset_access_grants g
--     ON g.dataset_id = r.dataset_id
--    AND g.grantee_id = r.requester_id
--    AND g.revoked_at IS NULL
--    AND (g.expires_at IS NULL OR g.expires_at > now())
--   WHERE r.status = 'approved'
--     AND g.id IS NULL;

insert into public.dataset_access_grants (
  dataset_id,
  grantee_id,
  grant_type,
  access_duration,
  expires_at,
  revoked_at,
  revoked_by,
  revocation_reason
)
select
  r.dataset_id,
  r.requester_id,
  'full',
  '90_days',
  null,
  null,
  null,
  null
from public.dataset_access_requests r
left join public.dataset_access_grants g
  on g.dataset_id = r.dataset_id
 and g.grantee_id = r.requester_id
 and g.revoked_at is null
 and (g.expires_at is null or g.expires_at > now())
where r.status = 'approved'
  and g.id is null
on conflict (dataset_id, grantee_id) do nothing;
