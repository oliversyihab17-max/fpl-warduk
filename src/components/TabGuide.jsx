import { BookOpen, RefreshCw, Moon, Users, Calculator, Trophy } from 'lucide-react';

export default function TabGuide({ chipWindows }) {
  return (
    <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
      <div className="guide-card">
        <h3 className="card-title mb-2">
          <BookOpen size={17} className="text-emerald" />
          Transparansi Rumus &amp; Dasar Hitung
        </h3>
        <p className="text-sm text-muted" style={{ margin: 0 }}>
          Seluruh kalkulasi di FPL League Hub dihitung real-time dari data resmi Fantasy Premier League API melalui proxy Express (<code className="mono">server.mjs</code>), dengan aturan bawaan dari spreadsheet The Warduk Super League.
        </p>
      </div>

      <div className="grid-2">
        <div className="guide-card">
          <h4 className="card-title mb-2">
            <Trophy size={15} className="text-espresso" />
            1. Peringkat &amp; Iuran KopKen Mingguan
          </h4>
          <div className="formula-box">
            {`Net GW = Gross Points - Hit Cost
Urutan: Net DESC → Gross DESC → Total DESC
lastRank = totalActiveTeamsInGw (dinamis!)

Rank #1 (L - Large)   : Iuran default Rp 0
Rank #2 (R - Reguler) : Iuran default Rp 4.000
Rank #3 - terakhir    : Iuran default Rp 8.000/GW`}
          </div>
        </div>

        <div className="guide-card">
          <h4 className="card-title mb-2">
            <Calculator size={15} className="text-emerald" />
            2. Differentials &amp; Threats (EO LiveFPL) + Impact/Flop
          </h4>
          <div className="formula-box">
            {`[EO LiveFPL — Per GW & Per Musim]
Your EO %   = multiplier × 100 (0% bench, 100% start, 200% C, 300% TC)
Field EO %  = Exact EO Liga (∑ mult / N × 100) atau Global selected_by_%
ΔEO (%)     = Your EO % - Field EO %
  • ΔEO > 0%  → Differential (hijau ↑)
  • ΔEO < 0%  → Threat (merah ↓)
Dampak Poin = (ΔEO / 100) × rawPts   [Σ = Gross − Avg Liga]

[Klasik Impact & Flop]
ExpectedPerStart = 1.6 + (price_m × 0.28)
FlopIndex = ((ExpectedPerStart × starts) - rawStarterPts) + CaptainWaste`}
          </div>
        </div>

        <div className="guide-card">
          <h4 className="card-title mb-2">
            <Users size={15} className="text-gold" />
            3. Checklist Peserta Kustomisasi
          </h4>
          <p className="text-sm text-muted" style={{ marginTop: 0 }}>
            Klik tombol <strong>Peserta</strong> di header atas untuk membuka panel checklist. Kamu bisa memilih siapa saja yang ikut dihitung (berguna jika ada <em>Bench Warmer</em>, peserta non-iuran, atau saat membuka liga besar!).
          </p>
          <div className="formula-box">
            {`- Centang/uncentang peserta kapan saja
- Simpan & muat Preset Kustom per liga (localStorage)
- Semua rank, KopKen L/R/3/Last, Hall of Fame,
  Hadiah, Chip, dan Custom Cup (auto BYE) langsung dihitung ulang!`}
          </div>
        </div>

        <div className="guide-card">
          <h4 className="card-title mb-2">
            <Moon size={15} className="text-emerald" />
            4. Dark Mode &amp; Preferensi Tampilan
          </h4>
          <p className="text-sm text-muted" style={{ marginTop: 0 }}>
            Gunakan tombol toggle <strong>Light / Dark Mode</strong> di pojok kanan atas header. Tema memakai palet editorial forest-slate (kontras nyaman tanpa ungu neon) dan otomatis tersimpan di <code className="mono">localStorage</code> serta mengikuti preferensi sistem saat kunjungan pertama.
          </p>
        </div>
      </div>

      <div className="guide-card">
        <h4 className="card-title mb-2">
          <RefreshCw size={15} className="text-emerald" />
          Panduan Reuse untuk Musim Depan (Next Season)
        </h4>
        <ol className="text-sm" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.85 }}>
          <li>
            <strong>Ganti ID Liga atau User</strong> di bar atas (switch mode <em>League ID</em> atau <em>User ID</em> untuk memilih private classic league otomatis dari API).
          </li>
          <li>
            <strong>Jendela Chip Otomatis:</strong> Batas Semester 1 ({chipWindows?.s1?.label || 'GW1–19'}) dan Semester 2 ({chipWindows?.s2?.label || 'GW20–38'}) dibaca dinamis dari <code className="mono">bootstrap-static.chips</code>.
          </li>
          <li>
            <strong>Backup / Restore Hadiah:</strong> Di tab <em>Hadiah &amp; Kustom</em>, gunakan tombol <em>Ekspor JSON</em> untuk backup nominal Rp &amp; aturan iuran, lalu <em>Impor JSON</em> musim berikutnya.
          </li>
          <li>
            <strong>Dynamic Last Rank:</strong> Predikat <em>Juru Kunci / Membumi</em> selalu memakai <code className="mono">totalActiveTeamsInGw</code> (bukan hardcode angka 8), sehingga aman untuk ukuran liga berapa pun.
          </li>
          <li>
            <strong>Cup Otomatis &amp; Custom Cup:</strong> Official Cup diambil dari <code className="mono">league.cup_league</code> → <code className="mono">/leagues-h2h-matches/league/{'{id}'}/</code>. Sebelum resmi dimulai, aktifkan <em>Custom Cup (Live!)</em> yang sudah mendukung BYE otomatis.
          </li>
        </ol>
      </div>
    </div>
  );
}
