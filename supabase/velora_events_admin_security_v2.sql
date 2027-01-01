-- VELORA Event Admin Security Repair v2
-- Run once in Supabase SQL Editor as project owner.
-- Keeps the original first-admin account and removes accidental admin role
-- from every other auth user. Never use user_metadata for authorization.

begin;

-- Reassert a server-controlled admin claim for the one configured owner.
-- The configured owner email is the same one used by velora_first_admin_setup.sql.
update auth.users
set raw_app_meta_data =
  (coalesce(raw_app_meta_data, '{}'::jsonb) - 'role')
  || case
       when lower(coalesce(email, '')) = 'theikhs4n@gmail.com'
       then jsonb_build_object('role', 'admin')
       else '{}'::jsonb
     end
where raw_app_meta_data ? 'role'
   or lower(coalesce(email, '')) = 'theikhs4n@gmail.com';

create or replace function public.velora_is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.velora_events enable row level security;
alter table public.velora_event_registrations enable row level security;

-- Remove legacy/permissive policies on these two sensitive tables first.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('velora_events', 'velora_event_registrations')
  loop
    execute format('drop policy if exists %I on %I.%I',
      p.policyname, p.schemaname, p.tablename);
  end loop;
end;
$$;

-- Table grants permit requests to reach RLS; they do not grant admin access.
revoke all on table public.velora_events from anon, authenticated;
grant select on table public.velora_events to anon, authenticated;
grant insert, update, delete on table public.velora_events to authenticated;

revoke all on table public.velora_event_registrations from anon, authenticated;
grant select, insert, delete on table public.velora_event_registrations to authenticated;

-- Everyone may see published events only. Admins may manage all events.
create policy "VELORA public reads published events"
on public.velora_events for select to anon, authenticated
using (status = 'published');

create policy "VELORA admin manages events"
on public.velora_events for all to authenticated
using (public.velora_is_admin())
with check (public.velora_is_admin());

-- Members can see and cancel only their own registrations.
create policy "VELORA members read own registrations"
on public.velora_event_registrations for select to authenticated
using (auth.uid() = user_id);

create policy "VELORA admins read all registrations"
on public.velora_event_registrations for select to authenticated
using (public.velora_is_admin());

create policy "VELORA members register for published events"
on public.velora_event_registrations for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.velora_events e
    where e.id = event_id
      and e.status = 'published'
      and e.registration_enabled = true
      and e.ends_at > now()
  )
);

create policy "VELORA members cancel own registrations"
on public.velora_event_registrations for delete to authenticated
using (auth.uid() = user_id);

create policy "VELORA admins remove registrations"
on public.velora_event_registrations for delete to authenticated
using (public.velora_is_admin());

commit;
