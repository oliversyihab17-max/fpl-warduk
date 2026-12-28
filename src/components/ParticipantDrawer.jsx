import { useState, useMemo } from 'react';
import {
  X,
  Users,
  Check,
  Search,
  BookmarkPlus,
  Trash2,
  RotateCcw,
  Eye,
  EyeOff,
} from 'lucide-react';
import ClubBadge from './ClubBadge.jsx';
import { formatNum } from '../utils/format.js';

export default function ParticipantDrawer({
  isOpen,
  onClose,
  allEntries = [],
  selectedIds,
  onToggleId,
  onSetAllIds,
  onResetAll,
  presets = [],
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  showExcludedDimmed,
  onToggleShowExcludedDimmed,
  leagueName,
}) {
  const [search, setSearch] = useState('');
  const [presetName, setPresetName] = useState('');
  const [sortBy, setSortBy] = useState('rank'); // rank | name | status

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allEntries.filter((e) => {
      if (!q) return true;
      return (
        (e.entry_name || '').toLowerCase().includes(q) ||
        (e.player_name || '').toLowerCase().includes(q) ||
        String(e.entry).includes(q)
      );
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => (a.entry_name || '').localeCompare(b.entry_name || ''));
    }
    if (sortBy === 'status') {
      return [...list].sort((a, b) => {
        const aSel = selectedIds.has(a.entry) ? 0 : 1;
        const bSel = selectedIds.has(b.entry) ? 0 : 1;
        return aSel - bSel || a.rank - b.rank;
      });
    }
    return [...list].sort((a, b) => a.rank - b.rank);
  }, [allEntries, search, sortBy, selectedIds]);

  if (!isOpen) return null;

  const activeCount = selectedIds.size;
  const totalCount = allEntries.length;

  const handleSavePreset = (e) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
  };

  const selectTopN = (n) => {
    const top = [...allEntries]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, n)
      .map((e) => e.entry);
    onSetAllIds(top);
  };

  return (
    <div
      className="overlay drawer-mode"
      role="dialog"
      aria-modal="true"
      aria-label="Checklist Peserta Kustomisasi"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer">
        {/* Header */}
        <div className="drawer-header">
          <div>
            <h3>
              <Users size={18} className="text-emerald" />
              Checklist Peserta Kustom
            </h3>
            <p className="card-subtitle">
              {leagueName || 'Liga'} ·{' '}
              <strong className="mono text-emerald">
                {activeCount}/{totalCount}
              </strong>{' '}
              peserta aktif dihitung
            </p>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Tutup checklist peserta"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="drawer-body">
          {/* Info box */}
          <div className="status-banner" style={{ marginBottom: 0 }}>
            <div>
              Peserta yang <strong>dicentang</strong> ikut dalam semua kalkulasi dinamis:
              rank per GW, KopKen (L/R/3/Juru Kunci), Hall of Fame, Hadiah &amp; Iuran,
              Analisis Chip, Cup Bracket (auto BYE), dan Impact &amp; Flop.
            </div>
          </div>

          {/* Search & Sort */}
          <div className="flex gap-2">
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={14}
                className="text-muted"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                id="checklist-search"
                type="text"
                className="input w-full"
                style={{ paddingLeft: 32 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tim, manajer, atau ID..."
              />
            </div>
            <select
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Urutkan peserta"
            >
              <option value="rank">Rank</option>
              <option value="name">Nama</option>
              <option value="status">Aktif Dulu</option>
            </select>
          </div>

          {/* Quick Selection Actions */}
          <div className="flex gap-2 wrap">
            <button type="button" id="checklist-select-all" className="btn btn-sm" onClick={onResetAll}>
              Pilih Semua ({totalCount})
            </button>
            <button
              type="button"
              id="checklist-clear-all"
              className="btn btn-sm"
              onClick={() => onSetAllIds([])}
            >
              Kosongkan
            </button>
            {totalCount > 4 && (
              <button type="button" className="btn btn-sm" onClick={() => selectTopN(4)}>
                Top 4
              </button>
            )}
            {totalCount > 7 && (
              <button type="button" className="btn btn-sm" onClick={() => selectTopN(7)}>
                Top 7
              </button>
            )}
            {totalCount > 8 && (
              <button type="button" className="btn btn-sm" onClick={() => selectTopN(8)}>
                Top 8
              </button>
            )}
            {totalCount > 16 && (
              <button type="button" className="btn btn-sm" onClick={() => selectTopN(16)}>
                Top 16
              </button>
            )}
          </div>

          {/* Display excluded dimmed option */}
          <button
            type="button"
            className="btn btn-sm"
            style={{ justifyContent: 'flex-start' }}
            onClick={onToggleShowExcludedDimmed}
          >
            {showExcludedDimmed ? <Eye size={14} className="text-emerald" /> : <EyeOff size={14} className="text-muted" />}
            <span>
              {showExcludedDimmed
                ? 'Tampilkan peserta non-aktif (abu-abu) di klasemen total'
                : 'Sembunyikan penuh peserta non-aktif dari tabel'}
            </span>
          </button>

          {/* Saved Custom Presets */}
          <div className="card" style={{ padding: 12 }}>
            <div className="text-xs font-bold text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Preset Checklist Tersimpan
            </div>
            <form onSubmit={handleSavePreset} className="flex gap-2 mt-2">
              <input
                type="text"
                className="input"
                style={{ flex: 1 }}
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Nama preset (mis. Squad KopKen)"
                maxLength={32}
              />
              <button
                type="submit"
                className="btn btn-sm btn-primary"
                disabled={!presetName.trim() || activeCount === 0}
              >
                <BookmarkPlus size={14} /> Simpan
              </button>
            </form>
            {presets.length > 0 ? (
              <div className="preset-chips mt-2">
                {presets.map((p) => (
                  <span key={p.id} className="preset-pill">
                    <span onClick={() => onLoadPreset(p)} title={`Muat preset (${p.ids.length} peserta)`}>
                      {p.name} ({p.ids.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(p.id)}
                      aria-label={`Hapus preset ${p.name}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted mt-2" style={{ marginBottom: 0 }}>
                Belum ada preset. Simpan kombinasi centang favoritmu untuk dipakai kapan saja.
              </p>
            )}
          </div>

          {/* Checklist Items */}
          <div className="flex" style={{ flexDirection: 'column', gap: 8 }}>
            {filteredEntries.length === 0 ? (
              <div className="empty-state">Tidak ada peserta yang cocok dengan pencarian.</div>
            ) : (
              filteredEntries.map((entry) => {
                const checked = selectedIds.has(entry.entry);
                return (
                  <div
                    key={entry.entry}
                    id={`check-entry-${entry.entry}`}
                    role="checkbox"
                    aria-checked={checked}
                    tabIndex={0}
                    className={`checklist-item ${checked ? 'checked' : ''}`}
                    onClick={() => onToggleId(entry.entry)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        onToggleId(entry.entry);
                      }
                    }}
                  >
                    <span className="custom-checkbox" aria-hidden="true">
                      {checked && <Check size={13} strokeWidth={3} />}
                    </span>
                    <ClubBadge src={entry.club_badge_src} name={entry.entry_name} size={30} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="team-name" style={{ fontSize: 13 }}>
                        {entry.entry_name}
                      </div>
                      <div className="manager-name" style={{ fontSize: 11.5 }}>
                        {entry.player_name} · <span className="mono">#{entry.entry}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="mono font-bold" style={{ fontSize: 12.5 }}>
                        {formatNum(entry.total)} pts
                      </div>
                      <div className="text-xs text-muted mono">Rank #{entry.rank}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="drawer-footer">
          <button type="button" className="btn btn-sm" onClick={onResetAll}>
            <RotateCcw size={13} /> Reset Semua
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onClose}>
            Terapkan ({activeCount} Peserta)
          </button>
        </div>
      </div>
    </div>
  );
}
