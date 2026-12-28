-- VELORA v76: comic pages and secure storage bucket
create table if not exists public.comic_pages (
 id uuid primary key default gen_random_uuid(),
 work_id uuid not null references public.works(id) on delete cascade,
 page_number integer not null check (page_number > 0),
 image_url text not null,
 created_at timestamptz not null default now(),
 unique(work_id,page_number)
);
create index if not exists comic_pages_work_order_idx on public.comic_pages(work_id,page_number);
alter table public.comic_pages enable row level security;
drop policy if exists comic_pages_read_published_or_owner on public.comic_pages;
create policy comic_pages_read_published_or_owner on public.comic_pages for select using (
 exists(select 1 from public.works w where w.id=work_id and (w.status='published' or w.creator_id=auth.uid() or public.velora_is_admin()))
);
drop policy if exists comic_pages_insert_owner on public.comic_pages;
create policy comic_pages_insert_owner on public.comic_pages for insert to authenticated with check (
 exists(select 1 from public.works w where w.id=work_id and w.creator_id=auth.uid() and w.status in ('draft','submitted'))
);
drop policy if exists comic_pages_delete_owner on public.comic_pages;
create policy comic_pages_delete_owner on public.comic_pages for delete to authenticated using (
 exists(select 1 from public.works w where w.id=work_id and w.creator_id=auth.uid() and w.status in ('draft','submitted'))
);
grant select,insert,delete on public.comic_pages to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('comic-pages','comic-pages',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists comic_pages_storage_public_read on storage.objects;
create policy comic_pages_storage_public_read on storage.objects for select using(bucket_id='comic-pages');
drop policy if exists comic_pages_storage_owner_insert on storage.objects;
create policy comic_pages_storage_owner_insert on storage.objects for insert to authenticated with check(bucket_id='comic-pages' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists comic_pages_storage_owner_delete on storage.objects;
create policy comic_pages_storage_owner_delete on storage.objects for delete to authenticated using(bucket_id='comic-pages' and (storage.foldername(name))[1]=auth.uid()::text);
