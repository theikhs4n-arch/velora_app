-- VELORA MONETIZATION: ONE-RESULT PREFLIGHT AUDIT
-- Read-only. Returns ONE row with a JSON document so the full audit can be exported once.
-- Run in Supabase SQL Editor. Do not share secrets, access tokens, or personal identity data.
with
app_columns as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.table_name, x.ordinal_position),'[]'::jsonb) v
  from (
    select table_name,column_name,data_type,is_nullable,column_default,ordinal_position
    from information_schema.columns
    where table_schema='public'
    order by table_name,ordinal_position
  ) x
),
constraints_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.table_name,x.constraint_name),'[]'::jsonb) v
  from (
    select t.relname table_name,c.conname constraint_name,c.contype constraint_type,
           pg_get_constraintdef(c.oid) definition
    from pg_constraint c
    join pg_class t on t.oid=c.conrelid
    join pg_namespace n on n.oid=t.relnamespace
    where n.nspname='public'
  ) x
),
indexes_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.tablename,x.indexname),'[]'::jsonb) v
  from (
    select tablename,indexname,indexdef from pg_indexes where schemaname='public'
  ) x
),
rls_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.table_name),'[]'::jsonb) v
  from (
    select c.relname table_name,c.relrowsecurity rls_enabled,c.relforcerowsecurity rls_forced
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p')
  ) x
),
policies_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.schemaname,x.tablename,x.policyname),'[]'::jsonb) v
  from (
    select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
    from pg_policies where schemaname in ('public','storage')
  ) x
),
table_grants as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.table_name,x.grantee,x.privilege_type),'[]'::jsonb) v
  from (
    select table_name,grantee,privilege_type
    from information_schema.role_table_grants where table_schema='public'
  ) x
),
sequence_grants as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.object_name,x.grantee),'[]'::jsonb) v
  from (
    select object_name,grantee,privilege_type
    from information_schema.role_usage_grants
    where object_type='SEQUENCE' and object_schema='public'
  ) x
),
triggers_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.event_object_table,x.trigger_name),'[]'::jsonb) v
  from (
    select event_object_table table_name,trigger_name,action_timing,event_manipulation,action_statement
    from information_schema.triggers where trigger_schema='public'
  ) x
),
functions_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.function_name,x.arguments),'[]'::jsonb) v
  from (
    select p.proname function_name,pg_get_function_identity_arguments(p.oid) arguments,
           p.prosecdef security_definer,p.proconfig function_settings,
           pg_get_userbyid(p.proowner) owner,pg_get_functiondef(p.oid) definition
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind in ('f','p')
  ) x
),
storage_buckets as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) v
  from (
    select id,name,public,file_size_limit,allowed_mime_types
    from storage.buckets
  ) x
),
migration_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.table_name),'[]'::jsonb) v
  from (
    select table_name from information_schema.tables
    where table_schema='supabase_migrations'
  ) x
),
role_data as (
  select coalesce(jsonb_agg(to_jsonb(x) order by x.rolname),'[]'::jsonb) v
  from (
    select rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin
    from pg_roles
    where rolname in ('anon','authenticated','authenticator','service_role','postgres')
  ) x
)
select jsonb_pretty(jsonb_build_object(
  'audit_name','VELORA monetization preflight',
  'generated_at',now(),
  'note','Read-only catalog metadata. Function definitions and policies are included; review before sharing publicly.',
  'public_columns',(select v from app_columns),
  'public_constraints',(select v from constraints_data),
  'public_indexes',(select v from indexes_data),
  'public_rls',(select v from rls_data),
  'public_and_storage_policies',(select v from policies_data),
  'public_table_grants',(select v from table_grants),
  'public_sequence_grants',(select v from sequence_grants),
  'public_triggers',(select v from triggers_data),
  'public_functions',(select v from functions_data),
  'storage_buckets',(select v from storage_buckets),
  'migration_schema_tables',(select v from migration_data),
  'relevant_roles',(select v from role_data)
)) as velora_audit_json;
