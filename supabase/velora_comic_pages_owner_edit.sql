-- VELORA: allow creators to maintain comic pages after direct publication.
-- Keeps ownership checks intact and extends the allowed parent-work states.
-- Run in Supabase SQL Editor after reviewing the policy change.

drop policy if exists comic_pages_manage_owner on public.comic_pages;

create policy comic_pages_manage_owner
on public.comic_pages
for all
using (
  exists (
    select 1
    from public.works w
    where w.id = work_id
      and w.creator_id = auth.uid()
      and w.status in ('draft', 'submitted', 'published')
  )
)
with check (
  exists (
    select 1
    from public.works w
    where w.id = work_id
      and w.creator_id = auth.uid()
      and w.status in ('draft', 'submitted', 'published')
  )
);
