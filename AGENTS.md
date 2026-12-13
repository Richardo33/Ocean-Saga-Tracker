# Panduan Agen

## Ringkasan

Ocean Saga Account Tracker adalah aplikasi Next.js App Router dengan TypeScript strict, Tailwind CSS v4, shadcn/ui Base UI, Supabase PostgreSQL/Storage, dan Zod. Fitur dikerjakan bertahap sesuai fase brief; backend Supabase harus tersedia untuk admin auth dan data.

## Arsitektur dan lokasi penting

- `src/app/`: route, layout, halaman publik, dan Server Actions routing
- `src/features/`: fitur per domain; saat ini `auth/` dan `heroes/`
- `src/components/`: komponen UI lintas fitur
- `src/lib/env.ts`: validasi environment runtime server
- `src/lib/supabase/clients.ts`: klien publik dan service-role yang server-only
- `src/lib/validation/`: skema Zod
- `src/types/domain.ts`: tipe domain
- `supabase/migrations/`: skema database dan kebijakan RLS
- `supabase/seed.sql`: data awal yang diketahui
- `.project-local/`: sumber, catatan kerja, dan data tes lokal (di-ignore Git)

## Perintah

- `npm run dev`: server pengembangan
- `npm run lint`: ESLint
- `npm run test:loadout`: tes invariants validasi dan loadout
- `npm run build`: build produksi
- `npm run start`: server produksi

## Aturan implementasi

- Gunakan Server Components secara default; Client Components untuk interaksi UI.
- Semua input eksternal divalidasi dengan Zod di server. Jangan mempercayai validasi frontend.
- Verifikasi password dan otorisasi admin hanya di server. Untuk setiap mutation baru, wajib memeriksa `hasAdminSession()` sebelum memakai service-role client.
- Klien Supabase service-role dan secret hanya boleh diimpor dari modul server-only; jangan kirim key tersebut ke browser.
- Terapkan parameterized query melalui Supabase client; jangan membangun SQL dari input.
- Kebijakan RLS migration memberi akses SELECT publik dan tidak memberi mutation langsung kepada `anon`/`authenticated`.
- Gambar disimpan di Supabase Storage bucket `ocean-saga`; database hanya menyimpan URL/path. Terima file gambar sesuai MIME type dan batas ukuran bucket.
- Catat data tes fiktif di `.project-local/TEST_DATA.md`; jangan gunakan credential atau data akun nyata.
- Jangan mengisi informasi akun yang tidak disediakan pengguna dengan tebakan.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
