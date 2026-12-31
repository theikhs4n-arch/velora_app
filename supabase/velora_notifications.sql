-- VELORA: notifications foundation
-- Safe, additive migration. Creates per-user notifications and server-side activity triggers.
-- Does not alter works, chapters, likes, follows, comments, or existing content.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('like','comment','follow')),
  message text not null,
  work_id uuid references public.works(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications(user_id) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists notifications_read_self on public.notifications;
create policy notifications_read_self
  on public.notifications for select
  using (user_id = auth.uid());

drop policy if exists notifications_update_self on public.notifications;
create policy notifications_update_self
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notifications from anon;
grant select, update on public.notifications to authenticated;

create or replace function public.velora_notify_work_like()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_creator uuid;
  v_title text;
begin
  select creator_id, title into v_creator, v_title
  from public.works where id = new.work_id and status = 'published';

  if v_creator is not null and v_creator <> new.user_id then
    insert into public.notifications(user_id, actor_id, kind, message, work_id)
    values (v_creator, new.user_id, 'like', 'Seseorang menyukai karyamu: ' || coalesce(v_title, 'Karya'), new.work_id);
  end if;
  return new;
end;
$$;

drop trigger if exists velora_work_like_notification on public.work_likes;
create trigger velora_work_like_notification
after insert on public.work_likes
for each row execute function public.velora_notify_work_like();

create or replace function public.velora_notify_creator_follow()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
begin
  if new.creator_id <> new.follower_id then
    select coalesce(nullif(display_name, ''), nullif(username, ''), 'Pembaca')
      into v_name from public.profiles where id = new.follower_id;
    insert into public.notifications(user_id, actor_id, kind, message, work_id)
    values (new.creator_id, new.follower_id, 'follow',
      coalesce(v_name, 'Seseorang') || ' mulai mengikuti profil kreatormu.', null);
  end if;
  return new;
end;
$$;

drop trigger if exists velora_creator_follow_notification on public.creator_follows;
create trigger velora_creator_follow_notification
after insert on public.creator_follows
for each row execute function public.velora_notify_creator_follow();

create or replace function public.velora_notify_visible_comment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_creator uuid;
  v_title text;
begin
  if new.status = 'visible' and (tg_op = 'INSERT' or old.status is distinct from 'visible') then
    select creator_id, title into v_creator, v_title
    from public.works where id = new.work_id and status = 'published';

    if v_creator is not null and v_creator <> new.user_id then
      insert into public.notifications(user_id, actor_id, kind, message, work_id)
      values (v_creator, new.user_id, 'comment',
        'Ada komentar baru pada karyamu: ' || coalesce(v_title, 'Karya'), new.work_id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists velora_comment_notification_insert on public.work_comments;
create trigger velora_comment_notification_insert
after insert on public.work_comments
for each row execute function public.velora_notify_visible_comment();

drop trigger if exists velora_comment_notification_update on public.work_comments;
create trigger velora_comment_notification_update
after update of status on public.work_comments
for each row execute function public.velora_notify_visible_comment();

-- Trigger functions are invoked by PostgreSQL; clients must not call them directly.
revoke all on function public.velora_notify_work_like() from public, anon, authenticated;
revoke all on function public.velora_notify_creator_follow() from public, anon, authenticated;
revoke all on function public.velora_notify_visible_comment() from public, anon, authenticated;
