-- VELORA monetization preflight audit
-- READ ONLY: safe catalog inspection; does not create, alter, grant, revoke or delete.
-- Run in Supabase SQL Editor and review all result sets before designing migrations.

-- 1) Relevant application tables and columns.
select table_schema, table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles','creator_profiles','works','work_chapters','comic_pages',
    'video_episodes','work_likes','creator_follows','work_comments',
    'reading_progress','user_library','content_reports','notifications',
    'orders','order_items','payments','payment_attempts','wallets',
    'wallet_accounts','ledger_transactions','ledger_entries',
    'creator_earnings','payout_methods','payout_requests','payout_attempts',
    'entitlements','memberships','membership_subscriptions',
    'creator_reward_campaigns','reader_points_ledger'
  )
order by table_name, ordinal_position;

-- 2) Primary keys, unique constraints, foreign keys and checks.
select ns.nspname as schema_name, tbl.relname as table_name,
       con.conname as constraint_name, con.contype as constraint_type,
       pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class tbl on tbl.oid = con.conrelid
join pg_namespace ns on ns.oid = tbl.relnamespace
where ns.nspname = 'public'
  and tbl.relname in (
    'works','work_chapters','video_episodes','orders','order_items',
    'payment_attempts','wallet_accounts','ledger_transactions','ledger_entries',
    'entitlements','payout_requests','payout_attempts'
  )
order by tbl.relname, con.contype, con.conname;

-- 3) RLS enabled/forced flags.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p')
order by c.relname;

-- 4) Policies: roles, commands, USING and WITH CHECK.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 5) Table and sequence grants (review unexpected anon/authenticated writes).
select table_schema, table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
order by table_name, grantee, privilege_type;

select object_schema as sequence_schema, object_name as sequence_name, grantee, privilege_type
from information_schema.role_usage_grants
where object_type = 'SEQUENCE' and object_schema = 'public'
order by object_name, grantee, privilege_type;

-- 6) Triggers on public tables.
select event_object_table as table_name, trigger_name, action_timing,
       event_manipulation, action_statement
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;

-- 7) Public functions and security-definer/search_path posture.
select n.nspname as schema_name, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       pg_get_userbyid(p.proowner) as owner,
       pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind in ('f','p')
order by p.proname;

-- 8) Storage buckets and policies, if Supabase Storage is enabled.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage'
order by tablename, policyname;

-- 9) Migration history, if the standard Supabase migration schema exists.
select table_schema, table_name
from information_schema.tables
where table_schema = 'supabase_migrations'
order by table_name;

-- 10) Roles commonly relevant to Supabase grants (names only, no secrets).
select rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin
from pg_roles
where rolname in ('anon','authenticated','service_role','authenticator','postgres')
order by rolname;
