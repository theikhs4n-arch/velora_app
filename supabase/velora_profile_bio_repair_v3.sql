-- VELORA profile bio repair v3
-- Jalankan satu kali di Supabase SQL Editor.

alter table public.profiles
  add column if not exists bio text;

-- Minta PostgREST memuat ulang schema cache agar kolom bio langsung dikenali.
notify pgrst, 'reload schema';
