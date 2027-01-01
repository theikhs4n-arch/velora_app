-- VELORA Phase 2.1: secure event administration and reliable scheduler setup
-- Additive and safe to run more than once. Requires public.velora_is_admin() from core schema.

create or replace function public.velora_is_admin()
returns boolean language sql stable
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false); $$;

 drop policy if exists "Admins manage VELORA events" on public.velora_events;
create policy "Admins manage VELORA events" on public.velora_events
for all to authenticated
using (public.velora_is_admin())
with check (public.velora_is_admin());

drop policy if exists "Admins read all VELORA events" on public.velora_events;
create policy "Admins read all VELORA events" on public.velora_events
for select to authenticated using (public.velora_is_admin());

-- Remove the named job first so repeated setup does not fail on duplicate job names.
do $$
begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.unschedule(jobid) from cron.job where jobname='velora-publish-due-chapters';
  perform cron.schedule('velora-publish-due-chapters','* * * * *','select public.velora_publish_due_chapters();');
 end if;
exception when others then
 raise notice 'pg_cron still needs setup: %. Enable pg_cron in Supabase Integrations > Cron.',sqlerrm;
end;
$$;
