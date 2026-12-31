-- VELORA: fix RLS recursion when inserting comment replies
-- Run once in Supabase SQL Editor. Safe to rerun.
create or replace function public.velora_comment_parent_matches(
  p_parent_comment_id uuid,
  p_work_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.work_comments parent
    where parent.id = p_parent_comment_id
      and parent.work_id = p_work_id
      and parent.status = 'visible'
  );
$$;

revoke all on function public.velora_comment_parent_matches(uuid, uuid) from public;
grant execute on function public.velora_comment_parent_matches(uuid, uuid) to authenticated;

drop policy if exists comments_insert_visible on public.work_comments;
create policy comments_insert_visible
  on public.work_comments
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and (
      parent_comment_id is null
      or public.velora_comment_parent_matches(parent_comment_id, work_id)
    )
  );

grant insert on public.work_comments to authenticated;
