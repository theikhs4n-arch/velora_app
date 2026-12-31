-- VELORA DETAIL CHECK — TABLE GRANTS / READ ONLY
-- Menjelaskan angka risky_table_grant_count tanpa mengubah database.
-- Hasil diringkas per role dan jenis privilege agar mudah dibaca.

select
  grantee,
  privilege_type,
  count(distinct table_name) as table_count,
  string_agg(distinct table_name, ', ' order by table_name) as affected_tables,
  bool_or(is_grantable = 'YES') as has_grant_option
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
  and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')
group by grantee, privilege_type
order by grantee, privilege_type;
