-- VELORA: perbaikan kolom updated_at pada profil anggota
-- Jalankan sekali di Supabase SQL Editor.

alter table public.profiles
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.velora_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;

create trigger profiles_touch_updated_at
before update on public.profiles
for each row
execute function public.velora_touch_updated_at();
