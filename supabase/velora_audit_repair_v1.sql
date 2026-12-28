-- VELORA audit repair migration v1
-- Jalankan satu kali di Supabase SQL Editor setelah schema utama dan permissions fix.
-- Memperbaiki penyimpanan Koleksi dan izin terbit langsung bagi pemilik karya.

create table if not exists public.user_library (
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);

alter table public.user_library enable row level security;
drop policy if exists user_library_read_self on public.user_library;
create policy user_library_read_self on public.user_library
  for select to authenticated using (user_id = auth.uid());
drop policy if exists user_library_insert_self on public.user_library;
create policy user_library_insert_self on public.user_library
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists user_library_delete_self on public.user_library;
create policy user_library_delete_self on public.user_library
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on table public.user_library to authenticated;

-- Kreator boleh menerbitkan langsung dan memperbarui karya miliknya sendiri.
drop policy if exists works_insert_draft on public.works;
create policy works_insert_draft on public.works
  for insert to authenticated
  with check (creator_id = auth.uid() and status in ('draft','published'));

drop policy if exists works_update_owner on public.works;
create policy works_update_owner on public.works
  for update to authenticated
  using (creator_id = auth.uid() and status in ('draft','submitted','published'))
  with check (creator_id = auth.uid() and status in ('draft','submitted','published'));

-- Bab milik karya yang sudah terbit tetap dapat dikelola oleh kreatornya.
drop policy if exists chapters_insert_owner on public.work_chapters;
create policy chapters_insert_owner on public.work_chapters
  for insert to authenticated
  with check (exists (
    select 1 from public.works w
    where w.id = work_id and w.creator_id = auth.uid()
      and w.status in ('draft','submitted','published')
  ));

drop policy if exists chapters_update_owner on public.work_chapters;
create policy chapters_update_owner on public.work_chapters
  for update to authenticated
  using (exists (
    select 1 from public.works w
    where w.id = work_id and w.creator_id = auth.uid()
      and w.status in ('draft','submitted','published')
  ))
  with check (exists (
    select 1 from public.works w
    where w.id = work_id and w.creator_id = auth.uid()
      and w.status in ('draft','submitted','published')
  ));

drop policy if exists chapters_delete_owner on public.work_chapters;
create policy chapters_delete_owner on public.work_chapters
  for delete to authenticated
  using (exists (
    select 1 from public.works w
    where w.id = work_id and w.creator_id = auth.uid()
      and w.status in ('draft','submitted','published')
  ));

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.works to authenticated;
grant select, insert, update, delete on table public.work_chapters to authenticated;
