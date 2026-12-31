-- VELORA PRIVILEGE SOURCE CHECK — READ ONLY
-- Memeriksa pemilik tabel, grant berisiko aktual, grantor, ACL tabel,
-- dan default privileges. Tidak mengubah database.

with table_info as (
  select c.oid, n.nspname as schema_name, c.relname as table_name,
         pg_get_userbyid(c.relowner) as table_owner,
         c.relacl
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p','v','m','f')
),
table_acl as (
  select t.schema_name, t.table_name, t.table_owner,
         coalesce(grantee.rolname, 'PUBLIC') as grantee,
         grantor.rolname as grantor,
         x.privilege_type, x.is_grantable
  from table_info t
  cross join lateral aclexplode(coalesce(t.relacl, acldefault('r', t.oid::regclass::oid))) x
  left join pg_roles grantee on grantee.oid = x.grantee
  left join pg_roles grantor on grantor.oid = x.grantor
)
select
  'TABLE_ACL' as record_type,
  schema_name,
  table_name as object_name,
  table_owner as owner_name,
  grantee,
  grantor,
  privilege_type,
  is_grantable
from table_acl
where grantee in ('anon','authenticated','PUBLIC')
  and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')
union all
select
  'DEFAULT_ACL' as record_type,
  n.nspname as schema_name,
  coalesce(d.defaclobjtype::text, '?') as object_name,
  pg_get_userbyid(d.defaclrole) as owner_name,
  coalesce(grantee.rolname, 'PUBLIC') as grantee,
  grantor.rolname as grantor,
  x.privilege_type,
  x.is_grantable
from pg_default_acl d
join pg_namespace n on n.oid = d.defaclnamespace
cross join lateral aclexplode(d.defaclacl) x
left join pg_roles grantee on grantee.oid = x.grantee
left join pg_roles grantor on grantor.oid = x.grantor
where n.nspname = 'public'
  and coalesce(grantee.rolname, 'PUBLIC') in ('anon','authenticated','PUBLIC')
  and x.privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')
order by record_type, schema_name, object_name, grantee, privilege_type;
