# Agent Handoff — FPL League Hub (`fpl-warduk`)

## Status Terbaru
Seluruh 7 tab + Squad Viewer modal dari blueprint telah selesai dibangun ulang, ditambah 2 fitur yang sebelumnya kurang:
1. **Toggle Dark Mode** (`src/index.css` token `[data-theme="dark"]`, anti-FOUC di `index.html`, tombol switch di `src/components/Header.jsx`, persistensi `localStorage`).
2. **Checklist Peserta Secara Kustomisasi** (`src/components/ParticipantDrawer.jsx`, tombol `Peserta X/Y` di header, penyimpanan per `leagueId` di `localStorage`, preset kustom, opsi tampilkan peserta non-aktif abu-abu). Semua perhitungan di `src/utils/analytics.js` otomatis recalculates dari `activeEntries`.

## Arsitektur
- `server.mjs`: Express single-server proxy ke `fantasy.premierleague.com/api` dengan TTL cache (bootstrap 10m, standings 2m, history 3m, finished GW 24h, active GW 60s), stale fallback, concurrency limit 6, dan `POST /api/cache/clear`.
- `src/utils/analytics.js`: Pure analytics engine untuk Per GW, Total, Matriks KopKen, Hall of Fame (22 awards + MotM WIB), Chip S1/S2 (4 individu vs Chip Master), Cup Projection & Custom Cup Live (auto BYE), Prize Net Balance, dan Impact & Flop terkalibrasi (`1.6 + price_m * 0.28`).
- `src/components/`: `Header`, `ParticipantDrawer`, `SquadModal`, `JerseySvg`, `ClubBadge`, dan 7 tab (`TabStandings`, `TabHallOfFame`, `TabPrizes`, `TabChips`, `TabCup`, `TabImpact`, `TabGuide`).

## Gotchas
- Jangan gunakan `/leagues-classic/{id}/cup/` (404). Selalu baca `league.cup_league` → `/leagues-h2h-matches/league/{cupId}/?page=N`.
- `lastRank` selalu dinamis = `totalActiveTeamsInGw` (bukan hardcode `8`).
- Jendela S1/S2 chip dibaca dinamis dari `bootstrap-static.chips`.
- Formula Flop Index: `ExpectedPerStart = 1.6 + price_m * 0.28`, minimal 2× start jika >= 4 GW, dan kecualikan Top 3 Impact.
