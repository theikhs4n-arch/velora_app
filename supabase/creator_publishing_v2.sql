-- VELORA Creator Publishing v2
-- Jalankan SETELAH supabase/velora_core_schema.sql berhasil.
-- Menyiapkan penyimpanan sampul dan akses aman untuk karya kreator.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'creator-covers',
  'creator-covers',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists creator_covers_public_read on storage.objects;
create policy creator_covers_public_read
on storage.objects for select
using (bucket_id = 'creator-covers');

drop policy if exists creator_covers_owner_insert on storage.objects;
create policy creator_covers_owner_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'creator-covers'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists creator_covers_owner_update on storage.objects;
create policy creator_covers_owner_update
on storage.objects for update to authenticated
using (
  bucket_id = 'creator-covers'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'creator-covers'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists creator_covers_owner_delete on storage.objects;
create policy creator_covers_owner_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'creator-covers'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Catatan:
-- * Sampul bersifat publik agar bisa tampil di katalog.
-- * Hanya pemilik yang bisa mengunggah/mengubah/menghapus berkas di folder UID-nya.
-- * Berkas dibatasi 5 MB dan hanya JPEG/PNG/WebP.
-- * Video dan halaman komik belum dibuka di bucket ini; keduanya perlu kebijakan dan batas berbeda.
