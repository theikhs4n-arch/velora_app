-- VELORA SECURITY AUDIT — COMPACT / READ ONLY
-- Jalankan di Supabase SQL Editor. Tidak mengubah database.
-- Hanya merangkum privilege berisiko, policy konten, fungsi SECURITY DEFINER, dan bucket.

with
high_risk as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', table_name, 'grantee', grantee, 'privilege', privilege_type
  ) order by table_name, grantee, privilege_type), '[]'::jsonb) as data
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon','authenticated')
    and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')
),
app_grants as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', table_name, 'grantee', grantee, 'privilege', privilege_type
  ) order by table_name, grantee, privilege_type), '[]'::jsonb) as data
  from information_schema.role_table_grants
  where table_schema = 'public'
    and grantee in ('anon','authenticated')
),
content_policies as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'table', tablename, 'policy', policyname, 'roles', roles,
    'command', cmd, 'using', qual, 'with_check', with_check
  ) order by tablename, policyname), '[]'::jsonb) as data
  from pg_policies
  where schemaname = 'public'
    and tablename in ('works','work_chapters','comic_pages','video_episodes')
),
security_definer_functions as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'function', p.proname,
    'arguments', pg_get_function_identity_arguments(p.oid),
    'owner', pg_get_userbyid(p.proowner),
    'search_path', p.proconfig
  ) order by p.proname), '[]'::jsonb) as data
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind in ('f','p')
    and p.prosecdef
),
buckets as (
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', name, 'public', public,
    'file_size_limit', file_size_limit,
    'allowed_mime_types', allowed_mime_types
  ) order by name), '[]'::jsonb) as data
  from storage.buckets
)
select jsonb_pretty(jsonb_build_object(
  'audit', 'VELORA compact security audit',
  'generated_at', now(),
  'high_risk_privileges', (select data from high_risk),
  'all_anon_authenticated_table_grants', (select data from app_grants),
  'content_table_policies', (select data from content_policies),
  'security_definer_functions', (select data from security_definer_functions),
  'storage_buckets', (select data from buckets)
)) as velora_security_audit;
