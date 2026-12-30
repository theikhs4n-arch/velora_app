-- VELORA profile photo storage
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('velora-avatars','velora-avatars',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=3145728,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "VELORA avatar images are publicly readable" on storage.objects;
create policy "VELORA avatar images are publicly readable" on storage.objects for select using (bucket_id='velora-avatars');
drop policy if exists "Users upload their own VELORA avatar" on storage.objects;
create policy "Users upload their own VELORA avatar" on storage.objects for insert to authenticated with check (bucket_id='velora-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users update their own VELORA avatar" on storage.objects;
create policy "Users update their own VELORA avatar" on storage.objects for update to authenticated using (bucket_id='velora-avatars' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='velora-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users delete their own VELORA avatar" on storage.objects;
create policy "Users delete their own VELORA avatar" on storage.objects for delete to authenticated using (bucket_id='velora-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
