-- VELORA Phase 2.2: repair table privileges for events.
-- Safe to run more than once. Run in Supabase SQL Editor as project owner.

alter table public.velora_events enable row level security;
alter table public.velora_event_registrations enable row level security;

-- PostgreSQL table privileges are separate from RLS policies.
-- These grants allow the app to reach the tables; RLS still limits each row.
grant select on table public.velora_events to anon, authenticated;
grant insert, update, delete on table public.velora_events to authenticated;

grant select, insert, delete on table public.velora_event_registrations to authenticated;

-- Public users may only read published events.
drop policy if exists "Published VELORA events are public" on public.velora_events;
create policy "Published VELORA events are public"
on public.velora_events for select to anon, authenticated
using (status = 'published');

-- Admins may manage all event records. The JWT app_metadata role is set by the
-- first-admin setup SQL; users must sign out and sign in again to refresh JWT.
drop policy if exists "Admins manage VELORA events" on public.velora_events;
create policy "Admins manage VELORA events"
on public.velora_events for all to authenticated
using (public.velora_is_admin())
with check (public.velora_is_admin());

drop policy if exists "Admins read all VELORA events" on public.velora_events;
create policy "Admins read all VELORA events"
on public.velora_events for select to authenticated
using (public.velora_is_admin());

-- Registration policies are also recreated idempotently.
drop policy if exists "Users read own VELORA event registrations" on public.velora_event_registrations;
create policy "Users read own VELORA event registrations"
on public.velora_event_registrations for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users register for published VELORA events" on public.velora_event_registrations;
create policy "Users register for published VELORA events"
on public.velora_event_registrations for insert to authenticated
with check (
 auth.uid() = user_id
 and exists (
  select 1 from public.velora_events e
  where e.id = event_id
    and e.status = 'published'
    and e.registration_enabled = true
    and e.ends_at > now()
 )
);

drop policy if exists "Users cancel own VELORA event registration" on public.velora_event_registrations;
create policy "Users cancel own VELORA event registration"
on public.velora_event_registrations for delete to authenticated
using (auth.uid() = user_id);

 
-- Admins can inspect every registration for event participant management.
drop policy if exists "Admins read all VELORA event registrations" on public.velora_event_registrations;
create policy "Admins read all VELORA event registrations"
on public.velora_event_registrations for select to authenticated
using (public.velora_is_admin());

 
-- Let admins read basic member profile labels for event participant management.
drop policy if exists "Admins read VELORA member profiles" on public.profiles;
create policy "Admins read VELORA member profiles"
on public.profiles for select to authenticated
using (public.velora_is_admin());

 
-- Admins may remove a registration for moderation or event administration.
drop policy if exists "Admins remove VELORA event registrations" on public.velora_event_registrations;
create policy "Admins remove VELORA event registrations"
on public.velora_event_registrations for delete to authenticated
using (public.velora_is_admin());
