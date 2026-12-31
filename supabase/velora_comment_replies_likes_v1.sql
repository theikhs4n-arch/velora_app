-- VELORA: threaded replies and likes on reader comments
-- Safe to run more than once.
alter table public.work_comments
  add column if not exists parent_comment_id uuid
  references public.work_comments(id) on delete cascade;

create index if not exists work_comments_parent_idx
  on public.work_comments(parent_comment_id, created_at asc);

create table if not exists public.work_comment_likes (
  comment_id uuid not null references public.work_comments(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index if not exists work_comment_likes_work_idx
  on public.work_comment_likes(work_id, comment_id);

alter table public.work_comment_likes enable row level security;

drop policy if exists work_comment_likes_read_public on public.work_comment_likes;
create policy work_comment_likes_read_public
  on public.work_comment_likes for select
  using (true);

drop policy if exists work_comment_likes_insert_self on public.work_comment_likes;
create policy work_comment_likes_insert_self
  on public.work_comment_likes for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.work_comments c
      where c.id = comment_id and c.work_id = work_comment_likes.work_id and c.status = 'visible'
    )
  );

drop policy if exists work_comment_likes_delete_self on public.work_comment_likes;
create policy work_comment_likes_delete_self
  on public.work_comment_likes for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists comments_insert_visible on public.work_comments;
create policy comments_insert_visible
  on public.work_comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and (
      parent_comment_id is null
      or exists (
        select 1 from public.work_comments parent
        where parent.id = parent_comment_id
          and parent.work_id = work_comments.work_id
          and parent.status = 'visible'
      )
    )
  );

grant select on public.work_comment_likes to anon, authenticated;
grant insert, delete on public.work_comment_likes to authenticated;
grant select on public.work_comments to anon, authenticated;
grant insert on public.work_comments to authenticated;
