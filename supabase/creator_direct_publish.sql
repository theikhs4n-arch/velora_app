-- VELORA: allow creators to publish and manage their own published works directly.
drop policy if exists works_insert_draft on public.works;
create policy works_insert_creator on public.works
for insert with check (creator_id = auth.uid() and status in ('draft','published'));

drop policy if exists works_update_owner on public.works;
create policy works_update_owner on public.works
for update using ((creator_id = auth.uid() and status in ('draft','submitted','published')) or public.velora_is_admin())
with check ((creator_id = auth.uid() and status in ('draft','submitted','published')) or public.velora_is_admin());

drop policy if exists chapters_insert_owner on public.work_chapters;
create policy chapters_insert_owner on public.work_chapters
for insert with check (exists (
 select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid()
 and w.status in ('draft','submitted','published')
));

drop policy if exists chapters_update_owner on public.work_chapters;
create policy chapters_update_owner on public.work_chapters
for update using (exists (
 select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid()
 and w.status in ('draft','submitted','published')
) or public.velora_is_admin())
with check (exists (
 select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid()
 and w.status in ('draft','submitted','published')
) or public.velora_is_admin());

drop policy if exists chapters_delete_owner on public.work_chapters;
create policy chapters_delete_owner on public.work_chapters
for delete using (exists (
 select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid()
 and w.status in ('draft','submitted','published')
) or public.velora_is_admin());
