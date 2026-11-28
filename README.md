# Multibangun Smart Database v2.0

🔗 **Live URL:** https://multibangun-smart-database.vercel.app/

Database produk geosintetik PT. Multibangun Rekatama Patria dengan arsitektur modern **Vite + React + TypeScript + Tailwind CSS** dan **Vercel Serverless API** yang aman.

## Fitur Utama

- 🔒 **Autentikasi Server-Side & RBAC** — Login melalui `POST /api/auth/login` ke Google Apps Script dengan *signed `HttpOnly` cookie session*, pemisahan hak akses **Admin** vs **User**, dan nol kredensial rahasia di sisi client.
- 🔍 **Smart Fuzzy Search (`Ctrl+K`)** — Pencarian toleran typo (misal `geogrit` → `Geogrid`, `triaks` → `TriAx`), highlight kata kunci otomatis, riwayat pencarian, serta filter **Kategori**, **Subkategori**, **Tipe Dokumen**, **Produk Unggulan**, dan **Pengurutan**.
- 👁️ **In-App PDF Preview Modal** — Pratinjau brosur/spesifikasi langsung di dalam aplikasi (Google Drive, Cloud Storage, dan server internal) tanpa membuka banyak tab.
- 💼 **Paket Kirim Klien (WhatsApp Builder)** — Kumpulkan beberapa dokumen lintas produk ke dalam keranjang kirim, lalu kirim sebagai pesan WhatsApp rapi atau salin ke clipboard dalam satu klik.
- 📋 **Product Detail Drawer & Favorit** — Panel detail lengkap (deskripsi penuh, tag interaktif, dokumen dikelompokkan per tipe berkas) serta bookmark **Produk Favorit** untuk akses cepat di lapangan.
- ✨ **Asisten Teknis Geosintetik (Smart Recommender)** — Konsultasi berbasis studi kasus proyek (*tanah lunak CBR < 2%*, *MSE Wall*, *kolam limbah HDPE*, *overlay aspal*, *kontrol erosi*, *InSAR*) dengan rekomendasi produk & dokumen langsung dari database (berfungsi otomatis tanpa API key, serta mendukung pengayaan opsional via `GEMINI_API_KEY`).
- 📈 **Dashboard Analitik & Audit Log (Admin)** — Memantau dokumen paling populer, pencarian tanpa hasil (*content gap*), jumlah paket WA terkirim, dan riwayat aktivitas perubahan database oleh admin.
- 📱 **PWA & Mode Offline** — Dapat di-*install* ke perangkat HP/desktop dengan *service worker* dan *cache* katalog offline otomatis saat sinyal proyek lemah.
- 📊 **3 Mode Tampilan** — List Terindeks, Per Kategori (Accordion), dan Card Grid dengan sinkronisasi warna/badge dinamis.
- ☁️ **Dual Backend Storage** — Mendukung mode **GitHub API (server-side)** maupun **Supabase PostgreSQL + Cloud Storage** (upload file hingga 50 MB+ via *Signed URL* tanpa delay redeploy Vercel).
- 🌓 **Dark Mode & Loading Skeleton** — Responsif untuk desktop dan perangkat lapangan.

## Struktur Proyek

```text
├── api/                    # Vercel Serverless Functions (Auth, DB, Storage, Admin CRUD)
├── src/                    # Frontend React + TypeScript + Tailwind CSS
├── supabase/schema.sql     # Skema PostgreSQL & Storage Bucket (opsional)
├── scripts/                # Utilitas migrasi data.json -> Supabase
├── Code.gs                 # Google Apps Script v2 (POST-only + SHA-256 salted hashing)
└── data.json               # Sumber data katalog default
```

## Pengaturan Environment Variables (Wajib di Vercel)

Salin `.env.example` menjadi `.env.local` untuk pengembangan lokal, dan konfigurasi variabel berikut di **Vercel → Project Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
|---|---|---|
| `AUTH_SECRET` | Ya | String acak min. 32 karakter untuk menandatangani cookie sesi (`HttpOnly`). |
| `GAS_WEBAPP_URL` | Ya | URL deployment Web App Google Apps Script (`Code.gs`). |
| `GITHUB_TOKEN` | Ya (mode GitHub) | Fine-grained PAT dengan izin `Contents: Read & Write` khusus repo ini. |
| `SUPABASE_URL` | Opsional | Aktifkan untuk migrasi otomatis ke PostgreSQL + Cloud Storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | Opsional | Service role key Supabase (hanya diakses di server). |
| `VITE_SALES_WHATSAPP` | Opsional | Nomor WhatsApp resmi Sales Engineer (contoh: `6281234567890`). |

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Untuk pengujian cepat tanpa GAS di lokal saja, set `DEV_BYPASS_LOGIN=true` di `.env.local` (otomatis nonaktif di Vercel/Production).

## Upgrade ke Supabase (Opsional — Rekomendasi untuk File >4 MB)

1. Buat proyek gratis di [Supabase](https://supabase.com/).
2. Jalankan isi `supabase/schema.sql` di **SQL Editor**.
3. Migrasi katalog saat ini:
   ```bash
   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run migrate:supabase
   ```
4. Tambahkan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` ke Vercel Environment Variables, lalu redeploy.

## License

© PT. Multibangun Rekatama Patria
