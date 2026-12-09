-- Proposed: access-controlled preview visibility for the `dataset-previews` bucket.
-- Spec: restricted datasets show preview to approved/preview-only users only;
--       open datasets show preview to all (anon + authenticated).
-- DO NOT APPLY automatically -- review before running.
--
-- Root cause this addresses:
--   features/dashboard/DatasetPreview.tsx:46 signs thumbnail URLs with the anon client.
--   Two migrations conflict on the bucket:
--     supabase/migration_preview_system.sql      -> public=true,  select to anon,authenticated
--     supabase/migration_reconciliation.sql      -> public=false, select to authenticated only
--   With the private bucket / authenticated-only policy, anon (and any viewer lacking
--   storage select) cannot createSignedUrl -> Supabase returns 400 -> the error is swallowed
--   (DatasetPreview.tsx:49) -> thumbnailUrl stays null -> preview renders blank.
--
-- Object path convention: <owner_id>/<dataset_id>/thumbnail.png
--   storage.foldername(name)[1] = owner_id   (text)
--   storage.foldername(name)[2] = dataset_id (text)
--
-- Supporting grants already exist:
--   grant select on public.platform_datasets to anon, authenticated
--   policy "Catalogue metadata is visible"  -> anon sees open, authenticated sees all
--   policy "Grantees can view their grants" -> grantee sees own dataset_access_grants

begin;

-- Keep the bucket private so unsigned direct object URLs never leak restricted previews.
-- Signed URLs (createSignedUrl, which respects this RLS) are the only access path.
insert into storage.buckets (id, name, public)
values ('dataset-previews', 'dataset-previews', false)
on conflict (id) do update set public = false;

-- Replace the blanket view policy with an access-level-aware one.
drop policy if exists "Public can view preview assets" on storage.objects;
drop policy if exists "Authenticated users can view preview assets" on storage.objects;

create policy "Preview assets visible per dataset access level"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'dataset-previews'
  and (
    -- Open datasets: readable by everyone, including anonymous viewers.
    exists (
      select 1 from public.platform_datasets d
      where d.id::text = (storage.foldername(name))[2]
        and d.access_level = 'open'
    )
    or
    -- Restricted datasets: dataset owner, or a user with an active grant.
    (
      auth.uid() is not null
      and (
        (storage.foldername(name))[1] = auth.uid()::text
        or exists (
          select 1 from public.dataset_access_grants g
          where g.dataset_id::text = (storage.foldername(name))[2]
            and g.grantee_id = auth.uid()
            and g.revoked_at is null
            and (g.expires_at is null or g.expires_at > now())
            and g.grant_type in ('full', 'preview_only')
        )
      )
    )
  )
);

-- Owner-only insert/delete policies are unchanged and correct; no change needed.
commit;
