-- VELORA v80: direct comic publishing without admin approval.
-- Run once in Supabase SQL Editor after the v76 comic-pages migration.
-- Creators may add/remove comic pages while their own work is draft,
-- submitted, or already published. Public read remains limited to published works.
drop policy if exists comic_pages_insert_owner on public.comic_pages;
create policy comic_pages_insert_owner on public.comic_pages
for insert to authenticated
with check (
 exists (
  select 1 from public.works w
  where w.id = work_id
    and w.creator_id = auth.uid()
    and w.status in ('draft','submitted','published')
 )
);
drop policy if exists comic_pages_delete_owner on public.comic_pages;
create policy comic_pages_delete_owner on public.comic_pages
for delete to authenticated
using (
 exists (
  select 1 from public.works w
  where w.id = work_id
    and w.creator_id = auth.uid()
    and w.status in ('draft','submitted','published')
 )
);
