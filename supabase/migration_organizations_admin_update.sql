-- Record-only: idempotent policy migration (already applied live)
drop policy if exists "Platform admins can update organizations" on public.organizations;
create policy "Platform admins can update organizations" on public.organizations
  for update to authenticated
  using (is_platform_admin())
  with check (is_platform_admin());
grant update on public.organizations to authenticated;
