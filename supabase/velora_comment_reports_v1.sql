-- VELORA: reports for individual reader comments
-- Safe to run more than once.
create table if not exists public.work_comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.work_comments(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','rejected')),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

create index if not exists work_comment_reports_status_created_idx
  on public.work_comment_reports(status, created_at desc);

alter table public.work_comment_reports enable row level security;

drop policy if exists work_comment_reports_insert_self on public.work_comment_reports;
create policy work_comment_reports_insert_self
  on public.work_comment_reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.work_comments c
      where c.id = comment_id
        and c.work_id = work_comment_reports.work_id
        and c.status = 'visible'
    )
  );

drop policy if exists work_comment_reports_read_own on public.work_comment_reports;
create policy work_comment_reports_read_own
  on public.work_comment_reports for select to authenticated
  using (reporter_id = auth.uid());

grant select, insert on public.work_comment_reports to authenticated;
