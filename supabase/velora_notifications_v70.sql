-- VELORA v70: persistent in-app notifications
-- Jalankan satu kali di Supabase SQL Editor.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('like','comment','follow')),
  work_id uuid references public.works(id) on delete cascade,
  comment_id uuid references public.work_comments(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications(user_id) where read_at is null;

alter table public.notifications enable row level security;
drop policy if exists notifications_read_own on public.notifications;
create policy notifications_read_own on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, update on public.notifications to authenticated;

create or replace function public.velora_create_activity_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
  actor uuid;
  target_work uuid;
  target_comment uuid;
  notification_kind text;
  notification_message text;
begin
  if tg_table_name = 'work_likes' then
    actor := new.user_id;
    target_work := new.work_id;
    notification_kind := 'like';
    select creator_id into recipient from public.works where id = new.work_id;
    notification_message := 'Seseorang menyukai karyamu.';
  elsif tg_table_name = 'work_comments' then
    if new.status <> 'visible' then return new; end if;
    actor := new.user_id;
    target_work := new.work_id;
    target_comment := new.id;
    notification_kind := 'comment';
    select creator_id into recipient from public.works where id = new.work_id;
    notification_message := 'Seseorang mengomentari karyamu.';
  elsif tg_table_name = 'creator_follows' then
    actor := new.follower_id;
    recipient := new.creator_id;
    notification_kind := 'follow';
    notification_message := 'Kamu mendapat pengikut baru.';
  else
    return new;
  end if;

  if recipient is not null and actor is distinct from recipient then
    insert into public.notifications(user_id, actor_id, kind, work_id, comment_id, message)
    values(recipient, actor, notification_kind, target_work, target_comment, notification_message);
  end if;
  return new;
end;
$$;

drop trigger if exists velora_notify_like on public.work_likes;
create trigger velora_notify_like after insert on public.work_likes
for each row execute function public.velora_create_activity_notification();

drop trigger if exists velora_notify_comment on public.work_comments;
create trigger velora_notify_comment after insert on public.work_comments
for each row execute function public.velora_create_activity_notification();

drop trigger if exists velora_notify_follow on public.creator_follows;
create trigger velora_notify_follow after insert on public.creator_follows
for each row execute function public.velora_create_activity_notification();
