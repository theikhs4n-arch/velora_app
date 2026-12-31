-- VELORA PRIVILEGE EFFECTIVE CHECK — READ ONLY
-- Periksa hak efektif role anon/authenticated pada tabel public.
-- Tidak mengubah database.

select
  c.relname as table_name,
  r.rolname as role_name,
  has_table_privilege(r.rolname, c.oid, 'SELECT') as can_select,
  has_table_privilege(r.rolname, c.oid, 'INSERT') as can_insert,
  has_table_privilege(r.rolname, c.oid, 'UPDATE') as can_update,
  has_table_privilege(r.rolname, c.oid, 'DELETE') as can_delete,
  has_table_privilege(r.rolname, c.oid, 'TRUNCATE') as can_truncate,
  has_table_privilege(r.rolname, c.oid, 'TRIGGER') as can_trigger,
  has_table_privilege(r.rolname, c.oid, 'REFERENCES') as can_references
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join pg_roles r
where n.nspname = 'public'
  and c.relkind in ('r','p')
  and r.rolname in ('anon','authenticated')
order by c.relname, r.rolname;
