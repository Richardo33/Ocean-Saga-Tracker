# Ocean Saga Account Tracker

Akun tracker publik-readonly untuk menyimpan perkembangan akun Ocean Saga. Phase 3 menambahkan Roll Counter, review sebelum simpan, Roll History, dan pencatatan stok dupe secara atomik. Phase 4 menambahkan upgrade rank hero yang berurutan, validasi dupe, dan histori transaksi upgrade. Phase 5 menambahkan pencatatan build hero untuk Haki, equipment, artifact, stone, dan exclusive equipment. Phase 6 menambahkan lineup publik Main/Corrida dengan pengelolaan slot hero milik akun. Phase 7 menambahkan inventaris Devil Fruit/Pet dan endpoint publik `/api/public/account`. Phase 8 menambahkan inventaris Ship dan pilihan kapal untuk tiap lineup.

## Stack

- Next.js App Router + React + TypeScript strict
- Tailwind CSS v4 + shadcn/ui (Base UI)
- Supabase PostgreSQL + Storage
- Zod untuk validasi environment dan input
- npm

## Menjalankan lokal

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Buka http://localhost:3000. Lengkapi nilai `.env.local` dari Supabase sebelum memakai admin access atau koneksi database.

## Supabase setup

1. Buat project Supabase.
2. Salin Project URL, anon/public key, dan service-role key dari Project Settings â†’ API ke `.env.local`.
3. Buat hash bcrypt untuk password admin. Jalankan dari direktori proyek:

   ```powershell
   node -e "const bcrypt=require('bcryptjs'); process.stdin.setEncoding('utf8'); process.stdin.once('data', async p => console.log(await bcrypt.hash(p.trimEnd(), 12))); process.stdout.write('Masukkan password admin: ')"
   ```

   Masukkan password saat diminta, lalu simpan output hash ke `ADMIN_PASSWORD_HASH`. Jangan masukkan password plaintext ke file environment.
4. Buat `ADMIN_SESSION_SECRET` acak dengan panjang minimal 32 karakter. Contoh pembangkit: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
5. Jalankan migration SQL secara berurutan di Supabase SQL Editor: `202612130001_initial_schema.sql` sampai `202612140012_lineup_two_front_four_back.sql`. Migration pertama menyiapkan tabel, constraints, kebijakan RLS read-only, serta bucket publik `ocean-saga`. Migration kedua membatasi kolom progres akun yang dapat dibaca publik agar catatan tetap privat. Migration ketiga dan kelima menyiapkan transaksi roll yang atomik/idempoten dan inisialisasi akun saat roll pertama. Migration keempat menambahkan rarity SS dan stable seed ID. Migration keenam memasang RPC upgrade rank berurutan. Migration ketujuh memasang penyimpanan build lama. Migration kedelapan memasang RPC lineup tim. Migration kesembilan mengarsipkan item build lama tanpa menghapusnya, menyiapkan satu loadout per hero, empat slot equipment, dan katalog artifact. Migration kesepuluh memasang penyimpanan lineup bersama Ship secara atomik. Migration kesebelas menormalisasi 24 equipment RED ★6, menambahkan waktu pembaruan stone, dan mengizinkan semua class memakai seluruh equipment. Migration kedua belas mengubah posisi lineup menjadi dua Front dan empat Back tanpa menghapus pilihan hero yang telah tersimpan.
6. Jalankan `supabase/seed.sql` di SQL Editor untuk memasukkan dua Devil Fruit yang telah diketahui dan slot tim Main/Corrida kosong.
7. Jalankan `npm run seed:heroes` untuk meng-upsert Hero Master SS dari `src/data/ss-heroes.json`, `npm run seed:artifacts` untuk meng-upsert artifact RED (Guragon Q6) yang berstatus rilis, lalu `npm run seed:equipment` untuk meng-upsert 24 item equipment RED ★6. Seeder memakai service-role key secara lokal, tidak mengubah kepemilikan atau loadout, dan aman dijalankan ulang. Node.js 22 diperlukan untuk `--env-file`.

Seed belum memasukkan hero karena faction masing-masing belum dikonfirmasi. Seed tidak menebak level, power, Haki, equipment, atau data lain yang belum diberikan.

Bucket Storage menyimpan path dengan prefix seperti `heroes/`, `pets/`, `ships/`, `devil-fruits/`, dan `artifacts/`. Upload hero dilakukan dari server setelah memeriksa sesi admin; file dibatasi hingga 5 MB dan JPEG/PNG/WebP/AVIF, dengan pemeriksaan MIME dari isi file.

### Environment

Lihat `.env.example`. `ADMIN_PASSWORD_HASH` harus berupa bcrypt hash. `ADMIN_SESSION_SECRET` minimal 32 karakter. Service-role key hanya digunakan server dan tidak boleh diberi awalan `NEXT_PUBLIC_`.

## Perintah proyek

```bash
npm run dev
npm run lint
npm run build
npm run start

```

## Deployment ke Vercel

1. Import repository ke Vercel.
2. Tambahkan seluruh variable pada `.env.example` ke Project Settings â†’ Environment Variables. Gunakan URL/key Supabase yang sama dengan database yang sudah dimigrasikan.
3. Deploy. Cookie admin memakai atribut `Secure` saat `NODE_ENV=production` dan HTTPS Vercel.

## Batas cakupan saat ini

- Halaman publik memiliki tab faksi, pencarian, kartu koleksi, dan detail hero.
- Verifikasi password dilakukan di server dengan bcrypt; sesi ditandatangani HMAC dan disimpan sebagai HttpOnly cookie.
- Admin dapat menambah, mengubah, dan menghapus data hero; memperbarui progres kepemilikan, rank, level, power, dan dupe.
- Master roster SS tersimpan terpisah dari progres akun. `npm run seed:heroes` hanya menulis nama, faction, rarity, slug, dan seed ID.
- Admin dapat mencatat hasil roll lewat `/admin/roll`; count sementara harus direview sebelum disimpan, lalu roll event, hasil, perubahan dupe, dan transaksi dicatat dalam satu transaksi database.
- Admin dapat melakukan sequential upgrade dari `/admin/upgrades`; biaya dupe ditentukan ulang di server/database, stok tidak dapat negatif, upgrade bersamaan dikunci secara atomik, dan tiap rank change ditulis ke stock transaction history.
- Detail hero menampilkan satu loadout dengan slot head, armor, pants, shoes, satu artifact, satu stone, Haki, dan exclusive equipment. Admin mengubah build lewat editor pada detail hero; penyimpanan mengunci baris hero dan meng-upsert satu loadout secara atomik. Baris equipment lama disalin ke tabel arsip dan tidak dihapus. Equipment RED ★6 menyimpan base stats, primary bonus, class bonus, dan bonus full-set secara terpisah. Kalkulasi hanya merangkum atribut equipment; belum menerapkan formula statistik final hero. Catatan stone tidak dihitung otomatis dan memiliki timestamp pembaruan tersendiri.
- Inventaris Devil Fruit dan Pet dapat dilihat publik dan dikelola admin; progres level/rank/bintang dan gambar disimpan pada tabel inventaris yang sudah dibuat di migration awal. Foto disimpan di Supabase Storage dengan validasi MIME serta batas 5 MB.
- `GET /api/public/account` menyediakan roster hero dan progres aman untuk publik, inventaris Devil Fruit/Pet, kapal, dan lineup. Endpoint tidak menyertakan catatan akun atau kredensial dan merespons `503 account_unavailable` bila Supabase belum tersedia.
- Ship, Devil Fruit, dan Pet dikelola admin di inventaris. Ship yang tersimpan dapat dipilih pada masing-masing Main/Corrida team; penyimpanan anggota lineup dan ship dilakukan dalam satu transaksi database. Bucket Storage menggunakan prefix `ships/`.

### Public account API

`GET /api/public/account` tidak memerlukan token. Respons JSON memiliki `exportedAt`, `heroes` (data master dan progres publik), `devilFruits`, `pets`, `ships`, dan `teams` beserta anggota lineup. Cache publik maksimal 30 detik. Data tambahan hanya disertakan setelah kolomnya ditinjau untuk memastikan tidak memuat catatan privat.
