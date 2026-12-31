-- VELORA QUICK CHECK — READ ONLY
-- Hasil sengaja dibuat singkat. Tidak mengubah database.
select
  (select count(*)
   from information_schema.role_table_grants
   where table_schema='public'
     and grantee in ('anon','authenticated')
     and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')
  ) as risky_table_grant_count,
  (select count(*)
   from pg_policies
   where schemaname='public'
     and tablename in ('work_chapters','video_episodes')
     and cmd='SELECT'
     and (
       coalesce(qual,'') not ilike '%status%'
       or coalesce(qual,'') not ilike '%published%'
     )
  ) as child_select_policy_review_count,
  (select count(*)
   from pg_proc p
   join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.prosecdef
  ) as security_definer_function_count;
