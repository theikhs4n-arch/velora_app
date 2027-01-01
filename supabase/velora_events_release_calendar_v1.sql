-- VELORA Phase 2: release calendar and community events
-- Safe additive migration. Run once in Supabase SQL Editor.

alter table public.work_chapters add column if not exists scheduled_at timestamptz;
alter table public.work_chapters drop constraint if exists work_chapters_status_check;
alter table public.work_chapters add constraint work_chapters_status_check
 check (status in ('draft','published','scheduled'));

create index if not exists work_chapters_scheduled_release_idx
 on public.work_chapters (scheduled_at)
 where status='scheduled';

create or replace function public.velora_publish_due_chapters()
returns integer language plpgsql security definer set search_path = public
as $$
declare released_count integer;
begin
 update public.work_chapters c
 set status='published',published_at=coalesce(c.scheduled_at,now()),updated_at=now()
 from public.works w
 where c.work_id=w.id and c.status='scheduled'
  and c.scheduled_at<=now() and w.status='published';
 get diagnostics released_count = row_count;
 return released_count;
end;
$$;
revoke all on function public.velora_publish_due_chapters() from public, anon, authenticated;
grant execute on function public.velora_publish_due_chapters() to service_role;

create table if not exists public.velora_events (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 3 and 140),
 description text not null default '',
 event_type text not null default 'Komunitas',
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 registration_enabled boolean not null default false,
 status text not null default 'draft' check (status in ('draft','published','ended')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint velora_event_time_check check (ends_at>starts_at)
);
create index if not exists velora_events_public_schedule_idx on public.velora_events(starts_at) where status='published';

create table if not exists public.velora_event_registrations (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.velora_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(event_id,user_id)
);
alter table public.velora_events enable row level security;
alter table public.velora_event_registrations enable row level security;
drop policy if exists "Published VELORA events are public" on public.velora_events;
create policy "Published VELORA events are public" on public.velora_events for select to anon,authenticated using(status='published');
drop policy if exists "Users read own VELORA event registrations" on public.velora_event_registrations;
create policy "Users read own VELORA event registrations" on public.velora_event_registrations for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Users register for published VELORA events" on public.velora_event_registrations;
create policy "Users register for published VELORA events" on public.velora_event_registrations for insert to authenticated with check (
 auth.uid()=user_id and exists(select 1 from public.velora_events e where e.id=event_id and e.status='published' and e.registration_enabled=true and e.ends_at>now())
);
drop policy if exists "Users cancel own VELORA event registration" on public.velora_event_registrations;
create policy "Users cancel own VELORA event registration" on public.velora_event_registrations for delete to authenticated using(auth.uid()=user_id);

-- Enable pg_cron from Supabase Integrations > Cron if not already enabled.
do $$
begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('velora-publish-due-chapters','* * * * *','select public.velora_publish_due_chapters();');
 end if;
exception when others then
 raise notice 'Scheduler not installed: %. Enable pg_cron in Supabase Integrations > Cron and schedule public.velora_publish_due_chapters() every minute.',sqlerrm;
end;
$$;

-- Public calendar exposes scheduling metadata only, never unpublished chapter bodies.
create or replace function public.velora_public_release_calendar()
returns table(
 chapter_id uuid,
 chapter_title text,
 chapter_number integer,
 scheduled_at timestamptz,
 work_title text,
 work_kind text
)
language sql
stable
security definer
set search_path = public
as $$
 select c.id,c.title,c.chapter_number,c.scheduled_at,w.title,w.kind
 from public.work_chapters c
 join public.works w on w.id=c.work_id
 where c.status='scheduled'
  and c.scheduled_at>=now()
  and w.status='published'
 order by c.scheduled_at asc
 limit 100;
$$;
revoke all on function public.velora_public_release_calendar() from public;
grant execute on function public.velora_public_release_calendar() to anon,authenticated;
