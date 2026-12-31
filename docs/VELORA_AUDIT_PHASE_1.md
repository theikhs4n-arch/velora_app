# VELORA — Audit Tahap 1: Fondasi Aplikasi

Tanggal pemeriksaan: 31 Desember 2026  
Repositori: `theikhs4n-arch/velora_app`  
Cakupan: pemeriksaan statis source code, struktur deployment, SQL yang tersimpan di repositori, dan ringkasan preflight Supabase historis.  
Status: **audit repositori selesai untuk tahap awal; audit database live dan uji perangkat masih menunggu data/akses.**

## Ringkasan

VELORA sudah memiliki fondasi produk yang cukup luas: beranda, kategori novel/komik/video, pencarian, rekomendasi, koleksi, profil, Creator Studio, penerbitan langsung, reader novel/komik, interaksi sosial, notifikasi, tema, dan PWA.

Namun, belum layak menyebutnya siap produksi. Risiko paling penting saat ini adalah konsistensi penyimpanan karya kreator, ketepatan kebijakan akses bab/episode, serta perbedaan antara SQL repo dan kondisi database live yang belum diverifikasi.

Tidak ada perubahan kode aplikasi atau database yang dilakukan dalam audit ini. Dokumen ini hanya mencatat temuan dan rencana perbaikan.

## Temuan prioritas

### P1 — Risiko kehilangan halaman komik saat proses pembaruan

File: `app.js`, fungsi `persistComicPages()` dan `persistCreatorWork()`.

Alur saat ini mengunggah file halaman, menghapus seluruh baris lama pada `comic_pages`, lalu memasukkan baris pengganti. Jika penghapusan berhasil tetapi insert gagal, karya dapat kehilangan seluruh metadata halaman komik. File yang sudah terunggah sebelum proses gagal juga dapat tertinggal sebagai objek Storage tanpa referensi.

Penyimpanan baris karya, bab, dan halaman juga dilakukan dalam beberapa request terpisah dari browser. Jika request lanjutan gagal setelah baris `works` berhasil dibuat atau diubah, status karya dapat tidak selaras dengan isi bab/halamannya.

Rekomendasi: rancang proses simpan bertahap yang aman terhadap kegagalan, gunakan staging/versi halaman dan satu operasi server-side untuk mengaktifkan versi baru; jangan menghapus versi lama sebelum versi baru tervalidasi.

### P1 — Kebijakan baca bab dan episode tidak memeriksa status baris anak

File: `supabase/velora_core_schema.sql`, policy `chapters_read_published_or_owner` dan `episodes_read_published_or_owner`.

Kedua policy hanya memeriksa apakah karya induk berstatus `published` atau pengguna adalah pemilik/admin. Policy tidak mensyaratkan `work_chapters.status = 'published'` atau `video_episodes.status = 'published'`. Akibatnya, bila ada bab/episode berstatus draft di bawah karya induk yang sudah terbit, akses langsung melalui API dapat mengungkap baris draft tersebut kepada pembaca publik.

Reader novel saat ini memfilter bab berstatus published di query klien. Filter UI bukan pengganti pembatasan RLS di database. Kondisi live harus diverifikasi sebelum menyiapkan perbaikan.

Rekomendasi: policy publik harus membatasi status baris anak yang boleh dibaca; pemilik tetap dapat membaca seluruh konten miliknya. Terapkan hanya setelah memeriksa policy live dan menguji akun anon, pemilik, serta akun lain.

### P1 — Snapshot privilege Supabase sebelumnya memuat grant berisiko tinggi

Dokumen historis: `docs/VELORA_LIVE_SUPABASE_PREFLIGHT_FINDINGS.md`, audit 29 Desember 2026.

Snapshot tersebut melaporkan privilege `TRUNCATE`, `TRIGGER`, dan `REFERENCES` untuk role `anon` dan `authenticated` pada 20 tabel public. RLS tidak melindungi operasi TRUNCATE. Ini adalah temuan berisiko tinggi **jika masih berlaku**, tetapi snapshot itu bukan bukti kondisi live pada 31 Desember.

Rekomendasi: jalankan ulang audit SQL read-only yang tersedia di `supabase/velora_monetization_preflight_audit_single_result.sql`. Verifikasi effective grants, default privileges, policy, trigger, fungsi SECURITY DEFINER, dan Storage policies. Jangan menjalankan REVOKE massal sebelum memetakan operasi aplikasi dan privilege yang benar-benar dibutuhkan.

### P1 — Kondisi database live dan urutan migrasi belum menjadi satu sumber kebenaran

Repositori memiliki beberapa skrip yang saling memperbarui policy dengan nama yang sama, termasuk `velora_core_schema.sql`, `creator_direct_publish.sql`, `velora_audit_repair_v1.sql`, `velora_comic_pages_v76.sql`, dan `velora_instant_comic_publish_v80.sql`.

Sebagian skrip mengganti definisi policy yang sebelumnya dibuat skrip lain. Contohnya, definisi `works_update_owner` pada skrip perbaikan audit berbeda dari definisi pada skrip direct-publish dalam hal cakupan admin. Urutan eksekusi memengaruhi hasil akhir. Metadata audit historis juga menunjukkan dua model konten yang hidup berdampingan: tabel legacy seperti `stories`/`episodes` dan model aktif `works`/`work_chapters`/`video_episodes`.

Rekomendasi: bandingkan kondisi live dengan seluruh migration SQL, tetapkan satu urutan migrasi yang dapat diulang, lalu dokumentasikan tabel dan policy kanonis. Jangan menghapus tabel atau data legacy sebelum semua pemanggil aplikasi dipetakan.

## Temuan prioritas menengah

### P2 — Cache Service Worker mem-prache stylesheet dengan versi yang berbeda

File: `index.html` dan `sw.js`.

Halaman meminta `styles.css?v=106`, sedangkan daftar app-shell Service Worker masih menyimpan `styles.css?v=12`. Karena query string menjadi bagian URL cache, keduanya adalah key berbeda. Pada instalasi/offline awal, stylesheet utama yang benar belum tentu tersedia di cache.

Rekomendasi: samakan URL precache dengan referensi aktual di HTML dan tambahkan pemeriksaan cache terhadap setiap aset shell.

### P2 — Penghapusan bab di editor tidak menghapus bab di database

File: `app.js`, fungsi `persistCreatorWork()`.

Editor menyediakan kontrol untuk menghapus bab dari daftar yang sedang diedit. Penyimpanan hanya melakukan upsert atas bab yang masih ada dan secara eksplisit tidak menghapus bab yang dihilangkan dari editor. Akibatnya, bab yang dihapus dari editor dapat tetap tersimpan dan muncul kembali saat karya dimuat ulang.

Rekomendasi: sediakan operasi penghapusan eksplisit dengan konfirmasi, validasi kepemilikan, dan kebijakan penghapusan yang aman; jangan menyamakan “tidak ada di form” dengan perintah hapus tanpa konfirmasi.

### P2 — Fitur Video belum memiliki alur unggah, episode, dan pemutaran

Kategori Video dan tipe karya video tampil di UI serta tersedia di skema database. Namun, kode klien saat ini tidak memiliki operasi insert ke `video_episodes` atau unggah ke bucket video. Penerbitan karya video secara eksplisit ditolak oleh `persistCreatorWork()` karena alur upload dan player belum selesai.

Rekomendasi: pertahankan menu/kategorinya, tetapi jangan menampilkan alur seolah-olah video sudah dapat diterbitkan. Implementasi video perlu storage privat/terkontrol, proses upload server-side, pemrosesan, playback, dan kebijakan akses sebelum dibuka.

### P2 — Perhitungan ranking membaca seluruh baris suka tanpa pagination

File: `app.js`, fungsi `loadPopularity()`.

Query mengambil seluruh baris `work_likes` untuk karya yang dimuat, tanpa agregasi server-side atau pagination. Bila jumlah baris melampaui batas maksimum respons PostgREST, hitungan suka dan urutan ranking dapat menjadi lebih rendah dari angka sebenarnya.

Rekomendasi: pindahkan agregasi ke query/RPC yang menghitung per karya, atau gunakan pagination dengan penanganan error yang eksplisit.

### P2 — Statistik “Catatan baca” bukan jumlah pembaca unik atau penyelesaian bab

File: `app.js`, fungsi `refreshMetrics()`.

Metrik tersebut menghitung baris `reading_progress` untuk karya kreator. Karena tabel memakai primary key `(user_id, work_id)`, angka itu merepresentasikan catatan progres per akun-karya, bukan total tayangan, pembaca unik lintas periode, atau tingkat penyelesaian. Jangan gunakan angka ini sebagai klaim views/reads.

Rekomendasi: beri label yang akurat dan instrumentasikan event pembacaan/penyelesaian bila kelak memerlukan analytics yang lebih lengkap.

## Risiko pemeliharaan dan kualitas

### P2 — Ada dua salinan aplikasi dengan usia dan isi berbeda

Workflow `.github/workflows/deploy.yml` mengunggah root repositori (`path: .`) ke GitHub Pages. Karena itu, aplikasi aktif berasal dari `index.html`, `app.js`, dan stylesheet di root. Folder `public/` berisi salinan aplikasi yang jauh lebih lama dan tidak menjadi entry point deployment saat ini.

Rekomendasi: dokumentasikan bahwa root adalah sumber aktif. Konsolidasikan atau tandai folder `public/` sebagai arsip setelah dipastikan tidak ada workflow lain yang menggunakannya; jangan menghapusnya sebelum pemeriksaan referensi selesai.

### P2 — Tidak ditemukan workflow pengujian otomatis

Workflow yang ditemukan hanya melakukan deploy ke GitHub Pages. Belum ada tahap otomatis untuk JavaScript lint/syntax, pemeriksaan tautan aset, unit test, uji kontrak Supabase, atau smoke test alur pembaca/kreator.

Rekomendasi: tambahkan pipeline validasi sebelum deploy, dimulai dari pemeriksaan sintaks, keberadaan aset, konsistensi cache-busting, dan pengujian fungsi inti.

### P3 — Penggantian foto/sampul dapat meninggalkan objek Storage lama

Alur upload membuat path baru untuk foto profil dan sampul. Tidak terlihat proses penghapusan objek lama setelah referensi baru berhasil disimpan. Ini dapat menambah penggunaan Storage secara bertahap.

Rekomendasi: hapus objek lama hanya setelah URL baru tersimpan dan terverifikasi, dengan pemeriksaan bahwa path benar-benar milik pengguna.

## Hal yang sudah terkonfirmasi tersedia di kode

- Login Google melalui Supabase Auth; sesi disimpan dengan PKCE.
- Mode tamu tetap dapat menjelajah.
- Tema VELORA dan 13 pilihan palet.
- Beranda dan kategori novel/komik/video/ranking.
- Pencarian dan filter genre.
- Koleksi pengguna dan rekomendasi berbasis sinyal baca/simpan/follow.
- Reader novel dengan daftar bab, pengaturan teks, tema baca, dan penyimpanan progres.
- Reader komik vertikal.
- Creator Studio dengan karya, profil kreator, draf, publikasi langsung, dan statistik dasar.
- Like, komentar, follow, laporan konten, serta notifikasi.
- PWA dan Service Worker.

Keberadaan kode tidak membuktikan bahwa seluruh integrasi sudah aktif di Supabase atau berhasil pada perangkat pengguna.

## Batasan audit ini

- Source code dan SQL repositori diperiksa secara statis.
- Workflow deploy terakhir yang diperiksa berstatus sukses untuk commit pemulihan beranda. Itu bukan bukti bahwa semua alur aplikasi lolos pengujian.
- Tidak ada akses langsung ke database live, log runtime, akun Google OAuth, Storage live, atau perangkat Android dalam sesi audit ini.
- Snapshot privilege Supabase yang tersedia bertanggal 29 Desember 2026 dan harus diperbarui.
- Tidak ada perubahan database, policy, atau source aplikasi yang dilakukan selama audit ini.

## Urutan perbaikan yang disarankan

1. Verifikasi privilege dan policy Supabase live menggunakan audit read-only.
2. Perbaiki kebijakan akses bab/episode setelah mencocokkan kondisi live.
3. Amankan penyimpanan karya dan halaman komik dari partial failure.
4. Perbaiki sinkronisasi hapus bab antara editor dan database.
5. Samakan cache Service Worker dan tambahkan tes otomatis.
6. Tetapkan status implementasi Video secara jujur dan rencanakan alur lengkap.
7. Uji login, reader, koleksi, Creator Studio, dan notifikasi pada perangkat Android nyata.
