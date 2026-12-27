-- VELORA permissions fix v1
-- Run after velora_core_schema.sql. RLS policies remain the row-level security boundary.
grant usage on schema public to anon, authenticated;

-- Publicly readable profile and published-work data.
grant select on table public.profiles to anon, authenticated;
grant select on table public.creator_profiles to anon, authenticated;
grant select on table public.works to anon, authenticated;
grant select on table public.work_chapters to anon, authenticated;
grant select on table public.comic_pages to anon, authenticated;
grant select on table public.video_episodes to anon, authenticated;
grant select on table public.work_likes to anon, authenticated;
grant select on table public.creator_follows to anon, authenticated;
grant select on table public.work_comments to anon, authenticated;

-- Signed-in users may perform operations allowed by the existing RLS policies.
grant insert, update on table public.profiles to authenticated;
grant insert, update on table public.creator_profiles to authenticated;
grant insert, update, delete on table public.works to authenticated;
grant insert, update, delete on table public.work_chapters to authenticated;
grant insert, update, delete on table public.comic_pages to authenticated;
grant insert, update, delete on table public.video_episodes to authenticated;
grant insert, update, delete on table public.work_likes to authenticated;
grant insert, update, delete on table public.creator_follows to authenticated;
grant insert, update, delete on table public.work_comments to authenticated;
grant select, insert, update, delete on table public.reading_progress to authenticated;
grant select, insert, update, delete on table public.content_reports to authenticated;
