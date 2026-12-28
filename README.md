# FPL League Hub — The Warduk Super League

Dashboard analitik Fantasy Premier League (React + Vite + Vanilla CSS + Express proxy) dengan fitur **Toggle Dark Mode** dan **Checklist Peserta Kustomisasi**.

## Fitur Utama

1. **Klasemen & GW** — Per GW, Total Klasemen, Matriks KopKen, 4 KPI spotlight (KopKen Large, KopKen Reguler, Camat GW, Rata-rata Global FPL), klik baris untuk membuka Squad Viewer.
2. **Hall of Fame** — 20 penghargaan dari spreadsheet liga + Camat Tertinggi (1 GW) + Camat Abadi (1 musim) + Manager of the Month otomatis per bulan WIB, lengkap filter kategori & toggle rumus.
3. **Hadiah & Kustomisasi** — Default Rp 1.400.000 & iuran KopKen (0 / 4.000 / 8.000), edit nominal, tambah/hapus kategori kustom, toggle aktif, Reset Default, Ekspor/Impor JSON, Rekap Saldo Bersih (`localStorage`).
4. **Analisis Chip (S1 & S2)** — Jendela chip dinamis dari `bootstrap-static.chips`, pemisahan tegas 4 penghargaan chip individu vs **Chip Master**, serta matriks status pemakaian chip.
5. **Cup Bracket** — Auto-fetch Official Cup dari `league.cup_league`, proyeksi seeding `1 vs N`, dan **Custom Cup (Live!)** berbasis skor net FPL asli (auto BYE jika peserta bukan pangkat 2).
6. **Impact & Flop** — Top 3 Impactful & Top 3 Flop terkalibrasi (`1.6 + price_m * 0.28`).
7. **Dasar Hitung & Panduan Next Season** — Transparansi semua rumus & panduan reuse musim depan.
8. **Toggle Dark Mode** — Palet editorial Light (`#f3f5f3`) & Dark forest-slate (`#0b110d`), anti-FOUC, tersimpan di `localStorage`.
9. **Checklist Peserta Kustomisasi** — Panel drawer `Peserta` untuk mencentang/mengecualikan peserta dari seluruh kalkulasi (rank, KopKen, Hall of Fame, Hadiah, iuran, Chip, Cup dengan BYE otomatis, dan Impact & Flop). Mendukung pencarian, preset tersimpan per liga, serta opsi menampilkan peserta non-aktif (abu-abu).

## Menjalankan Aplikasi

```bash
npm install
npm run build
npm start
```

Server berjalan di `http://localhost:3001` (proxy API resmi FPL + static build SPA).

Mode pengembangan (2 terminal):
```bash
npm run dev:server   # Express API di :3001
npm run dev          # Vite HMR di :5173 (proxy /api -> :3001)
```

## Deploy

Aplikasi memakai single Node server (`server.mjs`) untuk menghindari CORS API resmi FPL. Konfigurasi siap pakai sudah tersedia:
- **Render**: pakai `render.yaml` (free tier, region `singapore`, healthcheck `/api/health`).
- **Railway**: pakai `railway.json` (auto build & start, healthcheck `/api/health`).
- **Docker / Cloud Run / Coolify / VPS**: pakai `Dockerfile` (multi-stage `node:22-alpine`, port dari `PORT` env).
