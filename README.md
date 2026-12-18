# KINETIQ

Aplikasi web KINETIQ menggunakan React, Vite, TypeScript, dan Supabase.

## Menjalankan lokal

1. `npm install`
2. Isi `.env.local` dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Jalankan `database/schema.sql` di Supabase SQL Editor.
4. Jalankan `database/supabase-auth-rls.sql` setelah schema utama selesai (sekali saja).
4b. Jika login gagal dengan "Profil akun ...", jalankan `database/fix-login.sql` (aman diulang): memasang trigger, mengisi akun lama, dan menambah fungsi cadangan `ensure_my_profile()`.
5. `npm run dev`

Build produksi: `npm run build`.

Autentikasi menggunakan Supabase Auth. Tabel `public.users` disinkronkan oleh trigger dari `auth.users`. Kolom `password_salt` dan `password_hash` adalah kolom kompatibilitas legacy, nullable, tidak dibaca oleh frontend, dan akses SELECT-nya dicabut untuk role API `anon`/`authenticated`. RLS wajib aktif untuk membatasi akses data per pengguna/pelatih/admin.

Akun admin pertama dibuat melalui Supabase Auth, lalu role-nya ditetapkan secara manual oleh pemilik proyek melalui SQL Editor (jangan menerima role admin dari formulir publik).

Untuk menjadikan akun sebagai admin, daftarkan akun lewat aplikasi terlebih dahulu, lalu jalankan perintah berikut di SQL Editor dengan alamat email admin yang benar:

```sql
update public.users set role = 'admin' where email = 'admin@domain-anda.com';
```

## Deploy di Vercel

- Environment Variables: `VITE_SUPABASE_URL` (tepat satu kali, tanpa `/rest/v1`) dan `VITE_SUPABASE_PUBLISHABLE_KEY`. Redeploy setelah mengubahnya.
- Supabase → Authentication → URL Configuration: **Site URL** `https://kinetiq-lac.vercel.app` (tanpa wildcard) dan tambahkan `https://kinetiq-lac.vercel.app/**` di Redirect URLs.

## Urutan SQL di Supabase (SQL Editor, semuanya aman diulang kecuali schema.sql)

1. `database/schema.sql` (sekali, saat database masih kosong)
2. `database/supabase-auth-rls.sql` (RLS + trigger sinkronisasi Auth)
3. `database/fix-login.sql` (menambal akun lama + fungsi cadangan profil)
4. `database/flow-athletes.sql` (tambah atlet, check-in harian, adaptasi sesi)
5. `database/performance-tests.sql` (tabel hasil Tes Performa + RLS)
6. `database/support-desk.sql` (Pusat Bantuan: penugasan admin, izin chat, realtime)
7. `database/multi-coach-feedback.sql` (pilih atlet dari daftar akun, atlet multi-pelatih, tab Feedback). Jalankan ulang file ini setiap kali file 2, 4, atau 5 dijalankan ulang, karena file ini mengganti sebagian policy di sana.

## Alur aplikasi

- **Pelatih**: Dashboard Pelatih → *Tambah Atlet* → tab *Pilih dari Akun*: cari & centang satu atau banyak akun atlet yang sudah terdaftar (tidak perlu mengetik data atlet) → atlet menerima permintaan → *Rencana* → pilih atlet → *Tambah Sesi*. Tab *Input Manual* tetap tersedia untuk atlet tanpa akun.
- **Multi-pelatih**: satu atlet boleh dilatih beberapa pelatih (tabel `athlete_coaches`). Pelatih baru bisa melihat data atlet setelah atlet menekan *Terima* di menu *Feedback*. Atlet bisa menolak atau *Berhenti dilatih*; pelatih yang mengeluarkan atlet hanya memutus hubungannya sendiri, data atlet berakun tetap tersimpan.
- **Feedback** (menu *Feedback*, untuk Pelatih & Atlet): percakapan feedback per pasangan atlet-pelatih dengan kategori (Umum, Latihan, Teknik, Pemulihan, Mental, Nutrisi), penilaian bintang opsional, dan tautan ke sesi minggu ini. Ada penanda belum dibaca, realtime + polling 10 detik.
- **Atlet**: daftar dengan role Atlet → pelatih memilih akunnya → terima di *Feedback* → *Rencana*: check-in harian (kesiapan, HRV, detak istirahat, DOMS) → saran adaptasi muncul pada sesi intensitas tinggi bila kesiapan/ACWR kurang ideal.
- **Tes Performa** (menu *Tes*, untuk Pelatih & Atlet): katalog 101 tes dari buku *101 Performance Evaluation Tests* (Brian Mackenzie). 23 tes populer punya kalkulator otomatis (VO2max Cooper/Beep Test/Rockport, Harvard Step, RAST, Illinois, Sit & Reach, BMI, Sergeant Jump, Press-up, dll.) lengkap dengan penilaian norma dari buku; tes lain bisa dicatat manual. Hasil tersimpan per atlet beserta riwayat dan grafik tren.
- **Pusat Bantuan**: pengguna membuat tiket dan chat dengan admin; admin membalas, mengubah status/prioritas, dan menugaskan tiket di Service Desk. Chat diperbarui otomatis (realtime + polling 5 detik). Status otomatis: admin membalas → *Menunggu Pengguna*, pengguna membalas → *Diproses*. Tiket ditutup setelah pelapor memberi penilaian.
- Semua angka (total atlet, rata-rata tim, atlet berisiko, ACWR, DOMS) dihitung dari database, bukan data contoh.
- ACWR = beban 7 hari terakhir dibanding rata-rata beban mingguan 28 hari (beban = durasi x faktor intensitas).
