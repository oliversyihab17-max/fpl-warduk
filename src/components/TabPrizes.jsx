import { useState, useRef } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
  Download,
  Upload,
  Check,
  Wallet,
  Coffee,
  Gift,
} from 'lucide-react';
import { computePrizeSummary } from '../utils/analytics.js';
import { formatRp, formatSignedRp } from '../utils/format.js';

const AWARD_OPTIONS = [
  { value: '', label: 'Manual / Tanpa Link Otomatis' },
  { value: 'the_brides', label: 'The Brides (Juara Umum)' },
  { value: 'the_bridesmaid', label: 'The Bridesmaid (#2)' },
  { value: 'juru_kunci_goa', label: 'Juru Kunci Goa' },
  { value: 'raja_piala_ciki', label: 'Raja Piala Ciki (Cup)' },
  { value: 'el_kafein', label: 'El Kafein (L+R Terbanyak)' },
  { value: 'maunya_yg_gede', label: 'Maunya yg Gede (L Terbanyak)' },
  { value: 'sing_penting_ngopi', label: 'Sing Penting Ngopi (R Terbanyak)' },
  { value: 'three_peat_l', label: '3 in a (L)Row' },
  { value: 'three_peat_r', label: '3 in a (R)ow' },
  { value: 'waitress_cafe', label: 'Waitress Cafe (#3 Terbanyak)' },
  { value: 'gacor_kang', label: 'GACOR KANG (Net GW Tertinggi)' },
  { value: 'effisien', label: 'Effisien (ROI Tertinggi)' },
  { value: 'konsisten', label: 'Konsisten is a Key' },
  { value: 'camat_tertinggi', label: 'Camat Tertinggi (1 GW)' },
  { value: 'camat_abadi', label: 'Camat Abadi (Total Bench)' },
];

export default function TabPrizes({
  prizes,
  setPrizes,
  duesConfig,
  setDuesConfig,
  onResetDefaults,
  analytics,
}) {
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('50000');
  const [newAwardKey, setNewAwardKey] = useState('');
  const [newNote, setNewNote] = useState('');
  const [feedback, setFeedback] = useState('');
  const fileRef = useRef(null);

  const summary = computePrizeSummary({
    prizes,
    awardsByKey: analytics?.awardsByKey || {},
    totalsList: analytics?.totalsList || [],
  });

  const flash = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const updatePrize = (id, patch) => {
    setPrizes((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removePrize = (id) => {
    setPrizes((prev) => prev.filter((p) => p.id !== id));
  };

  const addCustomPrize = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setPrizes((prev) => [
      ...prev,
      {
        id: `custom_${Date.now()}`,
        name: newName.trim(),
        amount: Math.max(0, Number(newAmount) || 0),
        awardKey: newAwardKey,
        active: true,
        note: newNote.trim(),
        isCustom: true,
      },
    ]);
    setNewName('');
    setNewAmount('50000');
    setNewAwardKey('');
    setNewNote('');
    flash('Kategori hadiah kustom ditambahkan & tersimpan.');
  };

  const handleExport = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      prizes,
      duesConfig,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fpl-warduk-prizes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Konfigurasi hadiah berhasil diekspor ke JSON.');
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.prizes)) setPrizes(parsed.prizes);
        if (parsed.duesConfig && typeof parsed.duesConfig === 'object') {
          setDuesConfig((prev) => ({ ...prev, ...parsed.duesConfig }));
        }
        flash('Konfigurasi hadiah berhasil diimpor.');
      } catch {
        flash('File JSON tidak valid.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div>
      {feedback && <div className="status-banner success">{feedback}</div>}

      {/* Top KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Prize Pool Aktif</span>
            <Gift size={15} className="text-gold" />
          </div>
          <div className="kpi-value mono text-gold">{formatRp(summary.totalPool)}</div>
          <div className="kpi-sub">
            <span>{prizes.filter((p) => p.active).length} kategori aktif</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Iuran KopKen</span>
            <Coffee size={15} className="text-espresso" />
          </div>
          <div className="kpi-value mono text-espresso">{formatRp(summary.totalDuesCollected)}</div>
          <div className="kpi-sub">
            <span>{analytics?.gws?.length || 0} GW berjalan</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Estimasi Terdistribusi</span>
            <Wallet size={15} className="text-emerald" />
          </div>
          <div className="kpi-value mono text-emerald">{formatRp(summary.totalDistributed)}</div>
          <div className="kpi-sub">
            <span>Berdasarkan klasemen saat ini</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Belum Ada Pemenang</span>
            <Gift size={15} className="text-muted" />
          </div>
          <div className="kpi-value mono">{formatRp(summary.unassignedPool)}</div>
          <div className="kpi-sub">
            <span>Mis. 3-peat / Cup belum usai</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="toolbar">
        <span className="text-sm text-muted">
          Semua perubahan otomatis tersimpan di <code className="mono">localStorage</code> browser ini.
        </span>
        <div className="flex gap-2 wrap">
          <button type="button" className="btn btn-sm" onClick={handleExport}>
            <Download size={13} /> Ekspor JSON
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> Impor JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={handleImport} />
          <button type="button" className="btn btn-sm btn-danger" onClick={() => { onResetDefaults(); flash('Direset ke default spreadsheet.'); }}>
            <RotateCcw size={13} /> Reset Default
          </button>
        </div>
      </div>

      {/* Weekly KopKen Dues Config */}
      <div className="card mb-4">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Coffee size={16} className="text-espresso" />
              Pengaturan Iuran KopKen Mingguan
            </h3>
            <p className="card-subtitle">Default dari tab Summary spreadsheet: #1 = Rp 0, #2 = Rp 4.000, #3–terakhir = Rp 8.000/GW.</p>
          </div>
        </div>
        <div className="card-pad">
          <div className="grid-3">
            <label className="flex" style={{ flexDirection: 'column', gap: 5 }}>
              <span className="text-xs font-bold text-muted">Rank #1 (KopKen Large)</span>
              <input
                type="number"
                className="input mono"
                value={duesConfig.rank1}
                min={0}
                step={500}
                onChange={(e) => setDuesConfig({ ...duesConfig, rank1: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <label className="flex" style={{ flexDirection: 'column', gap: 5 }}>
              <span className="text-xs font-bold text-muted">Rank #2 (KopKen Reguler)</span>
              <input
                type="number"
                className="input mono"
                value={duesConfig.rank2}
                min={0}
                step={500}
                onChange={(e) => setDuesConfig({ ...duesConfig, rank2: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <label className="flex" style={{ flexDirection: 'column', gap: 5 }}>
              <span className="text-xs font-bold text-muted">Rank #3 – Terakhir</span>
              <input
                type="number"
                className="input mono"
                value={duesConfig.rankOthers}
                min={0}
                step={500}
                onChange={(e) => setDuesConfig({ ...duesConfig, rankOthers: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Prize Categories Editor */}
      <div className="card mb-4">
        <div className="card-header">
          <div>
            <h3 className="card-title">Daftar Kategori Hadiah (Editable)</h3>
            <p className="card-subtitle">Default prize pool = Rp 1.400.000 dari tab planning next season.</p>
          </div>
        </div>
        <div>
          {prizes.map((p) => {
            const detail = summary.categoryBreakdown.find((c) => c.id === p.id);
            return (
              <div className="prize-row" key={p.id}>
                <button
                  type="button"
                  className="btn btn-icon"
                  style={{
                    width: 28,
                    height: 28,
                    background: p.active ? 'var(--emerald)' : 'var(--bg-surface-2)',
                    borderColor: p.active ? 'var(--emerald)' : 'var(--border)',
                    color: p.active ? 'var(--text-inverse)' : 'var(--text-muted)',
                  }}
                  onClick={() => updatePrize(p.id, { active: !p.active })}
                  title={p.active ? 'Aktif — klik untuk nonaktifkan' : 'Nonaktif — klik untuk aktifkan'}
                >
                  {p.active && <Check size={14} strokeWidth={3} />}
                </button>

                <div>
                  <input
                    type="text"
                    className="input w-full font-bold"
                    value={p.name}
                    onChange={(e) => updatePrize(p.id, { name: e.target.value })}
                    aria-label="Nama kategori hadiah"
                  />
                  <div className="text-xs text-muted mt-2">
                    {p.active && detail?.winners?.length > 0 ? (
                      <>
                        Memimpin: <strong className="text-emerald">{detail.winners.map((w) => w.entry_name).join(', ')}</strong>
                        {detail.winners.length > 1 && ` (dibagi ${detail.winners.length})`}
                      </>
                    ) : p.active ? (
                      <span>Belum ada pemenang</span>
                    ) : (
                      <span>Kategori dinonaktifkan</span>
                    )}
                  </div>
                </div>

                <div>
                  <input
                    type="number"
                    className="input w-full mono"
                    min={0}
                    step={10000}
                    value={p.amount}
                    onChange={(e) => updatePrize(p.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
                    aria-label="Nominal rupiah"
                  />
                  <div className="text-xs text-muted mono mt-2">{formatRp(p.amount)}</div>
                </div>

                <input
                  type="text"
                  className="input w-full"
                  value={p.note || ''}
                  placeholder="Catatan..."
                  onChange={(e) => updatePrize(p.id, { note: e.target.value })}
                  aria-label="Catatan kategori"
                />

                <div>
                  {p.isCustom ? (
                    <button
                      type="button"
                      className="btn btn-icon btn-danger"
                      style={{ width: 30, height: 30 }}
                      onClick={() => removePrize(p.id)}
                      title="Hapus kategori kustom"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Custom Category */}
        <form onSubmit={addCustomPrize} className="card-pad" style={{ background: 'var(--bg-surface-2)' }}>
          <div className="text-xs font-bold text-muted mb-2" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Tambah Kategori Hadiah Kustom
          </div>
          <div className="flex gap-2 wrap">
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 180px' }}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama kategori (mis. Best Bench Boost)"
            />
            <input
              type="number"
              className="input mono"
              style={{ width: 130 }}
              min={0}
              step={10000}
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="Nominal Rp"
            />
            <select
              className="select"
              style={{ flex: '1 1 190px' }}
              value={newAwardKey}
              onChange={(e) => setNewAwardKey(e.target.value)}
            >
              {AWARD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 160px' }}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Catatan opsional"
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!newName.trim()}>
              <Plus size={14} /> Tambah
            </button>
          </div>
        </form>
      </div>

      {/* Rekap Estimasi Hadiah & Saldo Bersih */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Rekap Estimasi Hadiah &amp; Saldo Bersih</h3>
            <p className="card-subtitle">Saldo Bersih = Estimasi Total Hadiah − Total Iuran GW (peserta aktif saja).</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tim &amp; Manajer</th>
                <th>Kategori Memimpin</th>
                <th className="num">Estimasi Hadiah</th>
                <th className="num">Total Iuran GW</th>
                <th className="num">Saldo Bersih</th>
              </tr>
            </thead>
            <tbody>
              {summary.standings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">Tidak ada peserta aktif.</td>
                </tr>
              ) : (
                summary.standings.map((row) => (
                  <tr key={row.entry}>
                    <td>
                      <div className="team-name">{row.entry_name}</div>
                      <div className="manager-name">{row.player_name}</div>
                    </td>
                    <td>
                      {row.wonCategories.length > 0 ? (
                        <div className="flex gap-1 wrap">
                          {row.wonCategories.map((c) => (
                            <span key={c.id} className="badge badge-gold">
                              {c.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted">-</span>
                      )}
                    </td>
                    <td className="num font-bold text-gold">{formatRp(row.totalPrize)}</td>
                    <td className="num text-danger">-{formatRp(row.totalDues)}</td>
                    <td className={`num font-bold ${row.netBalance >= 0 ? 'text-emerald' : 'text-danger'}`}>
                      {formatSignedRp(row.netBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
