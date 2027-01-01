-- VELORA: grant the first event administrator to one exact Google-login email.
-- Execute only from the Supabase SQL Editor as project owner.
-- Never put this privilege change in client-side JavaScript or user_metadata.

do $$
declare
 target_email text := lower(trim('theikhs4n@gmail.com'));
 affected integer;
begin
 if target_email = '' then
  raise exception 'The admin email cannot be empty.';
 end if;

 update auth.users
 set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role','admin')
 where lower(email) = target_email;

 get diagnostics affected = row_count;
 if affected <> 1 then
  raise exception 'Expected to update exactly one account for %, updated % rows. Check the email.', target_email, affected;
 end if;
end;
$$;
