-- VELORA member, collection and instant-comment repair v2
-- Jalankan satu kali di Supabase SQL Editor.

-- Pastikan setiap akun Google yang sudah ada mempunyai baris profil anggota.
insert into public.profiles (id, display_name, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
from auth.users u
on conflict (id) do nothing;

-- Pastikan profil dapat dibaca dan dikelola oleh pemilik akun.
alter table public.profiles enable row level security;
drop policy if exists profiles_read_public on public.profiles;
create policy profiles_read_public on public.profiles
  for select to anon, authenticated using (true);
drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid())
  with check (id = auth.uid());
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- Upsert Koleksi memerlukan SELECT, INSERT, dan UPDATE.
alter table public.user_library enable row level security;
drop policy if exists user_library_read_self on public.user_library;
create policy user_library_read_self on public.user_library
  for select to authenticated using (user_id = auth.uid());
drop policy if exists user_library_insert_self on public.user_library;
create policy user_library_insert_self on public.user_library
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists user_library_update_self on public.user_library;
create policy user_library_update_self on public.user_library
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid());
drop policy if exists user_library_delete_self on public.user_library;
create policy user_library_delete_self on public.user_library
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.user_library to authenticated;

-- Komentar langsung diterbitkan tanpa antrean persetujuan.
alter table public.work_comments enable row level security;
drop policy if exists comments_insert_pending on public.work_comments;
drop policy if exists comments_insert_visible on public.work_comments;
create policy comments_insert_visible on public.work_comments
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'visible');
drop policy if exists comments_read_visible_or_owner on public.work_comments;
create policy comments_read_visible_or_owner on public.work_comments
  for select to anon, authenticated
  using (status = 'visible' or user_id = auth.uid());
grant select on public.work_comments to anon, authenticated;
grant insert on public.work_comments to authenticated;
