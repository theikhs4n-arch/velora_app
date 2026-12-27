-- VELORA core schema v1
-- Jalankan di Supabase SQL Editor setelah meninjau proyek.
-- Tidak menghapus atau mengubah tabel lama "stories" / "library_items".

create extension if not exists pgcrypto;

create or replace function public.velora_is_admin()
returns boolean
language sql stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.creator_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  pen_name text not null,
  about text,
  banner_url text,
  website_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  slug text not null,
  synopsis text,
  kind text not null check (kind in ('novel','comic','video')),
  genre text[] not null default '{}',
  cover_url text,
  status text not null default 'draft' check (status in ('draft','submitted','published','rejected','archived')),
  age_rating text not null default 'general' check (age_rating in ('general','13_plus','17_plus')),
  rejection_note text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (creator_id, slug)
);

create table if not exists public.work_chapters (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  chapter_number integer not null check (chapter_number > 0),
  title text not null,
  body text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (work_id, chapter_number)
);

create table if not exists public.comic_pages (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  chapter_id uuid references public.work_chapters(id) on delete cascade,
  page_number integer not null check (page_number > 0),
  image_url text not null,
  alt_text text,
  created_at timestamptz not null default now(),
  unique (work_id, chapter_id, page_number)
);

create table if not exists public.video_episodes (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  episode_number integer not null check (episode_number > 0),
  title text not null,
  synopsis text,
  video_url text,
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (work_id, episode_number)
);

create table if not exists public.work_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);

create table if not exists public.creator_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id),
  check (follower_id <> creator_id)
);

create table if not exists public.work_comments (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending','visible','hidden')),
  created_at timestamptz not null default now()
);

create table if not exists public.reading_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  chapter_id uuid references public.work_chapters(id) on delete set null,
  position integer not null default 0 check (position >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, work_id)
);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid references public.works(id) on delete cascade,
  comment_id uuid references public.work_comments(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (work_id is not null or comment_id is not null)
);

create index if not exists works_public_feed_idx on public.works(status, kind, published_at desc);
create index if not exists works_creator_idx on public.works(creator_id, updated_at desc);
create index if not exists chapters_work_idx on public.work_chapters(work_id, chapter_number);
create index if not exists comic_pages_work_idx on public.comic_pages(work_id, page_number);
create index if not exists video_episodes_work_idx on public.video_episodes(work_id, episode_number);
create index if not exists comments_work_idx on public.work_comments(work_id, created_at desc);

create or replace function public.velora_touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute function public.velora_touch_updated_at();
drop trigger if exists creator_profiles_touch_updated_at on public.creator_profiles;
create trigger creator_profiles_touch_updated_at before update on public.creator_profiles for each row execute function public.velora_touch_updated_at();
drop trigger if exists works_touch_updated_at on public.works;
create trigger works_touch_updated_at before update on public.works for each row execute function public.velora_touch_updated_at();
drop trigger if exists chapters_touch_updated_at on public.work_chapters;
create trigger chapters_touch_updated_at before update on public.work_chapters for each row execute function public.velora_touch_updated_at();
drop trigger if exists episodes_touch_updated_at on public.video_episodes;
create trigger episodes_touch_updated_at before update on public.video_episodes for each row execute function public.velora_touch_updated_at();

create or replace function public.velora_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists velora_auth_user_created on auth.users;
create trigger velora_auth_user_created after insert on auth.users for each row execute function public.velora_handle_new_user();

alter table public.profiles enable row level security;
alter table public.creator_profiles enable row level security;
alter table public.works enable row level security;
alter table public.work_chapters enable row level security;
alter table public.comic_pages enable row level security;
alter table public.video_episodes enable row level security;
alter table public.work_likes enable row level security;
alter table public.creator_follows enable row level security;
alter table public.work_comments enable row level security;
alter table public.reading_progress enable row level security;
alter table public.content_reports enable row level security;

drop policy if exists profiles_read_public on public.profiles;
create policy profiles_read_public on public.profiles for select using (true);
drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles for insert with check (auth.uid() = id);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update using (auth.uid() = id or public.velora_is_admin()) with check (auth.uid() = id or public.velora_is_admin());

drop policy if exists creator_profiles_read_public on public.creator_profiles;
create policy creator_profiles_read_public on public.creator_profiles for select using (true);
drop policy if exists creator_profiles_insert_self on public.creator_profiles;
create policy creator_profiles_insert_self on public.creator_profiles for insert with check (auth.uid() = user_id);
drop policy if exists creator_profiles_update_self on public.creator_profiles;
create policy creator_profiles_update_self on public.creator_profiles for update using (auth.uid() = user_id or public.velora_is_admin()) with check (auth.uid() = user_id or public.velora_is_admin());

drop policy if exists works_read_published_or_owner on public.works;
create policy works_read_published_or_owner on public.works for select using (status = 'published' or creator_id = auth.uid() or public.velora_is_admin());
drop policy if exists works_insert_draft on public.works;
create policy works_insert_draft on public.works for insert with check (creator_id = auth.uid() and status = 'draft');
drop policy if exists works_update_owner on public.works;
create policy works_update_owner on public.works for update using ((creator_id = auth.uid() and status in ('draft','submitted')) or public.velora_is_admin()) with check ((creator_id = auth.uid() and status in ('draft','submitted')) or public.velora_is_admin());
drop policy if exists works_delete_owner on public.works;
create policy works_delete_owner on public.works for delete using (creator_id = auth.uid() and status in ('draft','rejected'));

drop policy if exists chapters_read_published_or_owner on public.work_chapters;
create policy chapters_read_published_or_owner on public.work_chapters for select using (
  exists (select 1 from public.works w where w.id = work_id and (w.status = 'published' or w.creator_id = auth.uid() or public.velora_is_admin()))
);
drop policy if exists chapters_insert_owner on public.work_chapters;
create policy chapters_insert_owner on public.work_chapters for insert with check (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
);
drop policy if exists chapters_update_owner on public.work_chapters;
create policy chapters_update_owner on public.work_chapters for update using (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
) with check (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
);
drop policy if exists chapters_delete_owner on public.work_chapters;
create policy chapters_delete_owner on public.work_chapters for delete using (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
);

drop policy if exists comic_pages_read_published_or_owner on public.comic_pages;
create policy comic_pages_read_published_or_owner on public.comic_pages for select using (
  exists (select 1 from public.works w where w.id = work_id and (w.status = 'published' or w.creator_id = auth.uid() or public.velora_is_admin()))
);
drop policy if exists comic_pages_manage_owner on public.comic_pages;
create policy comic_pages_manage_owner on public.comic_pages for all using (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
) with check (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
);

drop policy if exists episodes_read_published_or_owner on public.video_episodes;
create policy episodes_read_published_or_owner on public.video_episodes for select using (
  exists (select 1 from public.works w where w.id = work_id and (w.status = 'published' or w.creator_id = auth.uid() or public.velora_is_admin()))
);
drop policy if exists episodes_manage_owner on public.video_episodes;
create policy episodes_manage_owner on public.video_episodes for all using (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
) with check (
  exists (select 1 from public.works w where w.id = work_id and w.creator_id = auth.uid() and w.status in ('draft','submitted'))
);

drop policy if exists likes_read_public on public.work_likes;
create policy likes_read_public on public.work_likes for select using (true);
drop policy if exists likes_manage_self on public.work_likes;
create policy likes_manage_self on public.work_likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists follows_read_public on public.creator_follows;
create policy follows_read_public on public.creator_follows for select using (true);
drop policy if exists follows_manage_self on public.creator_follows;
create policy follows_manage_self on public.creator_follows for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

drop policy if exists comments_read_visible_or_owner on public.work_comments;
create policy comments_read_visible_or_owner on public.work_comments for select using (status = 'visible' or user_id = auth.uid() or public.velora_is_admin());
drop policy if exists comments_insert_pending on public.work_comments;
create policy comments_insert_pending on public.work_comments for insert with check (user_id = auth.uid() and status = 'pending');
drop policy if exists comments_admin_manage on public.work_comments;
create policy comments_admin_manage on public.work_comments for all using (public.velora_is_admin()) with check (public.velora_is_admin());

drop policy if exists progress_manage_self on public.reading_progress;
create policy progress_manage_self on public.reading_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists reports_insert_self on public.content_reports;
create policy reports_insert_self on public.content_reports for insert with check (reporter_id = auth.uid());
drop policy if exists reports_read_self_or_admin on public.content_reports;
create policy reports_read_self_or_admin on public.content_reports for select using (reporter_id = auth.uid() or public.velora_is_admin());
drop policy if exists reports_admin_update on public.content_reports;
create policy reports_admin_update on public.content_reports for update using (public.velora_is_admin()) with check (public.velora_is_admin());

-- Catatan keamanan:
-- 1. Status published hanya boleh ditetapkan admin melalui Supabase dashboard / server tepercaya.
-- 2. Jangan pernah menaruh service_role key di aplikasi browser.
-- 3. Kebijakan Storage untuk bucket cover, comic-pages, dan videos dibuat terpisah setelah batas ukuran dan jenis berkas ditentukan.
