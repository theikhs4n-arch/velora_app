# VELORA — Database inti (Tahap 1)

File SQL: `supabase/velora_core_schema.sql`

## Isi
- Profil pengguna dan profil kreator.
- Karya dengan jenis novel, komik, dan video.
- Bab novel, halaman komik, episode video.
- Suka, ikuti kreator, komentar, progres membaca, dan laporan konten.
- Row Level Security (RLS) untuk membatasi akses berdasarkan pemilik karya dan status penerbitan.
- Trigger untuk membuat profil saat pengguna Google pertama kali masuk.

## Cara memasang
1. Buka dashboard Supabase proyek VELORA.
2. Buka **SQL Editor**.
3. Pilih **New query**.
4. Salin seluruh isi `supabase/velora_core_schema.sql`.
5. Jalankan sekali, lalu periksa bagian **Table Editor** untuk memastikan tabel terbentuk.

## Catatan penting
- Migrasi ini tidak menghapus tabel lama `stories` dan `library_items`.
- Karya baru dibuat sebagai `draft`. Pengguna tidak dapat menerbitkan sendiri; status publik perlu persetujuan admin.
- Jangan pernah memasukkan kunci `service_role` ke kode aplikasi.
- Unggah gambar/video memerlukan bucket Storage dan kebijakan terpisah. Jangan aktifkan sebelum batas ukuran, tipe berkas, dan aturan akses ditentukan.
- Sebelum dipakai pengguna umum, uji login, pembuatan draf, akses antar akun, dan kebijakan RLS dengan akun uji.
