-- VELORA Universe v1: creator-owned story worlds and ordered works
-- Additive migration. Run once in Supabase SQL Editor.

create table if not exists public.velora_universes (
 id uuid primary key default gen_random_uuid(),
 creator_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 3 and 100),
 slug text not null,
 description text not null default '',
 cover_url text,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(creator_id,slug)
);
create table if not exists public.velora_universe_works (
 universe_id uuid not null references public.velora_universes(id) on delete cascade,
 work_id uuid not null references public.works(id) on delete cascade,
 reading_order integer not null default 1 check (reading_order>0),
 created_at timestamptz not null default now(),
 primary key(universe_id,work_id),
 unique(universe_id,reading_order)
);
create index if not exists velora_universes_public_idx on public.velora_universes(created_at desc) where status='published';
create index if not exists velora_universe_works_work_idx on public.velora_universe_works(work_id);

alter table public.velora_universes enable row level security;
alter table public.velora_universe_works enable row level security;
revoke all on public.velora_universes from anon,authenticated;
revoke all on public.velora_universe_works from anon,authenticated;
grant select on public.velora_universes to anon,authenticated;
grant insert,select,update,delete on public.velora_universes to authenticated;
grant select,insert,update,delete on public.velora_universe_works to authenticated;

drop policy if exists velora_universes_public_read on public.velora_universes;
create policy velora_universes_public_read on public.velora_universes
 for select to anon,authenticated using(status='published' or creator_id=(select auth.uid()));
drop policy if exists velora_universes_creator_insert on public.velora_universes;
create policy velora_universes_creator_insert on public.velora_universes
 for insert to authenticated with check(creator_id=(select auth.uid()));
drop policy if exists velora_universes_creator_update on public.velora_universes;
create policy velora_universes_creator_update on public.velora_universes
 for update to authenticated using(creator_id=(select auth.uid()))
 with check(creator_id=(select auth.uid()));
drop policy if exists velora_universes_creator_delete on public.velora_universes;
create policy velora_universes_creator_delete on public.velora_universes
 for delete to authenticated using(creator_id=(select auth.uid()));

drop policy if exists velora_universe_works_public_read on public.velora_universe_works;
create policy velora_universe_works_public_read on public.velora_universe_works
 for select to anon,authenticated using(
  exists(select 1 from public.velora_universes u where u.id=universe_id and u.status='published')
  and exists(select 1 from public.works w where w.id=work_id and w.status='published')
  or exists(select 1 from public.velora_universes u where u.id=universe_id and u.creator_id=(select auth.uid()))
 );
drop policy if exists velora_universe_works_creator_insert on public.velora_universe_works;
create policy velora_universe_works_creator_insert on public.velora_universe_works
 for insert to authenticated with check(
  exists(select 1 from public.velora_universes u where u.id=universe_id and u.creator_id=(select auth.uid()))
  and exists(select 1 from public.works w where w.id=work_id and w.creator_id=(select auth.uid()) and w.status='published')
 );
drop policy if exists velora_universe_works_creator_update on public.velora_universe_works;
create policy velora_universe_works_creator_update on public.velora_universe_works
 for update to authenticated using(
  exists(select 1 from public.velora_universes u where u.id=universe_id and u.creator_id=(select auth.uid()))
 ) with check(
  exists(select 1 from public.velora_universes u where u.id=universe_id and u.creator_id=(select auth.uid()))
  and exists(select 1 from public.works w where w.id=work_id and w.creator_id=(select auth.uid()) and w.status='published')
 );
drop policy if exists velora_universe_works_creator_delete on public.velora_universe_works;
create policy velora_universe_works_creator_delete on public.velora_universe_works
 for delete to authenticated using(
  exists(select 1 from public.velora_universes u where u.id=universe_id and u.creator_id=(select auth.uid()))
 );
